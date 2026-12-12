import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/hooks/useWorkspace";
import { saveWorkspace } from "@/lib/server-fns";

export default function RedactionCard() {
  const { workspace } = useWorkspace();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [terms, setTerms] = useState((workspace?.redaction_terms ?? []).join(", "));
  const enabled = Boolean(workspace?.redaction);

  useEffect(() => {
    setTerms((workspace?.redaction_terms ?? []).join(", "));
  }, [workspace?.id]);

  const save = async (patch) => {
    setSaving(true);
    try {
      await saveWorkspace({ data: patch });
      await queryClient.invalidateQueries({ queryKey: ["workspace"] });
      toast.success("Redaction shield updated");
    } catch (err) {
      toast.error(err?.message || "Could not update the shield.");
    } finally {
      setSaving(false);
    }
  };

  const saveTerms = () => {
    const list = terms
      .split(",")
      .map((term) => term.trim())
      .filter(Boolean)
      .slice(0, 20);
    save({ redaction_terms: list });
  };

  return (
    <div className="mt-4 rounded-xl border border-border bg-card/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <EyeOff className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-[13px] font-medium text-foreground">Redaction shield</p>
            <p className="mt-0.5 max-w-[52ch] text-[12px] leading-relaxed text-muted-foreground">
              Emails, phone numbers, API keys and your own client names are swapped for placeholders before a prompt
              leaves, then put back in the answer.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {saving ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" /> : null}
          <Switch checked={enabled} onCheckedChange={(next) => save({ redaction: next })} disabled={saving} />
        </div>
      </div>

      <div className="mt-3">
        <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
          Names to mask (comma separated)
        </p>
        <div className="mt-1.5 flex gap-2">
          <Input
            value={terms}
            onChange={(event) => setTerms(event.target.value)}
            placeholder="Acme Corp, Jane Doe"
            className="text-[12.5px]"
          />
          <Button variant="outline" onClick={saveTerms} disabled={saving} className="shrink-0">
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}