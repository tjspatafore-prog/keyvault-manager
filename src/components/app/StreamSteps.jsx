export default function StreamSteps({ steps }) {
  if (!steps?.length) {
    return (
      <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
        <span className="size-1.5 animate-pulse rounded-full bg-primary" />
        Thinking…
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {steps.map((step, index) => {
        const latest = index === steps.length - 1;
        return (
          <div
            key={`${step}-${index}`}
            className={
              latest
                ? "flex items-center gap-2 font-mono text-[11px] text-foreground/80"
                : "flex items-center gap-2 font-mono text-[11px] text-muted-foreground/70"
            }
          >
            <span
              className={
                latest
                  ? "size-1.5 animate-pulse rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.75)]"
                  : "size-1.5 rounded-full bg-primary/40"
              }
            />
            {step}
          </div>
        );
      })}
    </div>
  );
}