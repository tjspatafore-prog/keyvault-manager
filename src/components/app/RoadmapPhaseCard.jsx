import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUSES } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

function List({ label, items, tone = "muted" }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <ul className="mt-1.5 space-y-1">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-[12.5px] leading-relaxed">
            <span className={cn("mt-1.5 size-1 shrink-0 rounded-full", tone === "warn" ? "bg-primary/60" : "bg-muted-foreground/50")} />
            <span className={tone === "warn" ? "text-muted-foreground" : "text-foreground/80"}>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function RoadmapPhaseCard({ stage, status, onStatusChange, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const shipped = status === "shipped";

  return (
    <div
      className={cn(
        "rounded-xl border bg-card/60 transition",
        shipped ? "border-primary/30" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <span className="mt-0.5 shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
            {stage.window}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="truncate font-display text-[14.5px] font-semibold text-foreground">{stage.name}</span>
              <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition", open && "rotate-180")} />
            </span>
            <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
              {stage.tagline} · {stage.effort}
            </span>
          </span>
        </button>

        <div className="w-[124px] shrink-0">
          <Select value={status} onValueChange={onStatusChange}>
            <SelectTrigger className="h-8 text-[11.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {open ? (
        <div className="space-y-4 border-t border-border px-4 py-4">
          <List label="In scope" items={stage.scope} />
          <List label="Done when" items={stage.acceptance} />
          <List label="Risks to watch" items={stage.risks} tone="warn" />
          <p className="rounded-lg border border-border bg-background/50 px-3 py-2 text-[12px] leading-relaxed text-muted-foreground">
            <span className="mr-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-primary">Storage</span>
            {stage.storage}
          </p>
        </div>
      ) : null}
    </div>
  );
}