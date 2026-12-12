import Markdown from "@/components/app/Markdown";
import { formatUsd } from "@/lib/cost";
import { cn } from "@/lib/utils";

export default function ArenaAnswer({ side, modelName, answer, error, cost, latency, winner, onVote }) {
  const won = winner === side;

  return (
    <div className={cn("rounded-xl border bg-card/60 p-4", won ? "border-primary/50" : "border-border")}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {modelName || side.toUpperCase()}
        </p>
        {typeof cost === "number" ? (
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
            {formatUsd(cost)}
            {typeof latency === "number" ? ` · ${(latency / 1000).toFixed(1)}s` : ""}
          </span>
        ) : null}
      </div>

      {error ? (
        <p className="mt-2 text-[12.5px] leading-relaxed text-destructive">{error}</p>
      ) : (
        <div className="scrollbar-slim mt-2 max-h-[430px] overflow-y-auto">
          <Markdown content={answer || ""} />
        </div>
      )}

      {onVote ? (
        <button
          type="button"
          onClick={() => onVote(side)}
          className={cn(
            "mt-3 w-full rounded-lg border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition",
            won
              ? "border-primary/50 bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {won ? "Voted better" : "This one is better"}
        </button>
      ) : null}
    </div>
  );
}