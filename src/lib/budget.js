export const DEFAULT_DAILY_LIMIT = 5;
export const DEFAULT_RUN_LIMIT = 0.5;

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

/** UTC midnight, so a day boundary never depends on the server's locale. */
export function startOfToday() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

/** Today's estimated spend plus the limits in force. A limit of 0 means no limit. */
export async function loadBudget(base44) {
  const settings = asList(await base44.entities.BudgetSetting.list({ limit: 1 }).catch(() => []));
  const setting = settings[0] ?? null;
  const recent = asList(
    await base44.entities.UsageLog.list({ sort: "-created_date", limit: 200 }).catch(() => []),
  );
  const today = startOfToday();
  const todayLogs = recent.filter((log) => (log.created_date ?? "") >= today);

  return {
    daily_limit: typeof setting?.daily_limit === "number" ? setting.daily_limit : DEFAULT_DAILY_LIMIT,
    run_limit: typeof setting?.run_limit === "number" ? setting.run_limit : DEFAULT_RUN_LIMIT,
    today_spend: todayLogs.reduce((sum, log) => sum + (typeof log.cost === "number" ? log.cost : 0), 0),
    today_runs: todayLogs.length,
  };
}

/** The message to refuse a run with, or null when it fits the budget. */
export function budgetBlock(estimate, budget) {
  if (estimate?.high === null || estimate?.high === undefined) return null;

  if (budget.run_limit > 0 && estimate.high > budget.run_limit) {
    return `This run could cost up to $${estimate.high.toFixed(2)}, above your per-run limit of $${budget.run_limit.toFixed(2)}. Raise the limit in settings or switch to a cheaper model.`;
  }

  if (budget.daily_limit > 0 && budget.today_spend + estimate.high > budget.daily_limit) {
    return `You've used about $${budget.today_spend.toFixed(2)} of today's $${budget.daily_limit.toFixed(2)} estimated budget. This run could pass it — raise the limit in settings or pick a cheaper model.`;
  }

  return null;
}

/** Records what a finished run roughly cost, so the daily total stays honest. */
export async function logUsage(base44, { model, mode, label, inputTokens, outputTokens, outputChars, cost: explicitCost }) {
  const tokensOut =
    typeof outputTokens === "number" ? outputTokens : Math.max(1, Math.round((outputChars ?? 0) / 4));
  const inPrice = typeof model?.inputPrice === "number" ? model.inputPrice : 0;
  const outPrice = typeof model?.outputPrice === "number" ? model.outputPrice : 0;
  const cost =
    typeof explicitCost === "number" && Number.isFinite(explicitCost)
      ? explicitCost
      : (inputTokens / 1_000_000) * inPrice + (tokensOut / 1_000_000) * outPrice;

  await base44.entities.UsageLog.create({
    model_id: model?.id ?? "",
    mode: mode ?? "web",
    label: String(label ?? "").slice(0, 120),
    tokens_in: inputTokens,
    tokens_out: tokensOut,
    cost,
  }).catch(() => {});

  return { cost, tokensIn: inputTokens, tokensOut };
}