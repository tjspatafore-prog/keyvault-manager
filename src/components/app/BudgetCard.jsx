import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBudget } from "@/hooks/useBudget";
import { saveBudget } from "@/lib/server-fns";
import { formatUsd } from "@/lib/cost";

export default function BudgetCard() {
  const { budget } = useBudget();
  const [daily, setDaily] = useState("");
  const [run, setRun] = useState("");
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!budget) return;
    setDaily(String(budget.daily_limit));
    setRun(String(budget.run_limit));
  }, [budget?.daily_limit, budget?.run_limit]);

  const save = async () => {
    setSaving(true);
    try {
      await saveBudget({
        data: { daily_limit: Number(daily) || 0, run_limit: Number(run) || 0 },
      });
      await queryClient.invalidateQueries({ queryKey: ["budget"] });
      toast.success("Budget updated");
    } catch (err) {
      toast.error(err?.message || "Could not save the budget.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-border bg-card/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Spending guardrails</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
            A run is refused before it starts if its estimate would pass these limits. Set a limit to 0 for no limit.
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-[16px] font-semibold leading-none text-foreground">
            {formatUsd(budget?.today_spend ?? 0)}
          </p>
          <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
            {budget?.today_runs ?? 0} runs today
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="daily-limit" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Daily limit (USD)
          </Label>
          <Input
            id="daily-limit"
            value={daily}
            onChange={(event) => setDaily(event.target.value)}
            inputMode="decimal"
            className="font-mono text-[12.5px]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="run-limit" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Per-run limit (USD)
          </Label>
          <Input
            id="run-limit"
            value={run}
            onChange={(event) => setRun(event.target.value)}
            inputMode="decimal"
            className="font-mono text-[12.5px]"
          />
        </div>
      </div>

      <Button size="sm" onClick={save} disabled={saving} className="mt-3 gap-1.5">
        {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
        Save limits
      </Button>
    </div>
  );
}