import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { normalizeModels, PROVIDERS, resolveModel } from "@/lib/models";
import { streamModel } from "@/lib/providers.server";
import { costOf, estimateRun } from "@/lib/cost";
import { budgetBlock, loadBudget, logUsage } from "@/lib/budget";
import { createShield } from "@/lib/redact";
import { resolveKeys } from "@/lib/team.server";

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

const ARENA_SYSTEM = `You are one of two models answering the same question for a side-by-side comparison.
Answer in GitHub-flavoured markdown, starting straight with the answer.
Be complete but tight: 150-350 words unless the question genuinely needs more.
No preamble, no restating of the question, no follow-up questions at the end.`;

/** Runs one prompt through two models and returns both answers, ready for a vote. */
export const Route = createFileRoute("/api/arena")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const body = await request.json().catch(() => ({}));
        const prompt = String(body.prompt ?? "").trim().slice(0, 8000);
        if (!prompt) return Response.json({ error: "Write a prompt for both models." }, { status: 400 });

        const base44 = context.getBase44();
        const catalogPage = await base44.entities.ModelCatalog.list({ limit: 1 }).catch(() => null);
        const models = normalizeModels(asList(catalogPage)[0]?.models ?? []);
        const modelA = resolveModel(models, String(body.modelA ?? ""));
        const modelB = resolveModel(models, String(body.modelB ?? ""));
        if (modelA.id === modelB.id) {
          return Response.json({ error: "Pick two different models." }, { status: 400 });
        }

        const keys = await resolveKeys(base44);
        for (const model of [modelA, modelB]) {
          if (!keys[model.provider]) {
            return Response.json(
              {
                error: `No ${PROVIDERS[model.provider].label} key available — add yours in settings or ask an admin for a team key.`,
              },
              { status: 400 },
            );
          }
        }

        // Both runs count against the budget together.
        const estA = estimateRun(modelA, { mode: "writing", promptChars: prompt.length });
        const estB = estimateRun(modelB, { mode: "writing", promptChars: prompt.length });
        const estimate = {
          exact: (estA.exact ?? 0) + (estB.exact ?? 0),
          low: (estA.low ?? 0) + (estB.low ?? 0),
          high: estA.high === null || estB.high === null ? null : estA.high + estB.high,
          inputTokens: estA.inputTokens + estB.inputTokens,
          outputTokens: estA.outputTokens + estB.outputTokens,
        };
        const blocked = budgetBlock(estimate, await loadBudget(base44));
        if (blocked) return Response.json({ error: blocked }, { status: 400 });

        const workspaceRecord = asList(
          await base44.entities.WorkspaceSetting.list({ limit: 1 }).catch(() => []),
        )[0];
        const shield = workspaceRecord?.redaction ? createShield(workspaceRecord.redaction_terms ?? []) : null;
        const safePrompt = shield ? shield.mask(prompt) : prompt;

        const run = async (model) => {
          const started = Date.now();
          const usage = { input: 0, output: 0 };
          const rawText = await streamModel({
            provider: model.provider,
            apiKey: keys[model.provider],
            apiModel: model.apiModel,
            system: ARENA_SYSTEM,
            turns: [{ role: "user", content: safePrompt }],
            onDelta: () => {},
            onUsage: (next) => {
              usage.input += next?.input ?? 0;
              usage.output += next?.output ?? 0;
            },
          });
          const text = shield ? shield.restore(rawText) : rawText;

          const tokensIn = usage.input || Math.ceil(safePrompt.length / 4);
          const tokensOut = usage.output || Math.max(1, Math.round(text.length / 4));
          const cost = costOf(model, tokensIn, tokensOut);
          await logUsage(base44, {
            model,
            mode: "arena",
            label: prompt.slice(0, 120),
            inputTokens: tokensIn,
            outputTokens: tokensOut,
          });

          return {
            model_id: model.id,
            model_name: model.name,
            answer: text,
            cost,
            latency: Date.now() - started,
          };
        };

        const [settledA, settledB] = await Promise.allSettled([run(modelA), run(modelB)]);
        const shape = (settled, model) =>
          settled.status === "fulfilled"
            ? settled.value
            : { model_id: model.id, model_name: model.name, error: settled.reason?.message || "That model failed." };

        const a = shape(settledA, modelA);
        const b = shape(settledB, modelB);
        if (a.error && b.error) return Response.json({ error: a.error }, { status: 502 });

        return Response.json({ a, b });
      },
    },
  },
});