import { Check, ChevronDown, Sparkles } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { AUTO_MODEL, formatPrice, modelsByProvider, PROVIDERS, resolveModel } from "@/lib/models";
import { routeModel } from "@/lib/router";

const syncLabel = (iso) => {
  if (!iso) return "built-in list";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "built-in list";
  return `updated ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
};

export default function ModelPicker({ modelId, onChange, models, syncedAt, keys = {}, focus = "chat" }) {
  const auto = modelId === AUTO_MODEL;
  const routed = auto ? routeModel(models, keys, focus) : null;
  const model = routed?.model ?? resolveModel(models, modelId);
  const provider = PROVIDERS[model.provider];
  const price = formatPrice(model);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-2 py-1 font-mono text-[11px] text-foreground/90 transition hover:border-primary/30 hover:bg-secondary"
        >
          {auto ? (
            <Sparkles className="size-3 text-primary" />
          ) : (
            <span className={cn("size-1.5 rounded-full", provider.dot)} />
          )}
          {auto ? `Auto → ${model.name}` : model.name}
          {price ? (
            <span className="hidden text-[10px] text-muted-foreground sm:inline">{price}</span>
          ) : null}
          <ChevronDown className="size-3 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="max-h-[440px] w-[23rem] max-w-[calc(100vw-2rem)] overflow-y-auto">
        <DropdownMenuItem onSelect={() => onChange(AUTO_MODEL)} className="flex items-start gap-2 px-2 py-1.5">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px]">Auto</span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              Cheapest model with a saved key that can hold the task
            </span>
          </span>
          {auto ? <Check className="mt-0.5 size-3.5 shrink-0 text-primary" /> : null}
        </DropdownMenuItem>
        {modelsByProvider(models).map((group) => (
          <div key={group.provider} className="border-t border-border/60 py-1">
            <DropdownMenuLabel className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {group.label}
            </DropdownMenuLabel>
            {group.models.map((m) => {
              const rowPrice = formatPrice(m);
              return (
                <DropdownMenuItem
                  key={m.id}
                  onSelect={() => onChange(m.id)}
                  className="flex items-start gap-2 px-2 py-1.5"
                >
                  <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", PROVIDERS[m.provider].dot)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[13px]">{m.name}</span>
                        {m.tag ? (
                          <span className="shrink-0 rounded border border-border px-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                            {m.tag}
                          </span>
                        ) : null}
                      </span>
                      {rowPrice ? (
                        <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground">{rowPrice}</span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{m.note}</span>
                  </span>
                  {!auto && m.id === model.id ? <Check className="mt-0.5 size-3.5 shrink-0 text-primary" /> : null}
                </DropdownMenuItem>
              );
            })}
          </div>
        ))}
        <div className="border-t border-border px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
          USD per 1M tokens · {syncLabel(syncedAt)}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}