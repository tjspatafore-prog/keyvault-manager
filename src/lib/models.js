export const PROVIDERS = {
  google: { label: "Google Gemini", keyHint: "AIza…", docs: "https://aistudio.google.com/apikey", dot: "bg-sky-400" },
  openai: { label: "OpenAI", keyHint: "sk-…", docs: "https://platform.openai.com/api-keys", dot: "bg-emerald-400" },
  anthropic: { label: "Anthropic", keyHint: "sk-ant-…", docs: "https://console.anthropic.com/settings/keys", dot: "bg-orange-400" },
  grok: { label: "xAI Grok", keyHint: "xai-…", docs: "https://console.x.ai", dot: "bg-slate-300" },
  kimi: { label: "Moonshot Kimi", keyHint: "sk-…", docs: "https://platform.moonshot.ai/console/api-keys", dot: "bg-violet-400" },
  qwen: { label: "Alibaba Qwen", keyHint: "sk-…", docs: "https://bailian.console.alibabacloud.com", dot: "bg-amber-400" },
  openrouter: { label: "OpenRouter", keyHint: "sk-or-…", docs: "https://openrouter.ai/keys", dot: "bg-fuchsia-400" },
};

export const SEARCH_PROVIDERS = {
  tavily: { label: "Tavily Search", keyHint: "tvly-…", docs: "https://app.tavily.com/home", dot: "bg-cyan-400" },
  brave: { label: "Brave Search", keyHint: "BSA…", docs: "https://api.search.brave.com/app/keys", dot: "bg-orange-500" },
};

// Providers whose chat API accepts images and PDFs directly.
export const FILE_PROVIDERS = ["anthropic", "openai", "google"];

// The composer value that asks the router to choose.
export const AUTO_MODEL = "auto";

// Fallback catalog. The weekly refresh replaces it with the live list and prices.
export const MODELS = [
  { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "google", apiModel: "gemini-2.5-flash", tag: "Fast", note: "Cheapest everyday answers", inputPrice: 0.3, outputPrice: 2.5 },
  { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", provider: "google", apiModel: "gemini-2.5-pro", tag: "Deep", note: "Longer reasoning, big context", inputPrice: 1.25, outputPrice: 10 },
  { id: "claude-sonnet-4", name: "Claude Sonnet 4", provider: "anthropic", apiModel: "claude-sonnet-4-20250514", tag: "Balanced", note: "Best all-round writing", inputPrice: 3, outputPrice: 15 },
  { id: "claude-3-7-sonnet", name: "Claude 3.7 Sonnet", provider: "anthropic", apiModel: "claude-3-7-sonnet-latest", note: "Careful, structured analysis", inputPrice: 3, outputPrice: 15 },
  { id: "claude-opus-4", name: "Claude Opus 4", provider: "anthropic", apiModel: "claude-opus-4-20250514", tag: "Deep", note: "Anthropic's strongest reasoning", inputPrice: 15, outputPrice: 75 },
  { id: "gpt-4.1", name: "GPT-4.1", provider: "openai", apiModel: "gpt-4.1", tag: "Balanced", note: "Strong instruction following", inputPrice: 2, outputPrice: 8 },
  { id: "gpt-4.1-mini", name: "GPT-4.1 mini", provider: "openai", apiModel: "gpt-4.1-mini", tag: "Fast", note: "Low cost, still capable", inputPrice: 0.4, outputPrice: 1.6 },
  { id: "gpt-4o", name: "GPT-4o", provider: "openai", apiModel: "gpt-4o", note: "Proven general purpose", inputPrice: 2.5, outputPrice: 10 },
  { id: "grok-3", name: "Grok 3", provider: "grok", apiModel: "grok-3", note: "Candid, current-event aware", inputPrice: 3, outputPrice: 15 },
  { id: "grok-3-mini", name: "Grok 3 mini", provider: "grok", apiModel: "grok-3-mini", tag: "Fast", note: "Small and quick", inputPrice: 0.3, outputPrice: 0.5 },
  { id: "kimi-k2", name: "Kimi K2", provider: "kimi", apiModel: "kimi-k2-0711-preview", tag: "Long context", note: "Huge context, good with documents", inputPrice: 0.6, outputPrice: 2.5 },
  { id: "moonshot-v1-32k", name: "Moonshot 32k", provider: "kimi", apiModel: "moonshot-v1-32k", note: "Stable long-form answers", inputPrice: 1, outputPrice: 3 },
  { id: "qwen-max", name: "Qwen Max", provider: "qwen", apiModel: "qwen-max", note: "Alibaba's strongest general model", inputPrice: 1.6, outputPrice: 6.4 },
  { id: "qwen-plus", name: "Qwen Plus", provider: "qwen", apiModel: "qwen-plus", tag: "Fast", note: "Cheap and fast", inputPrice: 0.4, outputPrice: 1.2 },
  { id: "or-claude-sonnet", name: "Claude Sonnet (OpenRouter)", provider: "openrouter", apiModel: "anthropic/claude-sonnet-4.5", tag: "Balanced", note: "Claude through one OpenRouter key", inputPrice: 3, outputPrice: 15 },
  { id: "or-gemini-pro", name: "Gemini Pro (OpenRouter)", provider: "openrouter", apiModel: "google/gemini-2.5-pro", tag: "Deep", note: "Long reasoning through OpenRouter", inputPrice: 1.25, outputPrice: 10 },
  { id: "or-deepseek", name: "DeepSeek Chat (OpenRouter)", provider: "openrouter", apiModel: "deepseek/deepseek-chat-v3.1", tag: "Cheap", note: "Very low cost, solid answers", inputPrice: 0.25, outputPrice: 1 },
];

export const FOCUS_MODES = [
  { id: "web", label: "Web", hint: "Search the live web" },
  { id: "academic", label: "Academic", hint: "Papers, preprints, studies" },
  { id: "writing", label: "Writing", hint: "No search, just the model" },
  { id: "deep", label: "Deep research", hint: "Several search rounds, a long cited brief" },
  { id: "swarm", label: "Swarm", hint: "Several models answer, then one merges them" },
];

export const DEFAULT_MODEL = "gemini-2.5-flash";
export const DEFAULT_FOCUS = "web";

export const MODE_LABEL = Object.fromEntries(FOCUS_MODES.map((mode) => [mode.id, mode.label]));

const money = (value) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");

/** Turns stored catalog rows (snake_case) into the shape the UI uses. */
export function normalizeModels(rows = []) {
  return rows
    .filter((row) => row && PROVIDERS[row.provider] && (row.api_model || row.apiModel))
    .map((row) => {
      const apiModel = row.api_model || row.apiModel;
      return {
        id: row.id || `${row.provider}:${apiModel}`,
        name: row.name || apiModel,
        provider: row.provider,
        apiModel,
        tag: row.tag || "",
        note: row.note || "",
        inputPrice: typeof row.input_price === "number" ? row.input_price : (row.inputPrice ?? null),
        outputPrice: typeof row.output_price === "number" ? row.output_price : (row.outputPrice ?? null),
      };
    });
}

/** The model a new question starts on: Google's fast/cheap tier, else the cheapest known. */
export function defaultModelId(models) {
  const list = models?.length ? models : MODELS;
  const googleFast = list.find(
    (model) => model.provider === "google" && /fast|cheap/i.test(`${model.tag} ${model.name}`),
  );
  const known = list.find((model) => model.id === DEFAULT_MODEL || model.apiModel === DEFAULT_MODEL);
  const cheapest = [...list].sort((a, b) => (a.inputPrice ?? 999) - (b.inputPrice ?? 999))[0];
  return (googleFast || known || cheapest || list[0]).id;
}

export function resolveModel(models, id) {
  const list = models?.length ? models : MODELS;
  const match = list.find((model) => model.id === id) || list.find((model) => model.apiModel === id);
  if (match) return match;
  const fallbackId = defaultModelId(list);
  return list.find((model) => model.id === fallbackId) || list[0];
}

/**
 * The team a swarm runs: the chosen model plus up to two others whose providers
 * have a saved key, preferring different providers for genuinely different takes.
 */
export function swarmModels(models, keys, chosen) {
  const list = models?.length ? models : MODELS;
  const others = list.filter((model) => model.id !== chosen.id && keys?.[model.provider]);
  const team = [chosen];
  const covered = new Set([chosen.provider]);

  for (const model of others) {
    if (team.length >= 3) break;
    if (covered.has(model.provider)) continue;
    team.push(model);
    covered.add(model.provider);
  }
  for (const model of others) {
    if (team.length >= 3) break;
    if (!team.includes(model)) team.push(model);
  }
  return team;
}

/** "$2 in · $10 out" per 1M tokens, or "" when the price is unknown. */
export function formatPrice(model) {
  const { inputPrice, outputPrice } = model ?? {};
  if (typeof inputPrice !== "number" || typeof outputPrice !== "number") return "";
  return `$${money(inputPrice)} in · $${money(outputPrice)} out`;
}

export function modelsByProvider(models = MODELS) {
  return Object.keys(PROVIDERS)
    .map((provider) => ({
      provider,
      label: PROVIDERS[provider].label,
      models: models.filter((model) => model.provider === provider),
    }))
    .filter((group) => group.models.length > 0);
}

export const getModel = (id) => resolveModel(MODELS, id);