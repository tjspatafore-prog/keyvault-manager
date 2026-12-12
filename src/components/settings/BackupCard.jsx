import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportWorkspace, restoreWorkspace } from "@/lib/server-fns";
import { saveBlob } from "@/lib/export/download";

export default function BackupCard() {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState("");
  const queryClient = useQueryClient();

  const runExport = async () => {
    setBusy("export");
    try {
      const backup = await exportWorkspace();
      saveBlob(
        new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }),
        `byok-workspace-${new Date().toISOString().slice(0, 10)}.json`,
      );
      toast.success(`Exported ${backup.total} records`);
    } catch (err) {
      toast.error(err?.message || "Could not export the workspace.");
    } finally {
      setBusy("");
    }
  };

  const restore = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    let payload;
    try {
      payload = JSON.parse(await file.text());
    } catch {
      toast.error("That file isn't a workspace backup.");
      return;
    }

    const collections = payload?.collections ?? payload;
    if (!collections || typeof collections !== "object") {
      toast.error("That file isn't a workspace backup.");
      return;
    }
    if (
      !window.confirm(
        "Add this backup's chats, projects, agents and memory to your workspace? Nothing currently saved is deleted.",
      )
    ) {
      return;
    }

    setBusy("restore");
    try {
      const { total } = await restoreWorkspace({ data: { collections } });
      await queryClient.invalidateQueries();
      toast.success(`Restored ${total} records`);
    } catch (err) {
      toast.error(err?.message || "Could not restore that backup.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-border bg-card/40 p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Backup</p>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
        Download everything you have saved — conversations, projects and their documents, memory, agents, skills,
        assets, deliverables and arena votes — as one file. Provider keys are never included.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={runExport} disabled={busy !== ""} className="gap-1.5">
          {busy === "export" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
          Export workspace
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={busy !== ""}
          className="gap-1.5"
        >
          {busy === "restore" ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
          Restore from backup
        </Button>
        <input ref={inputRef} type="file" accept="application/json,.json" onChange={restore} className="hidden" />
      </div>

      <p className="mt-2 text-[11.5px] text-muted-foreground">
        Restoring adds records alongside what is already here, so it is safe to run twice.
      </p>
    </div>
  );
}