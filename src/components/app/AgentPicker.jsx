import { Link } from "@tanstack/react-router";
import { Bot, Check, ChevronDown, Plus, Sparkles } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export default function AgentPicker({ agents = [], agentId = null, onChange }) {
  const activeAgent = agents.find((item) => item.id === agentId) ?? null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] transition",
            activeAgent
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border bg-secondary/40 text-foreground/90 hover:border-primary/30 hover:bg-secondary",
          )}
        >
          <Bot className="size-3" />
          <span className="max-w-[9rem] truncate">{activeAgent ? activeAgent.name : "General"}</span>
          <ChevronDown className="size-3 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="max-h-[380px] w-[19rem] overflow-y-auto">
        <DropdownMenuLabel className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Assistant / Agent
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onChange(null)} className="flex items-start gap-2 px-2 py-1.5">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px]">General chat</span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              Direct conversation with no custom persona
            </span>
          </span>
          {!activeAgent ? <Check className="mt-0.5 size-3.5 shrink-0 text-primary" /> : null}
        </DropdownMenuItem>
        {agents.length ? (
          <div className="border-t border-border/60 py-1">
            <DropdownMenuLabel className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Your Agents
            </DropdownMenuLabel>
            {agents.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onSelect={() => onChange(item.id)}
                className="flex items-start gap-2 px-2 py-1.5"
              >
                <Bot className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px]">{item.name}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    {item.description || item.instructions}
                  </span>
                </span>
                {activeAgent?.id === item.id ? <Check className="mt-0.5 size-3.5 shrink-0 text-primary" /> : null}
              </DropdownMenuItem>
            ))}
          </div>
        ) : null}
        <div className="border-t border-border/60 pt-1">
          <DropdownMenuItem asChild className="px-2 py-1.5">
            <Link to="/agents" className="flex items-center gap-2 text-[12px] text-primary">
              <Plus className="size-3.5" />
              Create or manage agents
            </Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
