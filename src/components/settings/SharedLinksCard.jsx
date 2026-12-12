import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listSharedLinks, revokeSharedLink } from "@/lib/server-fns";

export default function SharedLinksCard() {
  const { data = [], isLoading, refetch } = useQuery({
    queryKey: ["shared-links"],
    queryFn: () => listSharedLinks(),
  });
  const [busy, setBusy] = useState("");
  const now = Date.now();
  const active = data.filter(
    (link) => !link.revoked && (!link.expires_at || new Date(link.expires_at).getTime() > now),
  );

  const copy = async (slug) => {
    await navigator.clipboard.writeText(`${window.location.origin}/share/${slug}`).catch(() => {});
    toast.success("Link copied");
  };

  const revoke = async (id) => {
    setBusy(id);
    try {
      await revokeSharedLink({ data: { id } });
      await refetch();
      toast.success("Link revoked");
    } catch (err) {
      toast.error(err?.message || "Could not revoke that link.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-border bg-card/40 p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Shared links</p>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
        Read-only answer pages you have shared. Revoking one stops it working immediately.
      </p>

      {isLoading ? (
        <div className="mt-3 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Checking links…
        </div>
      ) : active.length ? (
        <ul className="mt-3 divide-y divide-border/60">
          {active.map((link) => (
            <li key={link.id} className="flex items-center gap-2 py-2">
              <Link2 className="size-3.5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] text-foreground/90">{link.question}</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {link.expires_at
                    ? `expires ${new Date(link.expires_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}`
                    : "no expiry"}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="size-7 shrink-0"
                aria-label="Copy link"
                onClick={() => copy(link.slug)}
              >
                <Copy className="size-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="shrink-0 text-muted-foreground hover:text-destructive"
                disabled={busy === link.id}
                onClick={() => revoke(link.id)}
              >
                {busy === link.id ? <Loader2 className="size-3.5 animate-spin" /> : "Revoke"}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[12px] text-muted-foreground">
          No active links. Share an answer from any conversation.
        </p>
      )}
    </div>
  );
}