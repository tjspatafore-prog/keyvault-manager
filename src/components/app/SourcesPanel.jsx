import { cn } from "@/lib/utils";

export default function SourcesPanel({ sources, active, onSelect }) {
  if (!sources?.length) return null;

  return (
    <div className="mt-5 border-t border-border pt-4">
      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        Sources · {sources.length}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {sources.map((source, index) => {
          const n = index + 1;
          return (
            <a
              key={`${source.url}-${n}`}
              href={source.url}
              target="_blank"
              rel="noreferrer"
              onMouseEnter={() => onSelect?.(n)}
              onFocus={() => onSelect?.(n)}
              className={cn(
                "rounded-xl border p-2.5 transition",
                active === n
                  ? "border-primary/50 bg-primary/5 shadow-[0_0_14px_hsl(var(--primary)/0.16)]"
                  : "border-border bg-background/40 hover:border-primary/30",
              )}
            >
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                <span className="grid size-4 shrink-0 place-items-center rounded bg-secondary text-[9px] text-foreground/70">
                  {n}
                </span>
                <span className="truncate">{source.domain}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-[12.5px] font-medium leading-snug text-foreground/90">
                {source.title}
              </p>
              {source.snippet ? (
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-muted-foreground">
                  {source.snippet}
                </p>
              ) : null}
            </a>
          );
        })}
      </div>
    </div>
  );
}