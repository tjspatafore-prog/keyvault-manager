import { PROVIDERS } from "./models";

const PER_MILLION = 1_000_000;
const CHARS_PER_TOKEN = 4;

// Rough input/output token shapes per run type. Estimates only — real usage varies.
const RUN_SHAPES = {
  chat: { input: 400, output: 1000 },
  web: { input: 2200, output: 900 },
  academic: { input: 2600, output: 1100 },
  writing: { input: 400, output: 1000 },
  deep: { input: 9000, output: 4000 },
  swarm: { input: 12000, output: 6500 },
  task: { input: 9000, output: 6000 },
};

export const HEAVY_MODES = ["deep", "swarm"];

/** Low/high dollar estimate for one run with this model. */
export function estimateRun(model, { mode = "chat", promptChars = 0, attachments = 0 } = {}) {
  const shape = RUN_SHAPES[mode] ?? RUN_SHAPES.chat;
  const promptTokens = Math.ceil(promptChars / CHARS_PER_TOKEN) + attachments * 900;
  const inputTokens = shape.input + promptTokens;
  const outputTokens = shape.output;
  const inPrice = model?.inputPrice;
  const outPrice = model?.outputPrice;

  if (typeof inPrice !== "number" || typeof outPrice !== "number") {
    return { inputTokens, outputTokens, exact: null, low: null, high: null };
  }

  const exact = (inputTokens / PER_MILLION) * inPrice + (outputTokens / PER_MILLION) * outPrice;
  return { inputTokens, outputTokens, exact, low: exact * 0.6, high: exact * 1.7 };
}

/** Dollars for a known token count at this model's published prices. */
export function costOf(model, tokensIn = 0, tokensOut = 0) {
  const inPrice = typeof model?.inputPrice === "number" ? model.inputPrice : 0;
  const outPrice = typeof model?.outputPrice === "number" ? model.outputPrice : 0;
  return (tokensIn / PER_MILLION) * inPrice + (tokensOut / PER_MILLION) * outPrice;
}

export function formatUsd(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  if (value === 0) return "$0";
  if (value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}

export function formatEstimate(estimate) {
  if (estimate?.low === null || estimate?.low === undefined) return "cost unknown for this model";
  if (estimate.high < 0.01) return `under ${formatUsd(0.01)}`;
  return `~${formatUsd(estimate.low)}–${formatUsd(estimate.high)}`;
}

export const providerLabel = (provider) => PROVIDERS[provider]?.label ?? provider;