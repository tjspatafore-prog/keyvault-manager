import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, CheckCircle2, FileJson, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { parseExport } from "@/lib/importers";
import { importConversations } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/import")({
  ssr: false,
  head: () => ({ meta: [{ title: "Import · BYOK" }] }),
  component: ImportPage,
});

const MAX_PER_RUN = 20;

function ImportPage() {
  const inputRef = useRef(null);
  const queryClient = useQueryClient();
  const [parsed, setParsed] = useState(null);
  const [reading, setReading] = useState(false);
  const [picked, setPicked] = useState([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const read = async (file) => {
    if (!file) return;
    setReading(true);
    setResult(null);
    setParsed(null);
    try {
      const data = parseExport(await file.text());
      setParsed(data);
      setPicked(data.conversations.slice(0, MAX_PER_RUN).map((conversation) => conversation.key));
    } catch (error) {
      toast.error(error?.message || "Could not read that file.");
    } finally {
      setReading(false);
    }
  };

  const toggle = (key) =>
    setPicked((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));

  const run = async () => {
    const items = parsed.conversations
      .filter((conversation) => picked.includes(conversation.key))
      .slice(0, MAX_PER_RUN)
      .map((conversation) => ({ title: conversation.title, messages: conversation.messages }));

    if (!items.length) return;
    setImporting(true);
    try {
      const summary = await importConversations({ data: { items } });
      setResult(summary);
      setParsed(null);
      setPicked([]);
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
      toast.success(`${summary.created} conversation${summary.created === 1 ? "" : "s"} imported`);
    } catch (error) {
      toast.error(error?.message || "The import failed. Try fewer conversations at a time.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[820px] px-5 py-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary">Import</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">
          Bring your history with you
        </h1>
        <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">
          Drop the <span className="font-mono text-[12px] text-foreground">conversations.json</span> from a ChatGPT or
          Claude export. Each conversation is rebuilt as a thread with its messages in order.
        </p>

        <label
          className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-5 py-8 text-center transition hover:border-primary/40"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            read(event.dataTransfer.files?.[0]);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => read(event.target.files?.[0])}
          />
          {reading ? (
            <Loader2 className="size-5 animate-spin text-primary" />
          ) : (
            <FileJson className="size-5 text-muted-foreground" />
          )}
          <p className="mt-2 text-[13px] font-medium text-foreground">
            {reading ? "Reading the export…" : "Choose a file or drop it here"}
          </p>
          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            JSON · up to {MAX_PER_RUN} conversations per import
          </p>
        </label>

        {parsed ? (
          <div className="mt-5 rounded-xl border border-border bg-card/50">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {parsed.source} export · {parsed.conversations.length} conversations
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPicked(parsed.conversations.slice(0, MAX_PER_RUN).map((item) => item.key))}
                  className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground transition hover:text-foreground"
                >
                  Select first {Math.min(MAX_PER_RUN, parsed.conversations.length)}
                </button>
                <button
                  type="button"
                  onClick={() => setPicked([])}
                  className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground transition hover:text-foreground"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="scrollbar-slim max-h-[340px] overflow-y-auto">
              {parsed.conversations.map((conversation) => (
                <div
                  key={conversation.key}
                  onClick={() => toggle(conversation.key)}
                  className="flex cursor-pointer items-center gap-3 border-b border-border/60 px-4 py-2.5 last:border-b-0 hover:bg-accent/40"
                >
                  <Checkbox checked={picked.includes(conversation.key)} tabIndex={-1} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] text-foreground">{conversation.title}</span>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                      {conversation.messages.length} messages
                      {conversation.date ? ` · ${new Date(conversation.date).toLocaleDateString("en-US")}` : ""}
                    </span>
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                {picked.length} selected
              </span>
              <Button size="sm" onClick={run} disabled={importing || picked.length === 0} className="gap-1.5">
                {importing ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                {importing ? "Importing" : "Import selected"}
              </Button>
            </div>
          </div>
        ) : null}

        {result ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p className="text-[12.5px] font-medium text-foreground">
                {result.created} conversations · {result.messages} messages saved
              </p>
              <Link
                to="/"
                className="mt-1 inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-primary hover:underline"
              >
                Open your threads
                <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}