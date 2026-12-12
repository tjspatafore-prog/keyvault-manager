import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Bot, FolderKanban, Search, Sparkles, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { listAgents, listProjects, listSkills } from "@/lib/server-fns";
import { buildItems, parseCommand, resolvePicks } from "@/lib/omnibar";
import { cn } from "@/lib/utils";

const ICONS = { ask: Sparkles, agent: Bot, project: FolderKanban, skill: Zap, page: ArrowUpRight };

/** One command surface: destinations, @agent, #project, /skill, or a question. */
export default function Omnibar({ open, onOpenChange }) {
  const navigate = useNavigate();
  const [raw, setRaw] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);

  const { data: agents = [] } = useQuery({
    queryKey: ["omnibar-agents"],
    queryFn: () => listAgents(),
    enabled: open,
    staleTime: 60_000,
  });
  const { data: projects = [] } = useQuery({
    queryKey: ["omnibar-projects"],
    queryFn: () => listProjects(),
    enabled: open,
    staleTime: 60_000,
  });
  const { data: skills = [] } = useQuery({
    queryKey: ["omnibar-skills"],
    queryFn: () => listSkills(),
    enabled: open,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!open) return;
    setRaw("");
    setIndex(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const parsed = parseCommand(raw);
  const items = buildItems({ parsed, agents, projects, skills });

  const submit = () => {
    if (!parsed.query) return;
    const picks = resolvePicks(parsed, { agents, projects, skills });
    onOpenChange(false);
    navigate({
      to: "/",
      search: {
        q: parsed.query,
        t: String(Date.now()),
        ...(picks.agent ? { agent: picks.agent.id } : {}),
        ...(picks.project ? { project: picks.project.id } : {}),
        ...(picks.skill ? { skill: picks.skill.id } : {}),
      },
    });
  };

  const activate = (item) => {
    if (!item) return;
    if (item.kind === "ask") return submit();
    if (item.kind === "page") {
      onOpenChange(false);
      navigate({ to: item.to });
      return;
    }
    const prefix = item.kind === "agent" ? "@" : item.kind === "project" ? "#" : "/";
    const kept = raw
      .trim()
      .split(/\s+/)
      .filter((token) => token && token[0] !== prefix);
    setRaw(`${[...kept, item.token].join(" ")} `);
    setIndex(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setIndex((prev) => (prev + 1) % Math.max(items.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setIndex((prev) => (prev - 1 + items.length) % Math.max(items.length, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      activate(items[index]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[16%] max-w-[620px] translate-y-0 gap-0 overflow-hidden border-border bg-popover p-0">
        <DialogTitle className="sr-only">Command surface</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={raw}
            onChange={(event) => {
              setRaw(event.target.value);
              setIndex(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Ask anything, or type @agent  #project  /skill"
            className="w-full bg-transparent text-[14px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
            esc
          </kbd>
        </div>

        <div className="scrollbar-slim max-h-[330px] overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-[12.5px] text-muted-foreground">
              Nothing matches yet. Try @ for an agent, # for a project, / for a skill.
            </p>
          ) : (
            items.map((item, position) => {
              const Icon = ICONS[item.kind] ?? Sparkles;
              return (
                <button
                  key={`${item.kind}-${item.label}-${position}`}
                  type="button"
                  onMouseEnter={() => setIndex(position)}
                  onClick={() => activate(item)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition",
                    position === index ? "bg-accent" : "hover:bg-accent/60",
                  )}
                >
                  <Icon className="size-3.5 shrink-0 text-primary/80" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-foreground">{item.label}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{item.hint}</span>
                  </span>
                  {item.token ? (
                    <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground">{item.token}</span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
          <span>↑↓ move · ↵ open</span>
          <span>⌘K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}