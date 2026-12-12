import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { normalizeModels, PROVIDERS } from "@/lib/models";

const MODEL_SCHEMA = {
  type: "object",
  properties: {
    models: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Display name, e.g. Gemini 4 Neon" },
          provider: { type: "string", enum: Object.keys(PROVIDERS) },
          api_model: { type: "string", description: "Exact model id the provider's API expects" },
          tag: { type: "string", description: "One word: Fast, Balanced, Deep, Reasoning or Cheap" },
          note: { type: "string", description: "At most 8 words on when to pick it" },
          input_price: { type: "number", description: "USD per 1,000,000 input tokens" },
          output_price: { type: "number", description: "USD per 1,000,000 output tokens" },
        },
        required: ["name", "provider", "api_model", "input_price", "output_price"],
      },
    },
    note: { type: "string", description: "One short sentence on where the prices were checked" },
  },
  required: ["models"],
};

const PROMPT = `You maintain the model catalog for an AI answer engine. Use web search to check each provider's current model list and published pricing today.

Return the current models for these providers only:
- google (Gemini)
- openai (GPT)
- anthropic (Claude)
- grok (xAI Grok)
- kimi (Moonshot Kimi)
- qwen (Alibaba Qwen)
- openrouter (OpenRouter, an aggregator: use its own ids, formatted "vendor/model")

Rules:
- For openrouter, api_model must be an OpenRouter slug such as "anthropic/claude-sonnet-4.5", priced as OpenRouter charges for it.
- Two to five models per provider: the newest flagship first, then the strongest value model, then the cheapest fast one.
- For anthropic, include the Opus tier and the Sonnet tier; never the Haiku tier.
- api_model must be the exact model id the provider's API expects (for example "gemini-4-hydrogen", "gpt-6.2-sol", "claude-opus-5-5"), never a display name. Anthropic ids are hyphenated: "claude-fable-5-2", never "claude-fable-5.2".
- input_price and output_price are USD per 1,000,000 tokens exactly as the provider publishes them. Numbers only, no symbols.
- Only include a model you can verify exists today with a published price. Never invent a model, an id, or a price. Leave out anything you cannot confirm.
- tag is a single word. note is at most eight words.
- The top-level note says, in one short sentence, where you checked the prices.`;

const DAY = 24 * 60 * 60 * 1000;

export const Route = createFileRoute("/api/models/refresh")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        if (context.user?.role !== "admin") {
          return Response.json({ error: "Only an admin can refresh the model list." }, { status: 403 });
        }

        const body = await request.json().catch(() => ({}));
        const base44 = context.getBase44();
        const service = base44.asServiceRole;

        const listResult = await service.entities.ModelCatalog.list({ limit: 1 });
        const existing = (Array.isArray(listResult) ? listResult : (listResult?.items ?? []))[0];

        if (existing?.synced_at && !body.force) {
          const age = Date.now() - Date.parse(existing.synced_at);
          if (Number.isFinite(age) && age < 6 * DAY) {
            return Response.json({
              ok: true,
              skipped: true,
              count: existing.models?.length ?? 0,
              synced_at: existing.synced_at,
            });
          }
        }

        const raw = await service.integrations.Core.InvokeLLM({
          prompt: PROMPT,
          add_context_from_internet: true,
          model: "gemini_3_8_flash",
          response_json_schema: MODEL_SCHEMA,
        });

        let parsed = raw;
        if (typeof raw === "string") {
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = null;
          }
        }

        const rows = Array.isArray(parsed?.models) ? parsed.models : [];
        const seen = new Set();
        const models = normalizeModels(rows)
          .filter((model) => {
            const key = `${model.provider}:${model.apiModel}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return (
              model.apiModel.length <= 90 &&
              model.name.length <= 60 &&
              typeof model.inputPrice === "number" &&
              typeof model.outputPrice === "number" &&
              model.inputPrice >= 0 &&
              model.inputPrice <= 5000 &&
              model.outputPrice >= 0 &&
              model.outputPrice <= 5000
            );
          })
          .slice(0, 40);

        if (!models.length) {
          return Response.json(
            { error: "No usable models came back. Try refreshing again in a moment." },
            { status: 502 },
          );
        }

        const payload = {
          models: models.map((model) => ({
            id: model.id,
            name: model.name,
            provider: model.provider,
            api_model: model.apiModel,
            tag: model.tag,
            note: model.note,
            input_price: model.inputPrice,
            output_price: model.outputPrice,
          })),
          synced_at: new Date().toISOString(),
          note: String(parsed?.note ?? "").slice(0, 240),
        };

        if (existing) {
          await service.entities.ModelCatalog.update(existing.id, payload);
        } else {
          await service.entities.ModelCatalog.create(payload);
        }

        return Response.json({
          ok: true,
          count: models.length,
          synced_at: payload.synced_at,
          providers: [...new Set(models.map((model) => model.provider))],
        });
      },
    },
  },
});