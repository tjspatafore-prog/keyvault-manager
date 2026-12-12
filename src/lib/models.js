export const PROVIDERS = {
  google: { label: "Google Gemini", keyHint: "AIza…", docs: "https://aistudio.google.com/apikey", dot: "bg-sky-400" },
  openai: { label: "OpenAI", keyHint: "sk-…", docs: "https://platform.openai.com/api-keys", dot: "bg-emerald-400" },
  anthropic: { label: "Anthropic", keyHint: "sk-ant-…", docs: "https://console.anthropic.com/settings/keys", dot: "bg-orange-400" },
  grok: { label: "xAI Grok", keyHint: "xai-…", docs: "https://console.x.ai", dot: "bg-slate-300" },
  kimi: { label: "Moonshot Kimi", keyHint: "sk-…", docs: "https://platform.moonshot.ai/console/api-keys", dot: "bg-violet-400" },
  qwen: { label: "Alibaba Qwen", keyHint: "sk-…", docs: "https://bailian.console.alibabacloud.com", dot: "bg-amber-400" },
};

export const MODELS = [
  { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "google", apiModel: "gemini-2.5-flash", tag: "Fast", note: "Cheapest everyday answers" },
  { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", provider: "google", apiModel: "gemini-2.5-pro", tag: "Deep", note: "Longer reasoning, big context" },
  { id: "claude-sonnet-4", name: "Claude Sonnet 4", provider: "anthropic", apiModel: "claude-sonnet-4-20250514", tag: "Balanced", note: "Best all-round writing" },
  { id: "claude-3-7-sonnet", name: "Claude 3.7 Sonnet", provider: "anthropic", apiModel: "claude-3-7-sonnet-latest", note: "Careful, structured analysis" },
  { id: "claude-3-5-haiku", name: "Claude 3.5 Haiku", provider: "anthropic", apiModel: "claude-3-5-haiku-latest", tag: "Fast", note: "Quick and inexpensive" },
  { id: "gpt-4.1", name: "GPT-4.1", provider: "openai", apiModel: "gpt-4.1", tag: "Balanced", note: "Strong instruction following" },
  { id: "gpt-4.1-mini", name: "GPT-4.1 mini", provider: "openai", apiModel: "gpt-4.1-mini", tag: "Fast", note: "Low cost, still capable" },
  { id: "gpt-4o", name: "GPT-4o", provider: "openai", apiModel: "gpt-4o", note: "Proven general purpose" },
  { id: "grok-3", name: "Grok 3", provider: "grok", apiModel: "grok-3", note: "Candid, current-event aware" },
  { id: "grok-3-mini", name: "Grok 3 mini", provider: "grok", apiModel: "grok-3-mini", tag: "Fast", note: "Small and quick" },
  { id: "kimi-k2", name: "Kimi K2", provider: "kimi", apiModel: "kimi-k2-0711-preview", tag: "Long context", note: "Huge context, good with documents" },
  { id: "moonshot-v1-32k", name: "Moonshot 32k", provider: "kimi", apiModel: "moonshot-v1-32k", note: "Stable long-form answers" },
  { id: "qwen-max", name: "Qwen Max", provider: "qwen", apiModel: "qwen-max", note: "Alibaba's strongest general model" },
  { id: "qwen-plus", name: "Qwen Plus", provider: "qwen", apiModel: "qwen-plus", tag: "Fast", note: "Cheap and fast" },
];

export const FOCUS_MODES = [
  { id: "web", label: "Web", hint: "Search the live web" },
  { id: "academic", label: "Academic", hint: "Papers, preprints, studies" },
  { id: "writing", label: "Writing", hint: "No search, just the model" },
];

export const DEFAULT_MODEL = "gemini-2.5-flash";
export const DEFAULT_FOCUS = "web";

export const getModel = (id) => MODELS.find((m) => m.id === id) ?? MODELS[0];

export const modelsByProvider = () =>
  Object.keys(PROVIDERS).map((provider) => ({
    provider,
    label: PROVIDERS[provider].label,
    models: MODELS.filter((m) => m.provider === provider),
  }));