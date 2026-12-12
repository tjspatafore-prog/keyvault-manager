import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { STARTER_ROLES } from "@/lib/starter-packs";
import { applyStarterPack, saveWorkspace } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export default function SetupPackStep({ onFinish }) {
  const [role, setRole] = useState(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(0);

  const addPack = async () => {
    if (!role) return;
    setBusy(true);
    try {
      const result = await applyStarterPack({ data: { role } });
      setCreated(result.created);
      toast.success(`${result.created} starter agents added`);
    } catch (err) {
      toast.error(err?.message || "Could not add that pack.");
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      await saveWorkspace({ data: { setup_done: true, ...(role ? { starter_role: role } : {}) } });
      onFinish();
    } catch (err) {
      toast.error(err?.message || "Could not finish setup.");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-[16px] font-semibold text-foreground">Start with a pack</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          Two ready agents for the work you do most. You can edit or delete them any time.
        </p>
      </div>

      <div className="grid gap-1.5 sm:grid-cols-2">
        {STARTER_ROLES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setRole(item.id)}
            className={cn(
              "rounded-lg border px-3 py-2 text-left transition",
              role === item.id
                ? "border-primary/45 bg-primary/10"
                : "border-border hover:border-primary/25",
            )}
          >
            <span className="block text-[12.5px] font-medium text-foreground">{item.label}</span>
            <span className="mt-0.5 block text-[11.5px] text-muted-foreground">{item.blurb}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={addPack} disabled={!role || busy} className="gap-1.5">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
          Add these agents
        </Button>
        <Button size="sm" onClick={finish} disabled={busy} className="gap-1.5">
          {created ? "Finish setup" : "Skip and finish"}
        </Button>
      </div>
    </div>
  );
}