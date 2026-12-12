export default function FollowUps({ items, onPick }) {
  if (!items?.length) return null;

  return (
    <div className="mt-4">
      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Keep going</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((question) => (
          <button
            key={question}
            type="button"
            onClick={() => onPick?.(question)}
            className="rounded-full border border-border bg-background/50 px-3 py-1.5 text-left text-[12px] text-foreground/80 transition hover:border-primary/40 hover:text-foreground"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}