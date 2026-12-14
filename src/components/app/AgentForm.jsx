import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FOCUS_MODES, PROVIDERS, defaultModelId } from "@/lib/models";
import { saveAgent } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export default function AgentForm({ agent, models, skills = [], onSaved, onCancel }) {
  const [form, setForm] = useState({
    name: agent?.name ?? "",
    description: agent?.description ?? "",
    instructions: agent?.instructions ?? "",
    model_id: agent?.model_id || defaultModelId(models),
    focus_mode: agent?.focus_mode === "writing" ? "chat" : (agent?.focus_mode ?? "chat"),
    super_agent: agent?.super_agent ?? false,
    skill_ids: agent?.skill_ids ?? [],
    visibility: agent?.visibility ?? "private",
  });
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || form.instructions.trim().length < 10) {
      toast.error("Give the agent a name and at least a sentence of instructions.");
      return;
    }
    setSaving(true);
    try {
      await saveAgent({ data: { ...form, id: agent?.id } });
      toast.success(agent ? "Agent updated" : "Agent created");
      onSaved();
    } catch (err) {
      toast.error(err?.message || "Could not save the agent.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mb-4 space-y-3 rounded-xl border border-border bg-card/60 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="agent-name" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Name
          </Label>
          <Input
            id="agent-name"
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="Deal memo writer"
            maxLength={60}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Model</Label>
          <Select value={form.model_id} onValueChange={(value) => set("model_id", value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {models.map((model) => (
                <SelectItem key={model.id} value={model.id}>
                  {model.name} · {PROVIDERS[model.provider]?.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="agent-description" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Short description
        </Label>
        <Input
          id="agent-description"
          value={form.description}
          onChange={(event) => set("description", event.target.value)}
          placeholder="Turns raw research into a one-page investment memo"
          maxLength={240}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="agent-instructions" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          Instructions
        </Label>
        <Textarea
          id="agent-instructions"
          value={form.instructions}
          onChange={(event) => set("instructions", event.target.value)}
          rows={5}
          placeholder="You are a concise analyst. Always lead with the recommendation, keep sentences short, and never pad with caveats."
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Default mode</Label>
          <Select value={form.focus_mode} onValueChange={(value) => set("focus_mode", value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FOCUS_MODES.map((mode) => (
                <SelectItem key={mode.id} value={mode.id}>
                  {mode.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
          <div>
            <p className="text-[12.5px] font-medium text-foreground">Task agent</p>
            <p className="text-[11px] text-muted-foreground">Runs a whole task on its own</p>
          </div>
          <Switch checked={form.super_agent} onCheckedChange={(value) => set("super_agent", value)} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <div>
          <p className="text-[12.5px] font-medium text-foreground">Share with team</p>
          <p className="text-[11px] text-muted-foreground">
            Teammates can chat with it and run tasks; only you can edit it
          </p>
        </div>
        <Switch
          checked={form.visibility === "team"}
          onCheckedChange={(value) => set("visibility", value ? "team" : "private")}
        />
      </div>

      {skills.length ? (
        <div className="space-y-1.5">
          <Label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Skills it follows
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {skills.map((skill) => {
              const on = form.skill_ids.includes(skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  title={skill.description || skill.name}
                  onClick={() =>
                    set(
                      "skill_ids",
                      on ? form.skill_ids.filter((id) => id !== skill.id) : [...form.skill_ids, skill.id],
                    )
                  }
                  className={cn(
                    "rounded-lg border px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.1em] transition",
                    on
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  {skill.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
          {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
          {agent ? "Save changes" : "Create agent"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}