import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";

export default function ProjectCard({ project }) {
  const shared = project.visibility === "team";
  return (
    <Link
      to="/projects/$projectId"
      params={{ projectId: project.id }}
      className="group flex flex-col rounded-xl border border-border bg-card/40 p-4 transition hover:border-primary/30 hover:bg-card/70"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-center gap-1.5 font-display text-[15px] font-semibold leading-tight text-foreground">
          {project.name}
          {shared ? (
            <span className="rounded border border-primary/40 px-1 font-mono text-[9px] uppercase tracking-[0.1em] text-primary">
              Team
            </span>
          ) : null}
        </span>
        <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition group-hover:text-primary" />
      </div>
      <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-muted-foreground">
        {project.description || "No description yet."}
      </p>
      <span className="mt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
        {project.instructions ? "has instructions · " : ""}
        {project.updated_date
          ? `updated ${formatDistanceToNowStrict(new Date(project.updated_date), { addSuffix: true })}`
          : "new"}
      </span>
    </Link>
  );
}