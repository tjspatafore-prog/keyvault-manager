import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { MODELS, normalizeModels } from "@/lib/models";

const DAY = 24 * 60 * 60 * 1000;

const PREFIX_MAP = [
  { prefix: "google/", provider: "google", tag: "Balanced", limit: 4 },
  { prefix: "openai/", provider: "openai", tag: "Balanced", limit: 4 },
  { prefix: "anthropic/", provider: "anthropic", tag: "Balanced", limit: 4 },
  { prefix: "x-ai/", provider: "grok", tag: "Balanced", limit: 3 },
  { prefix: "moonshotai/", provider: "kimi", tag: "Long context", limit: 3 },
  { prefix: "qwen/", provider: "qwen", tag: "Balanced", limit: 3 },
];

function pricePerMillion(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Number((n * 1_000_000).toFixed(4));
}

function buildCatalogFromOpenRouter(rawModels = []) {
  const picked = [];
  const counts = {};

  for (const row of rawModels) {
    const slug = String(row?.id ?? "");
    const name = String(row?.name ?? "").replace(/^[^:]+:\s*/, "").trim();
    const inPrice = pricePerMillion(row?.pricing?.prompt);
    const outPrice = pricePerMillion(row?.pricing?.completion);
    if (!slug || !name || inPrice === null || outPrice === null) continue;
    if (inPrice === 0 && outPrice === 0) continue;

    const match = PREFIX_MAP.find((entry) => slug.startsWith(entry.prefix));
    if (!match) continue;
    if (/vision|image|audio|realtime|embed/i.test(slug)) continue;

    counts[match.provider] = (counts[match.provider] ?? 0) + 1;
    if (counts[match.provider] <= match.limit) {
      const apiModel = slug.slice(match.prefix.length);
      picked.push({
        id: `${match.provider}:${apiModel}`.slice(0, 80),
        name: name.slice(0, 60),
        provider: match.provider,
        api_model: apiModel.slice(0, 90),
        tag: /flash|mini|nano|fast/i.test(name) ? "Fast" : match.tag,
        note: "Synced from live OpenRouter model pricing",
        input_price: inPrice,
        output_price: outPrice,
      });
    }
  }

  // Always include curated OpenRouter routes alongside direct provider models.
  for (const item of MODELS.filter((m) => m.provider === "openrouter")) {
    picked.push({
      id: item.id,
      name: item.name,
      provider: item.provider,
      api_model: item.apiModel,
      tag: item.tag,
      note: item.note,
      input_price: item.inputPrice,
      output_price: item.outputPrice,
    });
  }

  return picked.slice(0, 40);
}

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

        const res = await fetch("https://openrouter.ai/api/v1/models", {
          signal: AbortSignal.timeout(15000),
        }).catch(() => null);
        const json = await res?.json().catch(() => null);

        const rows = res?.ok && Array.isArray(json?.data) ? buildCatalogFromOpenRouter(json.data) : [];
        const models = normalizeModels(rows);

        if (!models.length) {
          return Response.json(
            { error: "Could not load the live model list right now. Try again shortly." },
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
          note: "Synced from OpenRouter public models API",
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
