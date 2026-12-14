import { useState } from "react";
import { ChevronDown, Compass, Globe, GraduationCap, MessageSquare, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { FOCUS_MODES } from "@/lib/models";

const PRIMARY = ["chat", "web", "deep", "swarm"];
const ADVANCED = ["academic"];

const ICONS = {
  chat: MessageSquare,
  web: Globe,
  deep: Compass,
  swarm: Sparkles,
  academic: GraduationCap,
};

export default function FocusChips({ focus, onChange }) {
  const activeFocus = focus === "writing" ? "chat" : focus;
  const [showAdvanced, setShowAdvanced] = useState(ADVANCED.includes(activeFocus));

  const visible = FOCUS_MODES.filter(
    (mode) => PRIMARY.includes(mode.id) || (showAdvanced && ADVANCED.includes(mode.id)),
  );

  return (
    <div className="flex flex-wrap items-center gap-1">
      {visible.map((mode) => {
        const active = activeFocus === mode.id;
        const Icon = ICONS[mode.id];
        return (
          <button
            key={mode.id}
            type="button"
            title={mode.hint}
            onClick={() => onChange(mode.id)}
            className={cn(
              "flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] transition",
              active
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
            )}
          >
            {Icon ? <Icon className="size-3" /> : null}
            {mode.label}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => setShowAdvanced((prev) => !prev)}
        className="flex items-center gap-1 rounded-lg border border-transparent px-1.5 py-1 font-mono text-[10.5px] text-muted-foreground transition hover:border-border hover:text-foreground"
      >
        {showAdvanced ? "Less" : "More"}
        <ChevronDown className={cn("size-3 transition", showAdvanced && "rotate-180")} />
      </button>
    </div>
  );
}