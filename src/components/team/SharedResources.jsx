import { Link } from "@tanstack/react-router";
import { Bot, FolderKanban, Sparkles } from "lucide-react";

const GROUPS = [
  { key: "agents", label: "Agents", icon: Bot, to: "/agents" },
  { key: "skills", label: "Skills", icon: Sparkles, to: "/skills" },
  { key: "projects", label: "Projects", icon: FolderKanban, to: "/projects" },
];

/** Everything teammates have chosen to share, in one place. */
export default function SharedResources({ agents = [], skills = [], projects = [] }) {
  const items = { agents, skills, projects };
  const total = agents.length + skills.length + projects.length;

  return (
    <section className="mt-3 rounded-xl border border-border bg-card/50 p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Shared with the team</p>
      <p className="mt-1 max-w-[58ch] text-[12.5px] leading-relaxed text-muted-foreground">
        {total
          ? "Anything shared here can be used by every member. Only the person who shared it can edit or remove it."
          : "Nothing is shared yet. Turn on “Share with team” in an agent, skill or project to put it here."}
      </p>

      <div className="mt-3 space-y-3">
        {GROUPS.map((group) => {
          const list = items[group.key];
          if (!list.length) return null;
          const Icon = group.icon;
          return (
            <div key={group.key}>
              <div className="flex items-center gap-1.5">
                <Icon className="size-3.5 text-muted-foreground" />
                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                  {group.label} · {list.length}
                </span>
              </div>
              <ul className="mt-1.5 divide-y divide-border/60">
                {list.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={group.to}
                      className="flex items-center justify-between gap-3 py-1.5 text-[12.5px] text-foreground transition hover:text-primary"
                    >
                      <span className="min-w-0 truncate">{item.name}</span>
                      <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                        {item.owner === "me" ? "shared by you" : "shared with you"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}