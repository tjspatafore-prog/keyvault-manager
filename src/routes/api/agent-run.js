import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { normalizeModels, PROVIDERS, resolveModel } from "@/lib/models";
import { buildDeliverablePrompt, buildPlanPrompt } from "@/lib/prompt.server";
import { streamModel } from "@/lib/providers.server";
import { readPages, searchWeb } from "@/lib/search.server";
import { estimateRun } from "@/lib/cost";
import { budgetBlock, loadBudget, logUsage } from "@/lib/budget";
import { buildSkillBlock, skillIds } from "@/lib/skills";

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

/**
 * Runs one autonomous agent task: plan, research, then a finished deliverable.
 * Streams steps as they happen and stores the result as a Deliverable record.
 */
export const Route = createFileRoute("/api/agent-run")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const body = await request.json().catch(() => ({}));
        const task = String(body.task ?? "").trim().slice(0, 4000);
        const agentId = String(body.agentId ?? "");

        if (!task || !agentId) {
          return Response.json({ error: "Give the agent a task first." }, { status: 400 });
        }

        const base44 = context.getBase44();
        const agent = await base44.entities.Agent.get(agentId).catch(() => null);
        if (!agent) return Response.json({ error: "That agent no longer exists." }, { status: 404 });

        // Attached skills become part of the agent's standing instructions.
        const ids = skillIds(agent);
        const skills = ids.length
          ? asList(await base44.entities.Skill.filter({ id: { $in: ids } }, { limit: 12 }))
          : [];
        const skillBlock = buildSkillBlock(skills);
        const agentForPrompt = skillBlock
          ? { ...agent, instructions: [agent.instructions, skillBlock].filter(Boolean).join("\n\n") }
          : agent;

        const catalogPage = await base44.entities.ModelCatalog.list({ limit: 1 }).catch(() => null);
        const models = normalizeModels(asList(catalogPage)[0]?.models ?? []);
        const model = resolveModel(models, agent.model_id ?? "");

        const keyRecords = asList(await base44.entities.ProviderKey.list({ limit: 20 }));
        const keys = Object.fromEntries(
          keyRecords.filter((record) => record.api_key).map((record) => [record.provider, record.api_key]),
        );
        if (!keys[model.provider]) {
          return Response.json(
            { error: `Add your ${PROVIDERS[model.provider].label} API key in settings, then run the agent.` },
            { status: 400 },
          );
        }

        const runEstimate = estimateRun(model, { mode: "task", promptChars: task.length });
        const blocked = budgetBlock(runEstimate, await loadBudget(base44));
        if (blocked) return Response.json({ error: blocked }, { status: 400 });

        const focusMode = agent.focus_mode ?? "web";
        const encoder = new TextEncoder();
        let deliverableId = null;

        const stream = new ReadableStream({
          async start(controller) {
            const send = (event, data) =>
              controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

            // Checkpoints: every step is saved as it happens, so a refresh keeps the record.
            const steps = [];
            const note = async (label) => {
              steps.push({ label });
              send("step", { text: label });
              if (deliverableId) {
                await base44.entities.Deliverable.update(deliverableId, { steps }).catch(() => {});
              }
            };

            const usage = { input: 0, output: 0 };
            const addUsage = (next) => {
              usage.input += next?.input ?? 0;
              usage.output += next?.output ?? 0;
            };

            try {
              const deliverable = await base44.entities.Deliverable.create({
                agent_id: agent.id,
                agent_name: agent.name,
                task,
                status: "running",
                steps: [],
              });
              deliverableId = deliverable.id;

              await note("Planning the task");
              const planPrompt = buildPlanPrompt({ agent: agentForPrompt, task });
              const planRaw = await streamModel({
                provider: model.provider,
                apiKey: keys[model.provider],
                apiModel: model.apiModel,
                system: planPrompt.system,
                turns: [{ role: "user", content: planPrompt.user }],
                onDelta: () => {},
                onUsage: addUsage,
              });
              const plan = planRaw
                .split("\n")
                .map((line) => line.replace(/^[\s\-*\d.)]+/, "").trim())
                .filter((line) => line.length > 3)
                .slice(0, 3);
              const queries = plan.length ? plan : [task];

              let sources = [];
              if (focusMode !== "writing") {
                await note(`Researching ${queries.length} angle${queries.length === 1 ? "" : "s"}`);
                const found = (await Promise.all(queries.map((query) => searchWeb(query, focusMode)))).flat();
                const seen = new Set();
                const unique = found.filter((item) => {
                  if (!item?.url || seen.has(item.url)) return false;
                  seen.add(item.url);
                  return true;
                });

                if (unique.length) {
                  await note(`Reading ${Math.min(unique.length, 6)} sources`);
                  sources = await readPages(unique, 6);
                  send(
                    "sources",
                    sources.map(({ content: _content, ...rest }) => rest),
                  );
                } else {
                  await note("No live results — working from model knowledge");
                }
              }

              await note("Writing the deliverable");
              const prompt = buildDeliverablePrompt({ agent: agentForPrompt, task, plan: queries, sources });
              const content = await streamModel({
                provider: model.provider,
                apiKey: keys[model.provider],
                apiModel: model.apiModel,
                system: prompt.system,
                turns: [{ role: "user", content: prompt.userBlock }],
                onDelta: (delta) => send("delta", { delta }),
                onUsage: addUsage,
              });

              const title = (content.match(/^#\s+(.+)$/m)?.[1] ?? task).slice(0, 120);
              await base44.entities.Deliverable.update(deliverable.id, {
                title,
                content,
                status: "done",
                steps,
                sources: sources.map(({ content: _content, ...rest }) => rest),
              });
              await logUsage(base44, {
                model,
                mode: "task",
                label: task.slice(0, 120),
                inputTokens: usage.input || runEstimate.inputTokens,
                outputTokens: usage.output || Math.max(1, Math.round(content.length / 4)),
              });

              send("done", { id: deliverable.id, title });
            } catch (error) {
              if (deliverableId) {
                await base44.entities.Deliverable.update(deliverableId, { status: "failed", steps }).catch(() => {});
              }
              send("error", { message: error?.message || "The agent could not finish. Try again." });
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          },
        });
      },
    },
  },
});