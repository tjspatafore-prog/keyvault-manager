export default function ArenaHistory({ votes = [] }) {
  if (!votes.length) {
    return (
      <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
        No votes yet. Run two models on the same prompt and pick the better answer.
      </p>
    );
  }

  return (
    <div className="mt-2 space-y-2">
      {votes.map((vote) => (
        <div key={vote.id} className="rounded-xl border border-border bg-card/60 px-4 py-3">
          <p className="line-clamp-2 text-[13px] leading-relaxed text-foreground">{vote.prompt}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            <span className={vote.winner === "a" ? "text-primary" : ""}>{vote.model_a_name}</span>
            <span>vs</span>
            <span className={vote.winner === "b" ? "text-primary" : ""}>{vote.model_b_name}</span>
            <span className="rounded border border-border px-1.5 py-0.5">
              {vote.winner === "tie" ? "Tie" : `Winner ${String(vote.winner || "?").toUpperCase()}`}
            </span>
            <span>{new Date(vote.created_date).toLocaleDateString("en-US")}</span>
          </div>
        </div>
      ))}
    </div>
  );
}