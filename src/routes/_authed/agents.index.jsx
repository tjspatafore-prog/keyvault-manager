import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Bot, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import AgentCard from "@/components/app/AgentCard";
import AgentForm from "@/components/app/AgentForm";
import { useModels } from "@/hooks/useModels";
import { useAuth } from "@/lib/AuthContext";
import { deleteAgent, listAgents, listSkills } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/agents/")({
  ssr: false,
  loader: async () => {
    const [agents, skills] = await Promise.all([listAgents(), listSkills()]);
    return { agents, skills };
  },
  head: () => ({ meta: [{ title: "Agents · BYOK" }] }),
  component: AgentsPage,
});

function AgentsPage() {
  const { agents, skills } = Route.useLoaderData();
  const router = useRouter();
  const { models } = useModels();
  const { user } = useAuth();
  const [editing, setEditing] = useState(null);

  const saved = async () => {
    setEditing(null);
    await router.invalidate();
  };

  const remove = async (agent) => {
    await deleteAgent({ data: { id: agent.id } });
    await router.invalidate();
  };

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[900px] px-5 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-[22px] font-semibold tracking-tight text-foreground">Agents</h1>
            <p className="mt-1 max-w-[52ch] text-[13px] leading-relaxed text-muted-foreground">
              Give an agent its own instructions, model and research mode, then chat with it or hand it a whole task.
            </p>
          </div>
          <Button size="sm" className="gap-1.5" onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            New agent
          </Button>
        </div>

        <div className="mt-5">
          {editing ? (
            <AgentForm
              agent={editing === "new" ? null : editing}
              models={models}
              skills={skills}
              onSaved={saved}
              onCancel={() => setEditing(null)}
            />
          ) : null}

          {agents.length === 0 && !editing ? (
            <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center">
              <Bot className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-3 font-display text-[14px] font-semibold text-foreground">No agents yet</p>
              <p className="mx-auto mt-1 max-w-[42ch] text-[12.5px] leading-relaxed text-muted-foreground">
                Build one for the work you repeat — a writing coach, a code reviewer, or a researcher that hands back a
                finished brief.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {agents.map((agent) => (
                <AgentCard
                  key={agent.id}
                  agent={agent}
                  models={models}
                  onEdit={() => setEditing(agent)}
                  onDelete={() => remove(agent)}
                  canEdit={agent.created_by_id === user?.id || user?.role === "admin"}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}