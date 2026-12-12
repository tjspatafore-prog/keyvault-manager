import { createFileRoute } from "@tanstack/react-router";
import ProjectCard from "@/components/projects/ProjectCard";
import ProjectFormDialog from "@/components/projects/ProjectFormDialog";
import { listProjects } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/projects/")({
  ssr: false,
  loader: () => listProjects(),
  head: () => ({ meta: [{ title: "Projects · BYOK" }] }),
  component: ProjectsPage,
});

function ProjectsPage() {
  const projects = Route.useLoaderData();

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[900px] px-5 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Working context</p>
            <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">Projects</h1>
            <p className="mt-1.5 max-w-[58ch] text-[13px] leading-relaxed text-muted-foreground">
              A project groups chats, documents and standing instructions. Its documents are read on every question
              asked inside it, and the answer cites the passage it used.
            </p>
          </div>
          <ProjectFormDialog />
        </div>

        {projects.length ? (
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-border bg-card/40 p-6 text-center">
            <p className="text-[13px] text-muted-foreground">
              No projects yet. Create one for the work you keep coming back to.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}