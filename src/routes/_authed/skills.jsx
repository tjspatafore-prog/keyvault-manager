import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import SkillForm from "@/components/skills/SkillForm";
import { useAuth } from "@/lib/AuthContext";
import { deleteSkill, listSkills } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/skills")({
  ssr: false,
  loader: () => listSkills(),
  head: () => ({ meta: [{ title: "Skills · BYOK" }] }),
  component: SkillsPage,
});

function SkillsPage() {
  const skills = Route.useLoaderData();
  const router = useRouter();
  const { user } = useAuth();
  const [editing, setEditing] = useState(null);

  const saved = async () => {
    setEditing(null);
    await router.invalidate();
  };

  const remove = async (skill) => {
    await deleteSkill({ data: { id: skill.id } });
    await router.invalidate();
  };

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[880px] px-5 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Reusable playbooks</p>
            <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">Skills</h1>
            <p className="mt-1.5 max-w-[58ch] text-[13px] leading-relaxed text-muted-foreground">
              A skill is a bundle of instructions — an editing pass, a house style, a research method. Attach it to an
              agent and every run follows it.
            </p>
          </div>
          <Button size="sm" className="gap-1.5" onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            New skill
          </Button>
        </div>

        <div className="mt-5">
          {editing ? (
            <SkillForm
              skill={editing === "new" ? null : editing}
              onSaved={saved}
              onCancel={() => setEditing(null)}
            />
          ) : null}

          {skills.length === 0 && !editing ? (
            <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center">
              <Sparkles className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-3 font-display text-[14px] font-semibold text-foreground">No skills yet</p>
              <p className="mx-auto mt-1 max-w-[44ch] text-[12.5px] leading-relaxed text-muted-foreground">
                Write the instructions you keep pasting into a chat once, then attach them to the agents that need them.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {skills.map((skill) => (
                <div key={skill.id} className="group rounded-xl border border-border bg-card/60 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-display text-[14px] font-semibold text-foreground">
                        {skill.name}
                        {skill.visibility === "team" ? (
                          <span className="rounded border border-primary/40 px-1 font-mono text-[9px] uppercase tracking-[0.1em] text-primary">
                            Team
                          </span>
                        ) : null}
                      </p>
                      {skill.description ? (
                        <p className="mt-0.5 text-[12px] text-muted-foreground">{skill.description}</p>
                      ) : null}
                    </div>
                    {skill.created_by_id === user?.id || user?.role === "admin" ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${skill.name}`}
                          onClick={() => setEditing(skill)}
                          className="rounded p-1.5 text-muted-foreground transition hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${skill.name}`}
                          onClick={() => remove(skill)}
                          className="rounded p-1.5 text-muted-foreground transition hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-[12.5px] leading-relaxed text-foreground/80">
                    {skill.instructions}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}