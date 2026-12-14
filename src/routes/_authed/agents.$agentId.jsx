import { useState } from "react";
import { Link, createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Play, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import Markdown from "@/components/app/Markdown";
import ExportMenu from "@/components/export/ExportMenu";
import { useAgentRun } from "@/hooks/useAgentRun";
import { useModels } from "@/hooks/useModels";
import { getAgent, listDeliverables, listSkills, stopDeliverable } from "@/lib/server-fns";
import { FOCUS_MODES, MODE_LABEL, resolveModel } from "@/lib/models";

export const Route = createFileRoute("/_authed/agents/$agentId")({
  ssr: false,
  loader: async ({ params }) => {
    const agent = await getAgent({ data: { id: params.agentId } });
    if (!agent) throw notFound();
    const [deliverables, allSkills] = await Promise.all([
      listDeliverables({ data: { agent_id: params.agentId } }),
      listSkills(),
    ]);
    const attached = Array.isArray(agent.skill_ids) ? agent.skill_ids : [];
    return { agent, deliverables, skills: allSkills.filter((skill) => attached.includes(skill.id)) };
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.agent?.name ?? "Agent" }] }),
  component: AgentPage,
});

function AgentPage() {
  const { agent, deliverables, skills } = Route.useLoaderData();
  const router = useRouter();
  const { models } = useModels();
  const { steps, stream, running, error, run } = useAgentRun();
  const [task, setTask] = useState("");
  const [openId, setOpenId] = useState(deliverables[0]?.id ?? null);

  const model = resolveModel(models, agent.model_id ?? "");
  const focusId = agent.focus_mode === "writing" ? "chat" : (agent.focus_mode ?? "chat");
  const focus = FOCUS_MODES.find((mode) => mode.id === focusId);

  const start = async () => {
    if (task.trim().length < 4 || running) return;
    const ok = await run({ agentId: agent.id, task: task.trim() });
    if (ok) {
      setTask("");
      await router.invalidate();
    }
  };

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[860px] px-5 py-7">
        <Link
          to="/agents"
          className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          All agents
        </Link>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 font-display text-[22px] font-semibold tracking-tight text-foreground">
              {agent.name}
              {agent.super_agent ? <Zap className="size-4 text-primary" /> : null}
            </h1>
            <p className="mt-1 max-w-[60ch] text-[13px] leading-relaxed text-muted-foreground">
              {agent.description || agent.instructions}
            </p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {model.name} · {focus?.label ?? MODE_LABEL[focusId] ?? "Chat"}
            </p>
            {skills.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill.id}
                    className="rounded-lg border border-border bg-secondary/40 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-foreground/80"
                  >
                    {skill.name}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <Button asChild size="sm" variant="secondary" className="gap-1.5">
            <Link to="/" search={{ agent: agent.id }}>
              Chat with this agent
            </Link>
          </Button>
        </div>

        <div className="mt-5 rounded-xl border border-border bg-card/60 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Give it a task</p>
          <Textarea
            value={task}
            onChange={(event) => setTask(event.target.value)}
            rows={3}
            placeholder="Write a one-page brief on the state of solid-state batteries for a non-technical investor."
            className="mt-2 resize-none"
          />
          <div className="mt-3 flex items-center gap-2">
            <Button size="sm" onClick={start} disabled={running || task.trim().length < 4} className="gap-1.5">
              {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
              {running ? "Working" : "Run task"}
            </Button>
            <span className="font-mono text-[10px] text-muted-foreground">
              Plans, researches, then writes the deliverable
            </span>
          </div>

          {steps.length > 0 || stream ? (
            <div className="mt-4 space-y-3 border-t border-border pt-3">
              <ul className="space-y-1">
                {steps.map((step, index) => (
                  <li
                    key={`${step}-${index}`}
                    className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground"
                  >
                    <Sparkles className="size-3 text-primary/70" />
                    {step}
                  </li>
                ))}
              </ul>
              {stream ? (
                <div className="rounded-lg border border-border bg-background/60 p-4">
                  <Markdown content={stream} />
                </div>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <div className="mt-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Deliverables</p>
          {deliverables.length === 0 ? (
            <p className="mt-2 text-[12.5px] text-muted-foreground">
              Nothing yet. Run a task and the finished document lands here.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {deliverables.map((item) => {
                const open = openId === item.id;
                return (
                  <div key={item.id} className="rounded-xl border border-border bg-card/60">
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : item.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium text-foreground">
                          {item.title || item.task}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                          {item.status} · {new Date(item.created_date).toLocaleDateString("en-US")}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-primary">
                        {open ? "Hide" : "Open"}
                      </span>
                    </button>
                    {open ? (
                      <div className="border-t border-border px-4 py-4">
                        {item.status === "running" ? (
                          <div className="mb-3 rounded-lg border border-border bg-background/60 px-3 py-2">
                            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                              This run stopped when its tab closed. The steps it finished are saved below.
                            </p>
                            <Button
                              size="sm"
                              variant="outline"
                              className="mt-2 h-7 rounded-lg text-[11.5px]"
                              onClick={async () => {
                                await stopDeliverable({ data: { id: item.id } });
                                await router.invalidate();
                              }}
                            >
                              Mark as stopped
                            </Button>
                          </div>
                        ) : null}
                        {item.steps?.length ? (
                          <ul className="mb-3 space-y-1">
                            {item.steps.map((step, index) => (
                              <li
                                key={`${step.label}-${index}`}
                                className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground"
                              >
                                <Sparkles className="size-3 text-primary/70" />
                                {step.label}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                            Deliverable
                          </p>
                          <ExportMenu
                            title={item.title || item.task}
                            markdown={item.content || ""}
                            sources={item.sources ?? []}
                          />
                        </div>
                        <Markdown content={item.content || "No content was saved."} />
                        {item.sources?.length ? (
                          <div className="mt-4 border-t border-border pt-3">
                            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                              Sources
                            </p>
                            <ul className="mt-1.5 space-y-1">
                              {item.sources.map((source, index) => (
                                <li key={source.url} className="truncate text-[12px]">
                                  <span className="mr-1.5 font-mono text-[10px] text-primary">[{index + 1}]</span>
                                  <a
                                    href={source.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground"
                                  >
                                    {source.title || source.domain}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}