import { Link, createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { MessageSquarePlus, Trash2 } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import AddDocument from "@/components/projects/AddDocument";
import DocumentList from "@/components/projects/DocumentList";
import MemoryList from "@/components/memory/MemoryList";
import ProjectFormDialog from "@/components/projects/ProjectFormDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { deleteProject, getProject } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/projects/$projectId")({
  ssr: false,
  loader: async ({ params }) => {
    const data = await getProject({ data: { id: params.projectId } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.project?.name ?? "Project"} · BYOK` }] }),
  component: ProjectPage,
});

function ProjectPage() {
  const { project, files, memories, threads } = Route.useLoaderData();
  const remove = useServerFn(deleteProject);
  const router = useRouter();
  const { user } = useAuth();
  const isOwner = project.created_by_id === user?.id || user?.role === "admin";

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[900px] px-5 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to="/projects" className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
              Projects
            </Link>
            <h1 className="mt-1 flex items-center gap-2 font-display text-[24px] font-semibold tracking-tight text-foreground">
              {project.name}
              {project.visibility === "team" ? (
                <span className="rounded border border-primary/40 px-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-primary">
                  Team
                </span>
              ) : null}
            </h1>
            {project.description ? (
              <p className="mt-1.5 max-w-[60ch] text-[13px] leading-relaxed text-muted-foreground">{project.description}</p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" className="gap-1.5 rounded-lg">
              <Link to="/" search={{ project: project.id }}>
                <MessageSquarePlus className="size-3.5" />
                New chat here
              </Link>
            </Button>
            {isOwner ? (
              <>
                <ProjectFormDialog project={project} label="Edit" variant="outline" />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Delete project"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={async () => {
                    await remove({ data: { id: project.id } });
                    router.navigate({ to: "/projects" });
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {project.instructions ? (
          <div className="mt-4 rounded-xl border border-border bg-card/40 p-3.5">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
              Standing instructions
            </p>
            <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-foreground/90">
              {project.instructions}
            </p>
          </div>
        ) : null}

        <section className="mt-3 rounded-xl border border-border bg-card/40 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Documents</p>
          {isOwner ? (
            <div className="mt-2.5">
              <AddDocument projectId={project.id} />
            </div>
          ) : null}
          <div className="mt-2">
            <DocumentList files={files} readOnly={!isOwner} />
          </div>
        </section>

        <section className="mt-3 rounded-xl border border-border bg-card/40 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Memory</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Facts carried into every answer in this project. Editable and deletable at any time.
          </p>
          <div className="mt-2.5">
            <MemoryList items={memories} projectId={project.id} readOnly={!isOwner} />
          </div>
        </section>

        <section className="mt-3 rounded-xl border border-border bg-card/40 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Chats</p>
          {threads.length ? (
            <ul className="mt-2 divide-y divide-border/60">
              {threads.map((thread) => (
                <li key={thread.id}>
                  <Link
                    to="/search/$threadId"
                    params={{ threadId: thread.id }}
                    className="flex items-center justify-between gap-3 py-2 transition hover:text-primary"
                  >
                    <span className="min-w-0 truncate text-[12.5px] text-foreground">{thread.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      {thread.updated_date
                        ? formatDistanceToNowStrict(new Date(thread.updated_date), { addSuffix: true })
                        : "new"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[12.5px] text-muted-foreground">No chats in this project yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}