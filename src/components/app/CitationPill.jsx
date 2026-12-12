export default function CitationPill({ n, onCite, active }) {
  return (
    <button
      type="button"
      onClick={() => onCite?.(n)}
      aria-label={`Source ${n}`}
      className={
        active
          ? "mx-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border border-primary bg-primary/25 px-1 align-[2px] font-mono text-[10px] font-medium text-primary"
          : "mx-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border border-primary/30 bg-primary/10 px-1 align-[2px] font-mono text-[10px] font-medium text-primary transition hover:bg-primary/20"
      }
    >
      {n}
    </button>
  );
}