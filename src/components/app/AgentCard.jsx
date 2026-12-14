import { Link } from "@tanstack/react-router";
import { Bot, MessageSquare, Pencil, Play, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FOCUS_MODES, MODE_LABEL, resolveModel } from "@/lib/models";

export default function AgentCard({ agent, models, onEdit, onDelete, canEdit = true }) {
  const model = resolveModel(models, agent.model_id ?? "");
  const focusId = agent.focus_mode === "writing" ? "chat" : (agent.focus_mode ?? "chat");
  const focus = FOCUS_MODES.find((mode) => mode.id === focusId);

  return (
    <div className="flex flex-col rounded-xl border border-border bg-card/60 p-4 transition hover:border-primary/30">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate font-display text-[14px] font-semibold text-foreground">
            {agent.name}
            {agent.super_agent ? <Zap className="size-3.5 shrink-0 text-primary" /> : null}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {agent.visibility === "team" ? (
              <span className="rounded border border-primary/40 px-1 text-primary">Team</span>
            ) : null}
            {model.name} · {focus?.label ?? MODE_LABEL[focusId] ?? "Chat"}
          </p>
        </div>
        <Bot className="size-4 shrink-0 text-muted-foreground" />
      </div>

      <p className="mt-2 line-clamp-3 flex-1 text-[12.5px] leading-relaxed text-muted-foreground">
        {agent.description || agent.instructions}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Button asChild size="sm" variant="secondary" className="gap-1.5">
          <Link to="/" search={{ agent: agent.id }}>
            <MessageSquare className="size-3.5" />
            Chat
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="gap-1.5">
          <Link to="/agents/$agentId" params={{ agentId: agent.id }}>
            <Play className="size-3.5" />
            Run task
          </Link>
        </Button>
        {canEdit ? (
          <>
            <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Edit ${agent.name}`}>
              <Pencil className="size-3.5" />
            </Button>
            <Button size="sm" variant="ghost" onClick={onDelete} aria-label={`Delete ${agent.name}`}>
              <Trash2 className="size-3.5" />
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}