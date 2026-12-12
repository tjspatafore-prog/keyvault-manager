import { createFileRoute } from "@tanstack/react-router";
import MemoryList from "@/components/memory/MemoryList";
import { listMemory, listProjects } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/memory")({
  ssr: false,
  loader: async () => {
    const [memories, projects] = await Promise.all([listMemory(), listProjects()]);
    return { memories, projects };
  },
  head: () => ({ meta: [{ title: "Memory · BYOK" }] }),
  component: MemoryPage,
});

function MemoryPage() {
  const { memories, projects } = Route.useLoaderData();
  const workspace = memories.filter((item) => !item.project_id);
  const scoped = memories.filter((item) => item.project_id);

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[820px] px-5 py-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Persistent context</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">Memory</h1>
        <p className="mt-1.5 max-w-[60ch] text-[13px] leading-relaxed text-muted-foreground">
          Facts you add here are sent with every prompt, so you stop repeating yourself. Everything stays visible —
          correct or delete anything, any time.
        </p>

        <section className="mt-5 rounded-xl border border-border bg-card/40 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Workspace memory</p>
          <div className="mt-2.5">
            <MemoryList items={workspace} projects={projects} />
          </div>
        </section>

        {scoped.length ? (
          <section className="mt-3 rounded-xl border border-border bg-card/40 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Project memory</p>
            <ul className="mt-2 divide-y divide-border/60">
              {scoped.map((item) => (
                <li key={item.id} className="flex items-start gap-2 py-2">
                  <span className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-foreground/90">{item.text}</span>
                  <span className="shrink-0 rounded border border-border px-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                    {projects.find((project) => project.id === item.project_id)?.name ?? "project"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11.5px] text-muted-foreground">
              Manage these from the project they belong to.
            </p>
          </section>
        ) : null}
      </div>
    </div>
  );
}