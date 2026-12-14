import { MODELS, normalizeModels, PROVIDERS } from "@/lib/models";

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_MIN_AGE_MS = 6 * 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 10 * 60 * 1000;

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

const PREFIX_MAP = [
  { prefix: "google/", provider: "google", tag: "Balanced", limit: 4 },
  { prefix: "openai/", provider: "openai", tag: "Balanced", limit: 4 },
  { prefix: "anthropic/", provider: "anthropic", tag: "Balanced", limit: 4 },
  { prefix: "x-ai/", provider: "grok", tag: "Balanced", limit: 3 },
  { prefix: "moonshotai/", provider: "kimi", tag: "Long context", limit: 3 },
  { prefix: "qwen/", provider: "qwen", tag: "Balanced", limit: 3 },
  { prefix: "minimax/", provider: "minimax", tag: "Balanced", limit: 3 },
];

const EXCLUDE_SLUG = /:(free|beta|extended)|thinking|audio|image|vision|embed|moderation|realtime|guard|whisper|tts|dall-e|sora|codex-mini/i;

function pricePerMillion(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Number((n * 1_000_000).toFixed(4));
}

function inferTag(name, fallbackTag, inPrice) {
  if (/flash|mini|nano|fast|haiku|luna/i.test(name)) return "Fast";
  if (/opus|fable|astra|carbon|max|pro/i.test(name) || inPrice >= 3) return "Deep";
  return fallbackTag;
}

export function buildCatalogFromOpenRouter(rawModels = []) {
  const sorted = [...rawModels].sort((a, b) => Number(b?.created ?? 0) - Number(a?.created ?? 0));
  const picked = [];
  const counts = {};

  for (const row of sorted) {
    const slug = String(row?.id ?? "");
    const name = String(row?.name ?? "").replace(/^[^:]+:\s*/, "").trim();
    const inPrice = pricePerMillion(row?.pricing?.prompt);
    const outPrice = pricePerMillion(row?.pricing?.completion);
    if (!slug || !name || inPrice === null || outPrice === null) continue;
    if (inPrice <= 0 || outPrice <= 0) continue;
    if (EXCLUDE_SLUG.test(slug)) continue;

    const match = PREFIX_MAP.find((entry) => slug.startsWith(entry.prefix));
    if (!match) continue;

    counts[match.provider] = (counts[match.provider] ?? 0) + 1;
    if (counts[match.provider] <= match.limit) {
      let apiModel = slug.slice(match.prefix.length);
      if (match.provider === "anthropic") {
        apiModel = apiModel.replace(/(\d)\.(\d)/g, "$1-$2");
      }
      picked.push({
        id: `${match.provider}:${apiModel}`.slice(0, 80),
        name: name.slice(0, 60),
        provider: match.provider,
        api_model: apiModel.slice(0, 90),
        tag: inferTag(name, match.tag, inPrice),
        note: "Synced from live OpenRouter model pricing",
        input_price: inPrice,
        output_price: outPrice,
      });
    }
  }

  // Pick top 4 newest cross-provider OpenRouter routes (exact OpenRouter slugs).
  const orPicked = [];
  const seenVendors = new Set();
  for (const row of sorted) {
    if (orPicked.length >= 4) break;
    const slug = String(row?.id ?? "");
    const name = String(row?.name ?? "").replace(/^[^:]+:\s*/, "").trim();
    const inPrice = pricePerMillion(row?.pricing?.prompt);
    const outPrice = pricePerMillion(row?.pricing?.completion);
    if (!slug || !name || inPrice === null || outPrice === null || inPrice <= 0 || outPrice <= 0) continue;
    if (EXCLUDE_SLUG.test(slug)) continue;
    const vendor = slug.split("/")[0];
    if (!vendor || seenVendors.has(vendor)) continue;
    seenVendors.add(vendor);
    orPicked.push({
      id: `or:${slug}`.slice(0, 80),
      name: `${name} (OpenRouter)`.slice(0, 60),
      provider: "openrouter",
      api_model: slug.slice(0, 90),
      tag: inferTag(name, "Balanced", inPrice),
      note: "Auto-updated OpenRouter route",
      input_price: inPrice,
      output_price: outPrice,
    });
  }

  const combined = [...picked, ...orPicked];

  // Backfill any provider with zero entries from the built-in MODELS list.
  const presentProviders = new Set(combined.map((m) => m.provider));
  for (const provider of Object.keys(PROVIDERS)) {
    if (!presentProviders.has(provider)) {
      for (const fallback of MODELS.filter((m) => m.provider === provider)) {
        combined.push({
          id: fallback.id,
          name: fallback.name,
          provider: fallback.provider,
          api_model: fallback.apiModel,
          tag: fallback.tag,
          note: fallback.note,
          input_price: fallback.inputPrice,
          output_price: fallback.outputPrice,
        });
      }
    }
  }

  return combined.slice(0, 40);
}

export async function refreshModelCatalog(service, { force = false, timeoutMs = 12000 } = {}) {
  const listResult = await service.entities.ModelCatalog.list({ limit: 1 }).catch(() => []);
  const existing = asList(listResult)[0];

  if (existing?.synced_at && !force) {
    const age = Date.now() - Date.parse(existing.synced_at);
    if (Number.isFinite(age) && age < REFRESH_MIN_AGE_MS) {
      return {
        ok: true,
        skipped: true,
        count: existing.models?.length ?? 0,
        synced_at: existing.synced_at,
        models: normalizeModels(existing.models ?? []),
        note: existing.note ?? null,
      };
    }
  }

  const res = await fetch("https://openrouter.ai/api/v1/models", {
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => null);
  const json = await res?.json().catch(() => null);

  const rows = res?.ok && Array.isArray(json?.data) ? buildCatalogFromOpenRouter(json.data) : [];
  const models = normalizeModels(rows);

  if (!models.length) {
    return { ok: false, error: "Could not load the live model list right now. Try again shortly." };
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

  return {
    ok: true,
    count: models.length,
    synced_at: payload.synced_at,
    providers: [...new Set(models.map((model) => model.provider))],
    models,
    note: payload.note,
  };
}

export async function getOrRefreshCatalog(service) {
  const listResult = await service.entities.ModelCatalog.list({ limit: 1 }).catch(() => []);
  const existing = asList(listResult)[0];
  const stale =
    !existing?.synced_at ||
    !existing?.models?.length ||
    !Number.isFinite(Date.parse(existing.synced_at)) ||
    Date.now() - Date.parse(existing.synced_at) > WEEK_MS;

  if (stale) {
    const lastAttempt = globalThis.__kvCatalogAttemptAt ?? 0;
    if (Date.now() - lastAttempt > COOLDOWN_MS) {
      globalThis.__kvCatalogAttemptAt = Date.now();
      try {
        const refreshed = await refreshModelCatalog(service, { force: true, timeoutMs: 5500 });
        if (refreshed.ok && refreshed.models?.length) {
          return {
            models: refreshed.models,
            synced_at: refreshed.synced_at,
            note: refreshed.note,
          };
        }
      } catch {
        // Fall through cleanly to stored or built-in MODELS.
      }
    }
  }

  return {
    models: normalizeModels(existing?.models ?? []),
    synced_at: existing?.synced_at ?? null,
    note: existing?.note ?? null,
  };
}
