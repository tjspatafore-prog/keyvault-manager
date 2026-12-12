import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { saveProject } from "@/lib/server-fns";

/** Create or edit a project's name, description and standing instructions. */
export default function ProjectFormDialog({ project = null, label = "New project", variant = "default" }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: project?.name ?? "",
    description: project?.description ?? "",
    instructions: project?.instructions ?? "",
    visibility: project?.visibility ?? "private",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const save = useServerFn(saveProject);
  const router = useRouter();

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Give the project a name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await save({
        data: {
          id: project?.id,
          name: form.name.trim(),
          description: form.description.trim(),
          instructions: form.instructions.trim(),
          visibility: form.visibility,
        },
      });
      setOpen(false);
      router.invalidate();
    } catch (err) {
      setError(err?.message || "Could not save that project.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size="sm" className="rounded-lg">
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="font-display text-[17px]">{project ? "Edit project" : "New project"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="project-name">Name</Label>
            <Input
              id="project-name"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Client work, thesis, hiring"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-description">What it is</Label>
            <Input
              id="project-description"
              value={form.description}
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              placeholder="One line the model sees with every answer"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-instructions">Standing instructions</Label>
            <Textarea
              id="project-instructions"
              value={form.instructions}
              onChange={(event) => setForm((prev) => ({ ...prev, instructions: event.target.value }))}
              rows={4}
              placeholder="Tone, format, constraints — applied to every chat in this project."
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <div>
              <p className="text-[12.5px] font-medium text-foreground">Share with team</p>
              <p className="text-[11px] text-muted-foreground">
                Teammates can read its documents and chat inside it; only you can change it
              </p>
            </div>
            <Switch
              checked={form.visibility === "team"}
              onCheckedChange={(value) => setForm((prev) => ({ ...prev, visibility: value ? "team" : "private" }))}
            />
          </div>
          {error ? <p className="text-[12px] text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Saving…" : project ? "Save changes" : "Create project"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}