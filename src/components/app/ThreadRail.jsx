import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Bot,
  Brain,
  ChevronDown,
  Compass,
  FolderKanban,
  Heart,
  Layers,
  LayoutGrid,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/AuthContext";
import { useKeys } from "@/hooks/useKeys";
import KeyStatusPill from "./KeyStatusPill";

const MENU_GROUPS = [
  {
    label: "Workspace",
    items: [
      { to: "/agents", label: "Agents", icon: Bot },
      { to: "/projects", label: "Projects", icon: FolderKanban },
      { to: "/memory", label: "Memory", icon: Brain },
      { to: "/skills", label: "Skills", icon: Sparkles },
      { to: "/studio", label: "Studio", icon: Layers },
    ],
  },
  {
    label: "Tools",
    items: [
      { to: "/arena", label: "Arena", icon: Swords },
      { to: "/find", label: "Find", icon: Search },
      { to: "/import", label: "Import", icon: Upload },
      { to: "/usage", label: "Usage", icon: BarChart3 },
    ],
  },
  {
    label: "Settings & More",
    items: [
      { to: "/team", label: "Team", icon: Users },
      { to: "/roadmap", label: "Roadmap", icon: Compass },
      { to: "/donate", label: "Support", icon: Heart },
      { to: "/settings", label: "API keys & settings", icon: Settings2 },
    ],
  },
];

const ALL_MENU_ITEMS = MENU_GROUPS.flatMap((group) => group.items);

export default function ThreadRail({ threads = [], loading, onDelete, onNavigate, onOpenCommand }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { keys } = useKeys();

  const activeMenuItem = ALL_MENU_ITEMS.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );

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
            <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Chat & Agents
            </span>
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
          {loading && threads.length === 0 ? (
            <div className="space-y-1 px-1">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-11 animate-pulse rounded-lg bg-card/60" />
              ))}
            </div>
          ) : threads.length === 0 ? (
            <p className="px-2 py-6 text-[12px] leading-relaxed text-muted-foreground">
              No chats yet. Your conversations will show up here.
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

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-card/60 px-2.5 py-2 text-[12.5px] text-foreground/90 transition hover:border-primary/35 hover:bg-accent"
            >
              <span className="flex min-w-0 items-center gap-2">
                <LayoutGrid className="size-4 shrink-0 text-primary" />
                <span className="truncate font-medium">
                  {activeMenuItem ? activeMenuItem.label : "Menu"}
                </span>
              </span>
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="start"
            className="max-h-[70vh] w-[236px] overflow-y-auto p-1"
          >
            {MENU_GROUPS.map((group, groupIndex) => (
              <div key={group.label}>
                {groupIndex > 0 ? <DropdownMenuSeparator /> : null}
                <DropdownMenuLabel className="px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  {group.label}
                </DropdownMenuLabel>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
                  return (
                    <DropdownMenuItem key={item.to} asChild>
                      <Link
                        to={item.to}
                        onClick={onNavigate}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-[12.5px]",
                          active ? "bg-accent font-medium text-foreground" : "text-muted-foreground",
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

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
