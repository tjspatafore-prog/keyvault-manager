import { cn } from "@/lib/utils";
import { FOCUS_MODES } from "@/lib/models";

export default function FocusChips({ focus, onChange }) {
  return (
    <div className="flex items-center gap-1">
      {FOCUS_MODES.map((mode) => {
        const active = focus === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            title={mode.hint}
            onClick={() => onChange(mode.id)}
            className={cn(
              "rounded-lg border px-2 py-1 font-mono text-[11px] transition",
              active
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
            )}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
}