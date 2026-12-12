import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { saveSkill } from "@/lib/server-fns";

/** A reusable instruction bundle an agent can follow. */
export default function SkillForm({ skill, onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: skill?.name ?? "",
    description: skill?.description ?? "",
    instructions: skill?.instructions ?? "",
    visibility: skill?.visibility ?? "private",
  });
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || form.instructions.trim().length < 20) {
      toast.error("Give the skill a name and at least a couple of sentences of instructions.");
      return;
    }
    setSaving(true);
    try {
      await saveSkill({ data: { ...form, id: skill?.id } });
      toast.success(skill ? "Skill updated" : "Skill created");
      onSaved();
    } catch (err) {
      toast.error(err?.message || "Could not save that skill.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-4 space-y-3 rounded-xl border border-border bg-card/60 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="skill-name" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Name
          </Label>
          <Input
            id="skill-name"
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="Tight editing pass"
            maxLength={60}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="skill-description" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            When it applies
          </Label>
          <Input
            id="skill-description"
            value={form.description}
            onChange={(event) => set("description", event.target.value)}
            placeholder="Use before anything goes to a client"
            maxLength={240}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="skill-instructions" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Instructions
        </Label>
        <Textarea
          id="skill-instructions"
          value={form.instructions}
          onChange={(event) => set("instructions", event.target.value)}
          rows={6}
          placeholder="Cut every sentence that only restates the previous one. Prefer concrete nouns to abstractions. Keep paragraphs under four lines. Never open with 'In today's…'."
        />
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <div>
          <p className="text-[12.5px] font-medium text-foreground">Share with team</p>
          <p className="text-[11px] text-muted-foreground">Teammates can attach it to their agents; only you can edit it</p>
        </div>
        <Switch
          checked={form.visibility === "team"}
          onCheckedChange={(value) => set("visibility", value ? "team" : "private")}
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {skill ? "Save changes" : "Create skill"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}