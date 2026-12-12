import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Layers } from "lucide-react";
import ExportMenu from "@/components/export/ExportMenu";
import { excerpt } from "@/lib/export/parse";
import { listAllDeliverables } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/studio")({
  ssr: false,
  loader: () => listAllDeliverables(),
  head: () => ({ meta: [{ title: "Studio · BYOK" }] }),
  component: StudioPage,
});

const STATUS_STYLES = {
  done: "border-primary/40 bg-primary/10 text-primary",
  running: "border-border bg-secondary/50 text-muted-foreground",
  failed: "border-destructive/40 bg-destructive/10 text-destructive",
};

function StudioPage() {
  const assets = Route.useLoaderData();

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1040px] px-5 py-7">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary">Studio</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">
          Every asset, ready to leave
        </h1>
        <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">
          Each finished deliverable is an asset. Take it out as PDF, Word, PowerPoint, Excel or plain Markdown —
          the same document, four ways.
        </p>

        {assets.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-border bg-card/40 px-5 py-10 text-center">
            <Layers className="mx-auto size-5 text-muted-foreground" />
            <p className="mt-2 text-[13px] font-medium text-foreground">No assets yet</p>
            <p className="mx-auto mt-1 max-w-[44ch] text-[12.5px] leading-relaxed text-muted-foreground">
              Run a task on any agent and the finished document lands here, ready to export.
            </p>
            <Link
              to="/agents"
              className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-primary hover:underline"
            >
              Open agents
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {assets.map((asset) => (
              <article
                key={asset.id}
                className="flex flex-col rounded-xl border border-border bg-card/60 p-4 transition hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    {asset.agent_name || "Agent"}
                  </span>
                  <span
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] ${
                      STATUS_STYLES[asset.status] ?? STATUS_STYLES.running
                    }`}
                  >
                    {asset.status}
                  </span>
                </div>

                <h2 className="mt-2 font-display text-[15px] font-semibold leading-snug text-foreground">
                  {asset.title || asset.task}
                </h2>
                <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-relaxed text-muted-foreground">
                  {excerpt(asset.content ?? "", 180) || "No content was saved."}
                </p>

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                    {new Date(asset.created_date).toLocaleDateString("en-US")}
                    {asset.sources?.length ? ` · ${asset.sources.length} sources` : ""}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {asset.agent_id ? (
                      <Link
                        to="/agents/$agentId"
                        params={{ agentId: asset.agent_id }}
                        title="Open in its agent"
                        className="inline-flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                      >
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    ) : null}
                    <ExportMenu
                      title={asset.title || asset.task}
                      markdown={asset.content ?? ""}
                      sources={asset.sources ?? []}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}