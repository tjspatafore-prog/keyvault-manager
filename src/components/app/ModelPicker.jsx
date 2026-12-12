import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { getModel, modelsByProvider, PROVIDERS } from "@/lib/models";

export default function ModelPicker({ modelId, onChange }) {
  const model = getModel(modelId);
  const provider = PROVIDERS[model.provider];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-2 py-1 font-mono text-[11px] text-foreground/90 transition hover:border-primary/30 hover:bg-secondary"
        >
          <span className={cn("size-1.5 rounded-full", provider.dot)} />
          {model.name}
          <ChevronDown className="size-3 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="max-h-[420px] w-72 overflow-y-auto">
        {modelsByProvider().map((group) => (
          <div key={group.provider} className="py-1">
            <DropdownMenuLabel className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {group.label}
            </DropdownMenuLabel>
            {group.models.map((m) => (
              <DropdownMenuItem
                key={m.id}
                onSelect={() => onChange(m.id)}
                className="flex items-start gap-2 px-2 py-1.5"
              >
                <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", PROVIDERS[m.provider].dot)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[13px]">{m.name}</span>
                    {m.tag ? (
                      <span className="rounded border border-border px-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                        {m.tag}
                      </span>
                    ) : null}
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">{m.note}</span>
                </span>
                {m.id === model.id ? <Check className="mt-0.5 size-3.5 shrink-0 text-primary" /> : null}
              </DropdownMenuItem>
            ))}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}