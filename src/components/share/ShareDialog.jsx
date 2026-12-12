import { useState } from "react";
import { Check, Copy, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { shareAnswer } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

const WINDOWS = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "never", label: "No expiry" },
];

export default function ShareDialog({ threadId, messages = [], disabled }) {
  const [open, setOpen] = useState(false);
  const [expiry, setExpiry] = useState("30");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");

  const answer = [...messages]
    .reverse()
    .find(
      (message) =>
        message.role === "assistant" && message.id && !String(message.id).startsWith("pending"),
    );

  const create = async () => {
    if (!answer) return;
    setBusy(true);
    try {
      const { slug } = await shareAnswer({
        data: {
          thread_id: threadId,
          message_id: answer.id,
          expires_days: expiry === "never" ? 0 : Number(expiry),
        },
      });
      const url = `${window.location.origin}/share/${slug}`;
      setLink(url);
      await navigator.clipboard.writeText(url).catch(() => {});
      toast.success("Share link copied");
    } catch (err) {
      toast.error(err?.message || "Could not create a share link.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setLink("");
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled || !answer} className="shrink-0 gap-1.5">
          <Share2 className="size-3.5" />
          Share
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-display text-[16px]">Share this answer</DialogTitle>
          <DialogDescription className="text-[12.5px] leading-relaxed">
            A read-only page with the question, the answer and its sources. Anyone holding the link can open it.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-1 grid grid-cols-3 gap-1.5">
          {WINDOWS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setExpiry(option.id)}
              className={cn(
                "rounded-lg border px-2 py-2 text-[12px] transition",
                expiry === option.id
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {link ? (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-2">
              <Check className="size-3.5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">{link}</span>
              <Button
                size="icon"
                variant="ghost"
                className="size-7 shrink-0"
                aria-label="Copy link"
                onClick={async () => {
                  await navigator.clipboard.writeText(link).catch(() => {});
                  toast.success("Copied");
                }}
              >
                <Copy className="size-3.5" />
              </Button>
            </div>
            <p className="text-[11.5px] text-muted-foreground">
              Revoke it any time from Settings → Shared links.
            </p>
          </div>
        ) : (
          <Button onClick={create} disabled={busy} className="mt-3 w-full gap-1.5">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-3.5" />}
            Create link
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}