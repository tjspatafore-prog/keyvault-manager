import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addProjectDocument } from "@/lib/server-fns";

const ACCEPT = ".txt,.md,.markdown,.csv,.json,.yaml,.yml,.html,.xml,.log,.ts,.tsx,.js,.jsx,.py,.rb,.go,.rs,.java,.css,.sql,.sh";

export default function AddDocument({ projectId }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [note, setNote] = useState({ name: "", text: "" });
  const add = useServerFn(addProjectDocument);
  const router = useRouter();

  const send = async (name, text) => {
    setError(null);
    if (text.trim().length < 40) {
      setError("That looks too short to index.");
      return;
    }
    if (text.length > 200000) {
      setError("Keep a document under 200,000 characters.");
      return;
    }
    setBusy(true);
    try {
      await add({ data: { project_id: projectId, name: name || "Pasted note", text } });
      setNote({ name: "", text: "" });
      router.invalidate();
    } catch (err) {
      setError(err?.message || "Could not add that document.");
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const text = await file.text();
    send(file.name, text);
  };

  return (
    <div className="rounded-lg border border-dashed border-border bg-background/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant="outline" className="gap-1.5 rounded-lg" disabled={busy}>
          <label className="cursor-pointer">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
            Add a document
            <input type="file" accept={ACCEPT} className="hidden" onChange={onFile} disabled={busy} />
          </label>
        </Button>
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
          text, markdown, csv, code
        </span>
      </div>

      <div className="mt-3 space-y-2">
        <Input
          value={note.name}
          onChange={(event) => setNote((prev) => ({ ...prev, name: event.target.value }))}
          placeholder="Or paste text — give it a name"
          className="h-8 text-[12.5px]"
        />
        <Textarea
          value={note.text}
          onChange={(event) => setNote((prev) => ({ ...prev, text: event.target.value }))}
          rows={3}
          placeholder="Paste notes, a brief, a transcript…"
          className="text-[12.5px]"
        />
        <div className="flex items-center justify-between gap-2">
          {error ? <p className="text-[11.5px] text-destructive">{error}</p> : <span />}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="rounded-lg"
            disabled={busy || !note.text.trim()}
            onClick={() => send(note.name.trim(), note.text)}
          >
            {busy ? "Indexing…" : "Index text"}
          </Button>
        </div>
      </div>
    </div>
  );
}