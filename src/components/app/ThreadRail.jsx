import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Bot,
  Brain,
  Compass,
  FolderKanban,
  Heart,
  Layers,
  LogOut,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/AuthContext";
import { useKeys } from "@/hooks/useKeys";
import KeyStatusPill from "./KeyStatusPill";

export default function ThreadRail({ threads = [], loading, onDelete, onNavigate, onOpenCommand }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { keys } = useKeys();

  const handleDelete = async (thread) => {
    await onDelete?.(thread.id);
    if (pathname === `/search/${thread.id}`) navigate({ to: "/" });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="px-3 pb-3 pt-4">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 px-1.5">
          <span className="grid size-8 place-items-center rounded-lg bg-primary font-mono text-[11px] font-bold text-primary-foreground">
            BY
          </span>
          <span className="leading-tight">
            <span className="block font-display text-[13px] font-semibold tracking-tight">BYOK</span>
            <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Chat & Agents</span>
          </span>
        </Link>
        <Button asChild size="sm" className="mt-4 w-full justify-start gap-2 rounded-lg font-medium">
          <Link to="/" onClick={onNavigate}>
            <Plus className="size-4" />
            New chat
          </Link>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenCommand}
          className="mt-2 w-full justify-between rounded-lg border-border bg-card/40 px-2.5 font-normal text-muted-foreground"
        >
          <span className="flex items-center gap-2">
            <Search className="size-3.5" />
            Jump to…
          </span>
          <span className="font-mono text-[10px]">⌘K</span>
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-2">
        <p className="px-2 pb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Chats
        </p>
        <div className="scrollbar-slim min-h-0 flex-1 overflow-y-auto pb-2">
          {loading ? (
            <div className="space-y-1 px-1">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 animate-pulse rounded-lg bg-card/60" />
              ))}
            </div>
          ) : threads.length === 0 ? (
            <p className="px-2 py-6 text-[12px] leading-relaxed text-muted-foreground">
              No searches yet. Your questions will show up here.
            </p>
          ) : (
            threads.map((thread) => {
              const active = pathname === `/search/${thread.id}`;
              return (
                <div
                  key={thread.id}
                  className={cn(
                    "group flex items-center gap-1 rounded-lg pr-1 transition",
                    active ? "bg-accent" : "hover:bg-accent/60",
                  )}
                >
                  <Link
                    to="/search/$threadId"
                    params={{ threadId: thread.id }}
                    onClick={onNavigate}
                    className="min-w-0 flex-1 px-2.5 py-2"
                  >
                    <span className="block truncate text-[12.5px] text-foreground/90">{thread.title}</span>
                    <span className="mt-0.5 block truncate font-mono text-[10px] text-muted-foreground">
                      {thread.updated_date
                        ? formatDistanceToNowStrict(new Date(thread.updated_date), { addSuffix: true })
                        : "just now"}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(thread)}
                    aria-label={`Delete ${thread.title}`}
                    className="rounded p-1.5 text-muted-foreground opacity-0 transition hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="space-y-2 border-t border-border p-2.5">
        <KeyStatusPill keys={keys} className="w-full" />
        <Link
          to="/projects"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <FolderKanban className="size-4" />
          Projects
        </Link>
        <Link
          to="/memory"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Brain className="size-4" />
          Memory
        </Link>
        <Link
          to="/agents"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Bot className="size-4" />
          Agents
        </Link>
        <Link
          to="/skills"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Sparkles className="size-4" />
          Skills
        </Link>
        <Link
          to="/arena"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Swords className="size-4" />
          Arena
        </Link>
        <Link
          to="/studio"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Layers className="size-4" />
          Studio
        </Link>
        <Link
          to="/find"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Search className="size-4" />
          Find
        </Link>
        <Link
          to="/team"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Users className="size-4" />
          Team
        </Link>
        <Link
          to="/import"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Upload className="size-4" />
          Import
        </Link>
        <Link
          to="/usage"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <BarChart3 className="size-4" />
          Usage
        </Link>
        <Link
          to="/roadmap"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Compass className="size-4" />
          Roadmap
        </Link>
        <Link
          to="/donate"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Heart className="size-4" />
          Support
        </Link>
        <Link
          to="/settings"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Settings2 className="size-4" />
          API keys & settings
        </Link>
        <div className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5">
          <span className="min-w-0 truncate text-[11px] text-muted-foreground">{user?.email}</span>
          <button
            type="button"
            onClick={() => logout()}
            aria-label="Sign out"
            className="rounded p-1 text-muted-foreground transition hover:text-foreground"
          >
            <LogOut className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}