import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import BudgetCard from "@/components/app/BudgetCard";
import ModelCatalogCard from "@/components/app/ModelCatalogCard";
import WorkspaceCard from "@/components/app/WorkspaceCard";
import RedactionCard from "@/components/settings/RedactionCard";
import SharedLinksCard from "@/components/settings/SharedLinksCard";
import BackupCard from "@/components/settings/BackupCard";
import { useKeys } from "@/hooks/useKeys";
import { useAuth } from "@/lib/AuthContext";
import { deleteKey, saveKey, testProviderKey } from "@/lib/server-fns";
import { PROVIDERS, SEARCH_PROVIDERS, VOICE_PROVIDERS } from "@/lib/models";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/settings")({
  ssr: false,
  head: () => ({ meta: [{ title: "API keys · BYOK" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { keys, isLoading } = useKeys();
  const { storageBackend } = useAuth();

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[720px] px-5 py-10">
        <h1 className="font-display text-2xl font-semibold tracking-tight">API keys</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          There's no subscription here. Add your own provider key and questions go straight to that provider, billed
          on your account. We only use a key to answer your requests.
        </p>

        {storageBackend === "memory" ? (
          <div className="mt-5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-[12.5px] leading-relaxed text-amber-200">
            <p className="font-medium text-amber-100">Running in temporary in-memory storage</p>
            <p className="mt-1 text-amber-200/85">
              Keys, chats, and accounts are held in serverless memory while testing and will reset on cold starts.
              Connect a Neon or Supabase Postgres database by setting{" "}
              <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[11px]">DATABASE_URL</code> in Vercel
              Project Settings → Environment Variables for permanent storage.
            </p>
          </div>
        ) : null}

        <div className="mt-8 space-y-3">
          {Object.entries(PROVIDERS).map(([id, provider]) => (
            <KeyRow
              key={id}
              id={id}
              provider={provider}
              saved={keys.find((key) => key.provider === id && key.scope !== "team")}
              loading={isLoading}
            />
          ))}
        </div>

        <div className="mt-8">
          <h2 className="font-display text-lg font-semibold tracking-tight">Web search keys (optional)</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            Add a Tavily or Brave Search key to replace free DuckDuckGo scraping for more reliable Web &amp; Deep
            Research results.
          </p>
          <div className="mt-4 space-y-3">
            {Object.entries(SEARCH_PROVIDERS).map(([id, provider]) => (
              <KeyRow
                key={id}
                id={id}
                provider={provider}
                saved={keys.find((key) => key.provider === id && key.scope !== "team")}
                loading={isLoading}
              />
            ))}
          </div>
        </div>

        <div className="mt-8">
          <h2 className="font-display text-lg font-semibold tracking-tight">Voice &amp; audio keys (optional)</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            Add a Deepgram key to unlock Aura-2 voices for listening to answers aloud and Nova-3 audio transcription.
          </p>
          <div className="mt-4 space-y-3">
            {Object.entries(VOICE_PROVIDERS).map(([id, provider]) => (
              <KeyRow
                key={id}
                id={id}
                provider={provider}
                saved={keys.find((key) => key.provider === id && key.scope !== "team")}
                loading={isLoading}
              />
            ))}
          </div>
        </div>

        <WorkspaceCard />
        <RedactionCard />
        <BudgetCard />
        <SharedLinksCard />
        <BackupCard />

        <ModelCatalogCard />

        <div className="mt-4 rounded-xl border border-border bg-card/50 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">How keys are handled</p>
          <ul className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
            <li>Stored on your account, not in the browser.</li>
            <li>Read on the server only while answering your question.</li>
            <li>Never shown back in full — just the last four characters.</li>
            <li>
              Team keys, if an admin added any, are used only for providers where you have no key of your own.{" "}
              <Link to="/team" className="text-primary hover:underline">
                See the team
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function KeyRow({ id, provider, saved, loading }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState(null);
  const queryClient = useQueryClient();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["keys"] });

  const save = async () => {
    setBusy(true);
    try {
      await saveKey({ data: { provider: id, api_key: value.trim() } });
      setValue("");
      await refresh();
      toast.success(`${provider.label} key saved`);
    } catch (err) {
      toast.error(err?.message || "Could not save that key.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteKey({ data: { provider: id } });
      await refresh();
      toast.success(`${provider.label} key removed`);
    } catch (err) {
      toast.error(err?.message || "Could not remove that key.");
    } finally {
      setBusy(false);
    }
  };

  const runTest = async () => {
    setBusy(true);
    setTest(null);
    try {
      setTest(await testProviderKey({ data: { provider: id } }));
    } catch (err) {
      setTest({ ok: false, message: err?.message || "Could not test that key." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className={cn("size-2 rounded-full", provider.dot)} />
          <div>
            <p className="text-[13.5px] font-medium text-foreground">{provider.label}</p>
            <p className="font-mono text-[10.5px] text-muted-foreground">
              {loading ? "checking…" : saved ? `connected · ends in ${saved.last_four || "••••"}` : "not connected"}
              {test ? (test.ok ? ` · ${test.latency_ms} ms` : ` · ${test.message}`) : ""}
            </p>
          </div>
        </div>
        <a
          href={provider.docs}
          target="_blank"
          rel="noreferrer"
          className="flex shrink-0 items-center gap-1 font-mono text-[10.5px] text-muted-foreground transition hover:text-primary"
        >
          Get a key
          <ExternalLink className="size-3" />
        </a>
      </div>

      <div className="mt-3 flex gap-2">
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          type="password"
          autoComplete="off"
          placeholder={saved ? "Paste a new key to replace" : provider.keyHint}
          className="font-mono text-[12.5px]"
        />
        <Button onClick={save} disabled={busy || value.trim().length < 12} className="shrink-0">
          {busy ? <Loader2 className="size-4 animate-spin" /> : saved ? "Replace" : "Save"}
        </Button>
        {saved ? (
          <Button variant="outline" onClick={runTest} disabled={busy} className="shrink-0">
            Test
          </Button>
        ) : null}
        {saved ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={remove}
            disabled={busy}
            aria-label={`Remove ${provider.label} key`}
            className="shrink-0 text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}