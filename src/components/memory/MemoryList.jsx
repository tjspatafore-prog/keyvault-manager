import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteMemory, saveMemory } from "@/lib/server-fns";

/** Facts the assistant carries into every prompt. Each one is editable and deletable. */
export default function MemoryList({ items = [], projects = [], projectId = null, readOnly = false }) {
  const [draft, setDraft] = useState("");
  const [scope, setScope] = useState(projectId ?? "");
  const [editing, setEditing] = useState({ id: null, text: "" });
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveMemory);
  const remove = useServerFn(deleteMemory);
  const router = useRouter();

  const projectName = (id) => projects.find((project) => project.id === id)?.name;

  const add = async () => {
    if (draft.trim().length < 3) return;
    setBusy(true);
    try {
      await save({ data: { text: draft.trim(), ...(projectId ?? scope ? { project_id: projectId ?? scope } : {}) } });
      setDraft("");
      router.invalidate();
    } finally {
      setBusy(false);
    }
  };

  const commit = async (id) => {
    if (editing.text.trim().length < 3) return;
    setBusy(true);
    try {
      await save({ data: { id, text: editing.text.trim() } });
      setEditing({ id: null, text: "" });
      router.invalidate();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {readOnly ? null : (
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") add();
          }}
          placeholder="A fact worth remembering — role, tone, a standing preference"
          className="h-9 text-[12.5px]"
        />
        {projectId ? null : (
          <select
            value={scope}
            onChange={(event) => setScope(event.target.value)}
            className="h-9 rounded-md border border-input bg-transparent px-2 text-[12px] text-foreground"
          >
            <option value="">Whole workspace</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        )}
        <Button size="sm" className="gap-1.5 rounded-lg" disabled={busy || draft.trim().length < 3} onClick={add}>
          <Plus className="size-3.5" />
          Remember
        </Button>
      </div>
      )}

      {items.length ? (
        <ul className="mt-3 divide-y divide-border/60">
          {items.map((item) => (
            <li key={item.id} className="group flex items-start gap-2 py-2">
              {editing.id === item.id ? (
                <>
                  <Input
                    value={editing.text}
                    onChange={(event) => setEditing({ id: item.id, text: event.target.value })}
                    className="h-8 flex-1 text-[12.5px]"
                    autoFocus
                  />
                  <button
                    type="button"
                    aria-label="Save memory"
                    onClick={() => commit(item.id)}
                    className="rounded p-1 text-primary transition hover:bg-accent"
                  >
                    <Check className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel"
                    onClick={() => setEditing({ id: null, text: "" })}
                    className="rounded p-1 text-muted-foreground transition hover:bg-accent"
                  >
                    <X className="size-3.5" />
                  </button>
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-foreground/90">{item.text}</span>
                  {item.project_id ? (
                    <span className="shrink-0 rounded border border-border px-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                      {projectName(item.project_id) ?? "project"}
                    </span>
                  ) : null}
                  {readOnly ? null : (
                    <>
                      <button
                        type="button"
                        aria-label="Edit memory"
                        onClick={() => setEditing({ id: item.id, text: item.text })}
                        className="rounded p-1 text-muted-foreground opacity-0 transition hover:text-foreground focus:opacity-100 group-hover:opacity-100"
                      >
                        <Pencil className="size-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete memory"
                        onClick={async () => {
                          await remove({ data: { id: item.id } });
                          router.invalidate();
                        }}
                        className="rounded p-1 text-muted-foreground opacity-0 transition hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[12.5px] text-muted-foreground">
          Nothing remembered yet. Add a fact and every answer will carry it.
        </p>
      )}
    </div>
  );
}