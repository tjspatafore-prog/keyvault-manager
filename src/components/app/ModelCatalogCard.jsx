import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getAccessToken } from "@base44/sdk";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { useModels } from "@/hooks/useModels";

export default function ModelCatalogCard() {
  const { models, syncedAt } = useModels();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();

  const refresh = async () => {
    setBusy(true);
    try {
      const token = getAccessToken();
      const response = await fetch("/api/models/refresh", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ force: true }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not refresh the model list.");
      await queryClient.invalidateQueries({ queryKey: ["models"] });
      toast.success(`Model list updated — ${data.count} models`);
    } catch (err) {
      toast.error(err?.message || "Could not refresh the model list.");
    } finally {
      setBusy(false);
    }
  };

  const checked = syncedAt
    ? new Date(syncedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;

  return (
    <div className="mt-10 rounded-xl border border-border bg-card/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Model list</p>
          <p className="mt-1.5 text-[13.5px] text-foreground">
            {models.length} models · prices per 1M tokens
          </p>
          <p className="font-mono text-[10.5px] text-muted-foreground">
            {checked ? `Checked ${checked}` : "Using the built-in list"}
          </p>
        </div>
        {user?.role === "admin" ? (
          <Button variant="outline" size="sm" onClick={refresh} disabled={busy} className="shrink-0 gap-1.5">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Refresh now
          </Button>
        ) : null}
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed text-muted-foreground">
        The newest models and their published prices are pulled in automatically every Monday morning.
      </p>
    </div>
  );
}