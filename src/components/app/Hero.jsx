const SUGGESTIONS = [
  "Explain Postgres vs SQLite for a new SaaS app",
  "Draft a concise product launch announcement",
  "Write a clean React hook for debounced search",
  "Compare microservices vs modular monolith architecture",
];

export default function Hero({ onPick }) {
  return (
    <div className="ambient-glow mx-auto flex w-full max-w-[840px] flex-col items-center px-5 pt-16 text-center sm:pt-24">
      <span className="mb-7 rounded-full border border-primary/30 bg-primary/5 px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.22em] text-primary">
        Bring your own key
      </span>

      <h1 className="bg-gradient-to-br from-foreground via-foreground to-primary/80 bg-clip-text font-display text-[2.9rem] font-bold leading-[0.94] tracking-[-0.035em] text-transparent sm:text-[4.25rem]">
        Chat, build & research.
      </h1>

      <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-muted-foreground">
        Message top AI models and custom agents with your own API keys. Turn on Web or Deep Research whenever you want live citations.
      </p>

      <div className="mt-9 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onPick(suggestion)}
            className="rounded-full border border-border bg-card/50 px-3.5 py-1.5 text-[12.5px] text-foreground/80 backdrop-blur transition hover:border-primary/45 hover:bg-card hover:text-foreground"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}