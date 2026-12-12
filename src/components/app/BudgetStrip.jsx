import { useBudget } from "@/hooks/useBudget";
import { useKeys } from "@/hooks/useKeys";
import { useModels } from "@/hooks/useModels";
import { AUTO_MODEL, resolveModel } from "@/lib/models";
import { routeModel } from "@/lib/router";
import { estimateRun, formatEstimate, formatUsd } from "@/lib/cost";
import { cn } from "@/lib/utils";

/** One calm line: what this run should cost and how much of today is left. */
export default function BudgetStrip({ modelId, focus }) {
  const { budget } = useBudget();
  const { keys } = useKeys();
  const { models } = useModels();
  if (!budget) return null;

  const keyMap = Object.fromEntries(keys.map((key) => [key.provider, true]));
  const model =
    modelId === AUTO_MODEL
      ? (routeModel(models, keyMap, focus)?.model ?? resolveModel(models, modelId))
      : resolveModel(models, modelId);
  const estimate = estimateRun(model, { mode: focus });
  const overRun = budget.run_limit > 0 && estimate.high !== null && estimate.high > budget.run_limit;
  const overDay =
    budget.daily_limit > 0 && estimate.high !== null && budget.today_spend + estimate.high > budget.daily_limit;
  const blocked = overRun || overDay;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 pt-1.5 font-mono text-[10.5px]",
        blocked ? "text-destructive" : "text-muted-foreground",
      )}
    >
      <span>
        {formatEstimate(estimate)} estimated · {model.name}
      </span>
      <span>
        {formatUsd(budget.today_spend)} of{" "}
        {budget.daily_limit > 0 ? formatUsd(budget.daily_limit) : "no limit"} today
        {blocked ? " · over budget" : ""}
      </span>
    </div>
  );
}