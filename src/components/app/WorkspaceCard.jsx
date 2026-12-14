import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { HardDrive, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/hooks/useWorkspace";
import { saveWorkspace } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

const MODES = {
  local: {
    label: "Local-only preference (coming soon)",
    icon: HardDrive,
    body: "Saves your preference for on-device browser storage. Until IndexedDB local storage ships, chats, files and memory remain stored in your account.",
  },
  synced: {
    label: "Synced workspace",
    icon: ShieldCheck,
    body: "Stored in your account so it follows you across devices. Client-side passphrase encryption is planned on the roadmap.",
  },
};

export default function WorkspaceCard() {
  const { workspace } = useWorkspace();
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const mode = workspace?.storage_mode ?? "synced";
  const current = MODES[mode];
  const other = MODES[mode === "local" ? "synced" : "local"];
  const Icon = current.icon;

  const change = async () => {
    setSaving(true);
    try {
      await saveWorkspace({ data: { storage_mode: mode === "local" ? "synced" : "local" } });
      await queryClient.invalidateQueries({ queryKey: ["workspace"] });
      setConfirming(false);
      toast.success("Storage mode updated");
    } catch (err) {
      toast.error(err?.message || "Could not change the storage mode.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-border bg-card/50 p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Workspace storage</p>
      <div className="mt-2 flex items-start gap-2.5">
        <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
          <p className="text-[13px] font-medium text-foreground">{current.label}</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{current.body}</p>
        </div>
      </div>

      {confirming ? (
        <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5">
          <p className="text-[12px] leading-relaxed text-foreground">
            Switch to {other.label.toLowerCase()}? This changes where everything in this workspace is stored.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <Button size="sm" onClick={change} disabled={saving} className="gap-1.5">
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Confirm switch
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={cn(
            "mt-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground transition hover:text-primary",
          )}
        >
          Switch to {other.label.toLowerCase()}
        </button>
      )}
    </div>
  );
}