import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import UsageChart from "@/components/app/UsageChart";
import { useModels } from "@/hooks/useModels";
import { getUsageSummary } from "@/lib/server-fns";
import { formatUsd } from "@/lib/cost";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/usage")({
  ssr: false,
  head: () => ({ meta: [{ title: "Usage · BYOK" }] }),
  component: UsagePage,
});

const RANGES = [7, 30];

const compact = (value) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);

function UsagePage() {
  const [days, setDays] = useState(30);
  const { data } = useQuery({
    queryKey: ["usage", days],
    queryFn: () => getUsageSummary({ data: { days } }),
  });
  const { models } = useModels();

  const totals = data?.totals ?? { cost: 0, runs: 0, tokens_in: 0, tokens_out: 0 };
  const nameFor = (id) => models.find((model) => model.id === id)?.name ?? id ?? "Unknown model";

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[900px] px-5 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Spend</p>
            <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">Usage</h1>
            <p className="mt-1.5 max-w-[58ch] text-[13px] leading-relaxed text-muted-foreground">
              Every run is recorded with the tokens the provider reported and the price on that model. These are
              estimates against your own provider bill, not a charge from us.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card/50 p-1">
            {RANGES.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setDays(value)}
                className={cn(
                  "rounded px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.1em] transition",
                  days === value ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {value}d
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
          <Stat label="Estimated spend" value={formatUsd(totals.cost)} hint={`last ${days} days`} />
          <Stat label="Runs" value={String(totals.runs)} hint="answers and agent tasks" />
          <Stat
            label="Tokens"
            value={`${compact(totals.tokens_in)} / ${compact(totals.tokens_out)}`}
            hint="in / out"
          />
        </div>

        <div className="mt-3 rounded-xl border border-border bg-card/40 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Daily spend</p>
          <div className="mt-2">
            <UsageChart data={data?.by_day ?? []} />
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-border bg-card/40 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">By model</p>
          {data?.by_model?.length ? (
            <div className="mt-2">
              <div className="flex items-center gap-3 border-b border-border pb-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                <span className="min-w-0 flex-1">Model</span>
                <span className="w-14 shrink-0 text-right">Runs</span>
                <span className="w-24 shrink-0 text-right">Tokens</span>
                <span className="w-16 shrink-0 text-right">Spend</span>
              </div>
              {data.by_model.map((row) => (
                <div key={row.model_id} className="flex items-center gap-3 border-b border-border/50 py-2 last:border-0">
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground">{nameFor(row.model_id)}</span>
                  <span className="w-14 shrink-0 text-right font-mono text-[11px] text-muted-foreground">
                    {row.runs}
                  </span>
                  <span className="w-24 shrink-0 text-right font-mono text-[11px] text-muted-foreground">
                    {compact(row.tokens_in)} / {compact(row.tokens_out)}
                  </span>
                  <span className="w-16 shrink-0 text-right font-mono text-[11.5px] text-foreground">
                    {formatUsd(row.cost)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[12.5px] text-muted-foreground">Nothing recorded in this window yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-border bg-card/40 p-3.5">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-[20px] font-semibold leading-none text-foreground">{value}</p>
      <p className="mt-1 font-mono text-[10px] text-muted-foreground">{hint}</p>
    </div>
  );
}