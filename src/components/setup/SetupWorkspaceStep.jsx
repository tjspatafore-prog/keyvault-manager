import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { HardDrive, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveBudget, saveWorkspace } from "@/lib/server-fns";
import { DEFAULT_DAILY_LIMIT, DEFAULT_RUN_LIMIT } from "@/lib/budget";
import { cn } from "@/lib/utils";

const MODES = [
  {
    id: "local",
    icon: HardDrive,
    label: "Local-only (coming soon)",
    body: "Records your preference for on-device browser storage. Chats and files currently still save to your account until local storage ships.",
  },
  {
    id: "synced",
    icon: ShieldCheck,
    label: "Synced",
    body: "Stored in your account so it follows you across devices. Client-side passphrase encryption is planned on the roadmap.",
  },
];

export default function SetupWorkspaceStep({ onDone }) {
  const [mode, setMode] = useState("synced");
  const [daily, setDaily] = useState(String(DEFAULT_DAILY_LIMIT));
  const [run, setRun] = useState(String(DEFAULT_RUN_LIMIT));
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const next = async () => {
    setSaving(true);
    try {
      await saveWorkspace({ data: { storage_mode: mode } });
      await saveBudget({ data: { daily_limit: Number(daily) || 0, run_limit: Number(run) || 0 } });
      await queryClient.invalidateQueries({ queryKey: ["workspace"] });
      await queryClient.invalidateQueries({ queryKey: ["budget"] });
      onDone();
    } catch (err) {
      toast.error(err?.message || "Could not save those settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-[16px] font-semibold text-foreground">Where should this workspace live?</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          Pick one now. Changing it later asks you to confirm, because it changes where everything is stored.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {MODES.map((option) => {
          const Icon = option.icon;
          const active = mode === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setMode(option.id)}
              className={cn(
                "rounded-xl border p-3 text-left transition",
                active ? "border-primary/45 bg-primary/10" : "border-border hover:border-primary/25",
              )}
            >
              <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-foreground">
                <Icon className="size-3.5 text-primary" />
                {option.label}
              </span>
              <span className="mt-1 block text-[11.5px] leading-relaxed text-muted-foreground">{option.body}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-background/40 p-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Spending guardrails</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="setup-daily" className="text-[11.5px] text-muted-foreground">
              Daily limit (USD)
            </Label>
            <Input
              id="setup-daily"
              value={daily}
              onChange={(event) => setDaily(event.target.value)}
              inputMode="decimal"
              className="font-mono text-[12.5px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="setup-run" className="text-[11.5px] text-muted-foreground">
              Per-run limit (USD)
            </Label>
            <Input
              id="setup-run"
              value={run}
              onChange={(event) => setRun(event.target.value)}
              inputMode="decimal"
              className="font-mono text-[12.5px]"
            />
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          A run is refused before it starts if its estimate would pass these. 0 means no limit.
        </p>
      </div>

      <Button size="sm" onClick={next} disabled={saving} className="gap-1.5">
        {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
        Continue
      </Button>
    </div>
  );
}