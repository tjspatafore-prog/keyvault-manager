export const PROVIDERS = {
  google: { label: "Google Gemini", keyHint: "AIza…", docs: "https://aistudio.google.com/apikey", dot: "bg-sky-400" },
  openai: { label: "OpenAI", keyHint: "sk-…", docs: "https://platform.openai.com/api-keys", dot: "bg-emerald-400" },
  anthropic: { label: "Anthropic", keyHint: "sk-ant-…", docs: "https://console.anthropic.com/settings/keys", dot: "bg-orange-400" },
  grok: { label: "xAI Grok", keyHint: "xai-…", docs: "https://console.x.ai", dot: "bg-slate-300" },
  kimi: { label: "Moonshot Kimi", keyHint: "sk-…", docs: "https://platform.moonshot.ai/console/api-keys", dot: "bg-violet-400" },
  qwen: { label: "Alibaba Qwen", keyHint: "sk-…", docs: "https://bailian.console.alibabacloud.com", dot: "bg-amber-400" },
  minimax: {
    label: "MiniMax",
    keyHint: "eyJ…",
    docs: "https://platform.minimax.io/user-center/basic-information/interface-key",
    dot: "bg-rose-400",
  },
  openrouter: { label: "OpenRouter", keyHint: "sk-or-…", docs: "https://openrouter.ai/keys", dot: "bg-fuchsia-400" },
};

export const SEARCH_PROVIDERS = {
  tavily: { label: "Tavily Search", keyHint: "tvly-…", docs: "https://app.tavily.com/home", dot: "bg-cyan-400" },
  brave: { label: "Brave Search", keyHint: "BSA…", docs: "https://api.search.brave.com/app/keys", dot: "bg-orange-500" },
};

export const VOICE_PROVIDERS = {
  deepgram: {
    label: "Deepgram Voice (STT & Aura-2 TTS)",
    keyHint: "Token…",
    docs: "https://console.deepgram.com",
    dot: "bg-teal-400",
  },
};

export const DEEPGRAM_VOICES = [
  { id: "aura-2-thalia-en", label: "Thalia (Clear, warm)" },
  { id: "aura-2-orion-en", label: "Orion (Deep, calm)" },
  { id: "aura-2-luna-en", label: "Luna (Friendly, conversational)" },
  { id: "aura-2-arcas-en", label: "Arcas (Crisp, authoritative)" },
];

// Providers whose chat API accepts images and PDFs directly.
export const FILE_PROVIDERS = ["anthropic", "openai", "google"];

// The composer value that asks the router to choose.
export const AUTO_MODEL = "auto";

export const EXCLUDED_MODEL_PATTERN =
  /\bbatch\b|:(free|beta|extended|nitro|floor|online|exacto)|thinking|audio|image|vision|embed|moderation|realtime|guard|whisper|tts|dall-e|sora|codex|deep-research|safeguard/i;

const isBatchRow = (row) =>
  /\bbatch\b/i.test(`${row?.id ?? ""} ${row?.name ?? ""} ${row?.api_model ?? row?.apiModel ?? ""}`);

// Fallback catalog (December 2026). Weekly refresh keeps live pricing and new releases synced.
export const MODELS = [
  // Google Gemini
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", provider: "google", apiModel: "gemini-4-carbon", tag: "Deep", note: "Google's flagship deep reasoning", inputPrice: 4, outputPrice: 20 },
  { id: "gemini-4-argon", name: "Gemini 4 Argon", provider: "google", apiModel: "gemini-4-argon", tag: "Deep", note: "High-capacity Gemini 4 reasoning", inputPrice: 4, outputPrice: 20 },
  { id: "gemini-4-neon", name: "Gemini 4 Neon", provider: "google", apiModel: "gemini-4-neon", tag: "Deep", note: "Coding & multi-step engineering", inputPrice: 3, outputPrice: 15 },
  { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", provider: "google", apiModel: "gemini-4-hydrogen", tag: "Balanced", note: "Fast, capable Gemini 4 tier", inputPrice: 1.5, outputPrice: 7.5 },
  { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash", provider: "google", apiModel: "gemini-3.8-flash", tag: "Fast", note: "High-volume, fast everyday work", inputPrice: 0.75, outputPrice: 3.75 },

  // OpenAI
  { id: "gpt-6.3-astra", name: "GPT-6.3 Astra", provider: "openai", apiModel: "gpt-6.3-astra", tag: "Deep", note: "Strongest reasoning & frontier coding", inputPrice: 8, outputPrice: 40 },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol", provider: "openai", apiModel: "gpt-6.2-sol", tag: "Balanced", note: "Go-to everyday agent & research tier", inputPrice: 2, outputPrice: 10 },
  { id: "gpt-6.1-terra", name: "GPT-6.1 Terra", provider: "openai", apiModel: "gpt-6.1-terra", tag: "Balanced", note: "Efficient visual & writing tier", inputPrice: 1, outputPrice: 5 },
  { id: "gpt-6-luna", name: "GPT-6 Luna", provider: "openai", apiModel: "gpt-6-luna", tag: "Fast", note: "Ultra-low-cost, fast answers", inputPrice: 0.1, outputPrice: 0.5 },

  // Anthropic (hyphenated direct API IDs)
  { id: "claude-fable-5-2", name: "Claude Fable 5.2", provider: "anthropic", apiModel: "claude-fable-5-2", tag: "Deep", note: "Top-tier demanding agentic reasoning", inputPrice: 8, outputPrice: 40 },
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", provider: "anthropic", apiModel: "claude-opus-5-5", tag: "Deep", note: "Long-running coding & synthesis", inputPrice: 4, outputPrice: 20 },
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", provider: "anthropic", apiModel: "claude-sonnet-5-5", tag: "Balanced", note: "Balanced speed & strong writing", inputPrice: 2, outputPrice: 10 },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", provider: "anthropic", apiModel: "claude-haiku-5-5", tag: "Fast", note: "Snappy, high-volume tasks", inputPrice: 0.5, outputPrice: 2.5 },

  // xAI Grok
  { id: "grok-4.7", name: "Grok 4.7", provider: "grok", apiModel: "grok-4.7", tag: "Deep", note: "Flagship reasoning, current-event aware", inputPrice: 2, outputPrice: 6 },
  { id: "grok-4.6", name: "Grok 4.6", provider: "grok", apiModel: "grok-4.6", tag: "Balanced", note: "Fast multimodal analysis", inputPrice: 2, outputPrice: 6 },
  { id: "grok-4.3", name: "Grok 4.3", provider: "grok", apiModel: "grok-4.3", tag: "Fast", note: "1M context value tier", inputPrice: 1.25, outputPrice: 2.5 },

  // Moonshot Kimi
  { id: "kimi-k3.1-pro", name: "Kimi K3.1 Pro", provider: "kimi", apiModel: "kimi-k3.1-pro", tag: "Long context", note: "1M context flagship post-trained model", inputPrice: 2, outputPrice: 10 },
  { id: "kimi-k3.1-pro-highspeed", name: "Kimi K3.1 Pro Highspeed", provider: "kimi", apiModel: "kimi-k3.1-pro-highspeed", tag: "Fast", note: "High-throughput K3.1 tier", inputPrice: 4, outputPrice: 20 },
  { id: "kimi-k3", name: "Kimi K3", provider: "kimi", apiModel: "kimi-k3", tag: "Balanced", note: "1M context document workhorse", inputPrice: 3, outputPrice: 15 },

  // Alibaba Qwen
  { id: "qwen4-max", name: "Qwen 4 Max", provider: "qwen", apiModel: "qwen4-max", tag: "Deep", note: "Alibaba's flagship general model", inputPrice: 1.6, outputPrice: 6.4 },
  { id: "qwen-plus", name: "Qwen Plus", provider: "qwen", apiModel: "qwen-plus", tag: "Fast", note: "Balanced & cost-efficient", inputPrice: 0.4, outputPrice: 1.2 },

  // MiniMax
  { id: "minimax-m4", name: "MiniMax M4", provider: "minimax", apiModel: "MiniMax-M4", tag: "Deep", note: "1M context multimodal MoE flagship", inputPrice: 0.8, outputPrice: 3.1 },
  { id: "minimax-m3", name: "MiniMax M3", provider: "minimax", apiModel: "MiniMax-M3", tag: "Balanced", note: "Reliable coding & reasoning value", inputPrice: 0.3, outputPrice: 1.2 },
  { id: "minimax-m3.1-flash", name: "MiniMax M3.1 Flash", provider: "minimax", apiModel: "MiniMax-M3.1-Flash", tag: "Fast", note: "Fast, ultra-low-cost MiniMax", inputPrice: 0.15, outputPrice: 0.6 },

  // OpenRouter
  { id: "or-claude-opus-5-5", name: "Claude Opus 5.5 (OpenRouter)", provider: "openrouter", apiModel: "anthropic/claude-opus-5.5", tag: "Deep", note: "Claude Opus 5.5 via OpenRouter", inputPrice: 4, outputPrice: 20 },
  { id: "or-claude-sonnet-5-5", name: "Claude Sonnet 5.5 (OpenRouter)", provider: "openrouter", apiModel: "anthropic/claude-sonnet-5.5", tag: "Balanced", note: "Claude Sonnet 5.5 via OpenRouter", inputPrice: 2, outputPrice: 10 },
  { id: "or-gpt-6.3-astra", name: "GPT-6.3 Astra (OpenRouter)", provider: "openrouter", apiModel: "openai/gpt-6.3-astra", tag: "Deep", note: "GPT-6.3 Astra via OpenRouter", inputPrice: 8, outputPrice: 40 },
  { id: "or-gpt-6.2-sol", name: "GPT-6.2 Sol (OpenRouter)", provider: "openrouter", apiModel: "openai/gpt-6.2-sol", tag: "Balanced", note: "GPT-6.2 Sol via OpenRouter", inputPrice: 2, outputPrice: 10 },
  { id: "or-gemini-4-neon", name: "Gemini 4 Neon (OpenRouter)", provider: "openrouter", apiModel: "google/gemini-4-neon", tag: "Deep", note: "Gemini 4 Neon via OpenRouter", inputPrice: 3, outputPrice: 15 },
  { id: "or-grok-4.7", name: "Grok 4.7 (OpenRouter)", provider: "openrouter", apiModel: "x-ai/grok-4.7", tag: "Deep", note: "Grok 4.7 via OpenRouter", inputPrice: 2, outputPrice: 6 },
  { id: "or-minimax-m4", name: "MiniMax M4 (OpenRouter)", provider: "openrouter", apiModel: "minimax/minimax-m4", tag: "Cheap", note: "MiniMax M4 via OpenRouter", inputPrice: 0.8, outputPrice: 3.1 },
];

export const DEFAULT_MODEL = "gemini-3.8-flash";
export const DEFAULT_FOCUS = "chat";

export const WEB_SEARCH_MODES = ["web", "academic", "deep"];
export const usesWebSearch = (mode) => WEB_SEARCH_MODES.includes(mode);

export const MODE_LABEL = Object.fromEntries(
  [
    { id: "chat", label: "Chat" },
    { id: "web", label: "Web" },
    { id: "deep", label: "Deep research" },
    { id: "swarm", label: "Swarm" },
    { id: "academic", label: "Academic" },
    { id: "writing", label: "Chat" },
  ].map((mode) => [mode.id, mode.label]),
);

export const FOCUS_MODES = [
  { id: "chat", label: "Chat", hint: "Direct chat from the model's training data (no web search)" },
  { id: "web", label: "Web", hint: "Search the live web with inline citations" },
  { id: "deep", label: "Deep research", hint: "Multi-angle web research and a long cited brief" },
  { id: "swarm", label: "Swarm", hint: "Several models answer in parallel, then one merges them" },
  { id: "academic", label: "Academic", hint: "Search papers, preprints, and studies" },
];

const money = (value) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");

/** Turns stored catalog rows (snake_case) into the shape the UI uses. */
export function normalizeModels(rows = []) {
  return rows
    .filter((row) => row && PROVIDERS[row.provider] && (row.api_model || row.apiModel) && !isBatchRow(row))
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
  const findIn = (pool) => {
    const exact = pool.find((model) => model.id === id) || pool.find((model) => model.apiModel === id);
    if (exact) return exact;
    const colon = typeof id === "string" ? id.indexOf(":") : -1;
    if (colon > 0) {
      const provider = id.slice(0, colon);
      const slug = id.slice(colon + 1);
      return pool.find(
        (model) => model.provider === provider && (model.apiModel === slug || model.id === slug),
      );
    }
    return null;
  };
  const match = findIn(list) || findIn(MODELS);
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

/** "$2 in - $10 out" per 1M tokens, or "" when the price is unknown. */
export function formatPrice(model) {
  const { inputPrice, outputPrice } = model ?? {};
  if (typeof inputPrice !== "number" || typeof outputPrice !== "number") return "";
  return `$${money(inputPrice)} in - $${money(outputPrice)} out`;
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
