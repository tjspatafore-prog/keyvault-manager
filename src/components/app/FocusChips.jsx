import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { FOCUS_MODES } from "@/lib/models";

const PRIMARY = ["web", "academic", "writing"];
const ADVANCED = ["deep", "swarm"];

export default function FocusChips({ focus, onChange }) {
  const [showAdvanced, setShowAdvanced] = useState(ADVANCED.includes(focus));

  const visible = FOCUS_MODES.filter(
    (mode) => PRIMARY.includes(mode.id) || (showAdvanced && ADVANCED.includes(mode.id)),
  );

  return (
    <div className="flex items-center gap-1">
      {visible.map((mode) => {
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
      <button
        type="button"
        onClick={() => setShowAdvanced((prev) => !prev)}
        className="flex items-center gap-1 rounded-lg border border-transparent px-1.5 py-1 font-mono text-[10.5px] text-muted-foreground transition hover:border-border hover:text-foreground"
      >
        {showAdvanced ? "Less" : "Advanced"}
        <ChevronDown className={cn("size-3 transition", showAdvanced && "rotate-180")} />
      </button>
    </div>
  );
}