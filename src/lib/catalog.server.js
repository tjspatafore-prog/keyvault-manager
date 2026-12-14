import { EXCLUDED_MODEL_PATTERN, MODELS, normalizeModels } from "@/lib/models";

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_MIN_AGE_MS = 6 * 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 10 * 60 * 1000;
const CATALOG_NOTE = "Synced from OpenRouter public models API (v2)";

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

const PREFIX_MAP = [
  { prefix: "google/", provider: "google", tag: "Balanced", extraLimit: 2 },
  { prefix: "openai/", provider: "openai", tag: "Balanced", extraLimit: 2 },
  { prefix: "anthropic/", provider: "anthropic", tag: "Balanced", extraLimit: 2 },
  { prefix: "x-ai/", provider: "grok", tag: "Balanced", extraLimit: 2 },
  { prefix: "moonshotai/", provider: "kimi", tag: "Long context", extraLimit: 2 },
  { prefix: "qwen/", provider: "qwen", tag: "Balanced", extraLimit: 2 },
  { prefix: "minimax/", provider: "minimax", tag: "Balanced", extraLimit: 2 },
];

const canonicalKey = (provider, apiModel) =>
  `${provider}:${String(apiModel ?? "").toLowerCase().replace(/\./g, "-")}`;

const hasBatchModels = (rows = []) =>
  rows.some((row) =>
    /\bbatch\b/i.test(`${row?.id ?? ""} ${row?.name ?? ""} ${row?.api_model ?? row?.apiModel ?? ""}`),
  );

function toCatalogRow(model) {
  return {
    id: model.id,
    name: model.name,
    provider: model.provider,
    api_model: model.apiModel,
    tag: model.tag,
    note: model.note,
    input_price: model.inputPrice,
    output_price: model.outputPrice,
  };
}

function pricePerMillion(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Number((n * 1_000_000).toFixed(4));
}

function inferTag(name, fallbackTag, inPrice) {
  if (/flash|mini|nano|fast|haiku|luna/i.test(name)) return "Fast";
  if (/opus|fable|astra|carbon|argon|max|pro/i.test(name) || inPrice >= 3) return "Deep";
  return fallbackTag;
}

export function buildCatalogFromOpenRouter(rawModels = []) {
  const sorted = [...rawModels].sort((a, b) => Number(b?.created ?? 0) - Number(a?.created ?? 0));

  const validRows = [];
  const livePricing = new Map();

  for (const row of sorted) {
    const slug = String(row?.id ?? "");
    const name = String(row?.name ?? "").replace(/^[^:]+:\s*/, "").trim();
    const inPrice = pricePerMillion(row?.pricing?.prompt);
    const outPrice = pricePerMillion(row?.pricing?.completion);
    if (!slug || !name || inPrice === null || outPrice === null) continue;
    if (inPrice <= 0 || outPrice <= 0) continue;
    if (EXCLUDED_MODEL_PATTERN.test(slug) || EXCLUDED_MODEL_PATTERN.test(name)) continue;

    const orKey = canonicalKey("openrouter", slug);
    if (!livePricing.has(orKey)) livePricing.set(orKey, { input_price: inPrice, output_price: outPrice });

    const match = PREFIX_MAP.find((entry) => slug.startsWith(entry.prefix));
    if (match) {
      let apiModel = slug.slice(match.prefix.length);
      if (match.provider === "anthropic") {
        apiModel = apiModel.replace(/(\d)\.(\d)/g, "$1-$2");
      }
      const key = canonicalKey(match.provider, apiModel);
      if (!livePricing.has(key)) livePricing.set(key, { input_price: inPrice, output_price: outPrice });
      validRows.push({ slug, name, inPrice, outPrice, match, apiModel, key });
    } else {
      validRows.push({ slug, name, inPrice, outPrice, match: null, apiModel: slug, key: orKey });
    }
  }

  // Curated-first merge: keep all requested flagship/balanced/fast models and update
  // their live pricing whenever OpenRouter publishes a matching slug.
  const merged = MODELS.map((curated) => {
    const row = toCatalogRow(curated);
    const priced = livePricing.get(canonicalKey(curated.provider, curated.apiModel));
    if (priced) {
      row.input_price = priced.input_price;
      row.output_price = priced.output_price;
    }
    return row;
  });

  const seen = new Set(merged.map((m) => canonicalKey(m.provider, m.api_model)));
  const extraCounts = {};

  for (const item of validRows) {
    if (!item.match) continue;
    if (seen.has(item.key)) continue;
    const count = extraCounts[item.match.provider] ?? 0;
    if (count >= item.match.extraLimit) continue;

    seen.add(item.key);
    extraCounts[item.match.provider] = count + 1;
    merged.push({
      id: `${item.match.provider}:${item.apiModel}`.slice(0, 80),
      name: item.name.slice(0, 60),
      provider: item.match.provider,
      api_model: item.apiModel.slice(0, 90),
      tag: inferTag(item.name, item.match.tag, item.inPrice),
      note: "Synced from live OpenRouter model pricing",
      input_price: item.inPrice,
      output_price: item.outPrice,
    });
  }

  return merged.slice(0, 52);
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
    note: CATALOG_NOTE,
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

function mergeFallbackCatalog(existingModels = []) {
  const curated = normalizeModels(MODELS);
  const existing = normalizeModels(existingModels).filter(
    (model) => !EXCLUDED_MODEL_PATTERN.test(model.apiModel) && !EXCLUDED_MODEL_PATTERN.test(model.name),
  );
  const seen = new Set(curated.map((model) => canonicalKey(model.provider, model.apiModel)));
  const combined = [...curated];
  for (const model of existing) {
    const key = canonicalKey(model.provider, model.apiModel);
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(model);
  }
  return combined.slice(0, 52);
}

export async function getOrRefreshCatalog(service) {
  const listResult = await service.entities.ModelCatalog.list({ limit: 1 }).catch(() => []);
  const existing = asList(listResult)[0];
  const outdatedFormat = !String(existing?.note ?? "").includes("(v2)");
  const stale =
    !existing?.synced_at ||
    !existing?.models?.length ||
    outdatedFormat ||
    hasBatchModels(existing.models) ||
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
        // Fall through cleanly to merged stored + built-in MODELS.
      }
    }
  }

  const stored = normalizeModels(existing?.models ?? []);
  return {
    models: stored.length && !outdatedFormat && !hasBatchModels(existing?.models ?? []) ? stored : mergeFallbackCatalog(stored),
    synced_at: existing?.synced_at ?? null,
    note: existing?.note ?? null,
  };
}
