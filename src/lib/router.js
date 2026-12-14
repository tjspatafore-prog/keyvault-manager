import { MODE_LABEL } from "./models";
import { estimateRun, formatUsd } from "./cost";

const HEAVY = new Set(["deep", "swarm", "task"]);
const LIGHT_NAME = /mini|flash|nano|lite|small/i;

/**
 * Picks the cheapest model that can hold this run, among providers with a saved
 * key. Heavy runs skip the fast/cheap tier. Returns the model plus the sentence
 * shown next to the answer.
 */
export function routeModel(models, keys = {}, focus = "chat") {
  const usable = (models ?? []).filter(
    (model) =>
      keys?.[model.provider] &&
      typeof model.inputPrice === "number" &&
      typeof model.outputPrice === "number",
  );
  if (!usable.length) return null;

  // An OpenRouter key covers the whole catalog, so Auto stays on OpenRouter while it exists.
  const viaOpenRouter = usable.filter((model) => model.provider === "openrouter");
  const list = viaOpenRouter.length ? viaOpenRouter : usable;

  const capable = HEAVY.has(focus)
    ? list.filter((model) => !LIGHT_NAME.test(`${model.name} ${model.tag}`) && model.outputPrice >= 2)
    : list;
  const pool = capable.length ? capable : list;

  const price = (model) => estimateRun(model, { mode: focus }).exact ?? Infinity;
  const pick = [...pool].sort((a, b) => price(a) - price(b))[0];
  const label = (MODE_LABEL[focus] ?? focus).toLowerCase();
  const source = pick.provider === "openrouter" ? "OpenRouter " : "";

  return {
    model: pick,
    reason: `Auto · cheapest ${source}model that can hold a ${label} run (${formatUsd(price(pick))} est)`,
  };
}