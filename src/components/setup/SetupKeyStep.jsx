import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PROVIDERS } from "@/lib/models";
import { saveKey, testProviderKey } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export default function SetupKeyStep({ onDone }) {
  const [provider, setProvider] = useState("google");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const queryClient = useQueryClient();

  const saveAndTest = async () => {
    setBusy(true);
    setResult(null);
    try {
      await saveKey({ data: { provider, api_key: value.trim() } });
      const check = await testProviderKey({ data: { provider } });
      setResult(check);
      if (check.ok) {
        setValue("");
        await queryClient.invalidateQueries({ queryKey: ["keys"] });
      }
    } catch (err) {
      setResult({ ok: false, message: err?.message || "Could not save that key." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-[16px] font-semibold text-foreground">Add one key</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
          Pick a provider, paste a key, and we'll make a free call to check it works and measure the round trip.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {Object.entries(PROVIDERS).map(([id, item]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setProvider(id);
              setResult(null);
            }}
            className={cn(
              "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[12px] transition",
              provider === id
                ? "border-primary/45 bg-primary/10 text-foreground"
                : "border-border text-muted-foreground hover:border-primary/25 hover:text-foreground",
            )}
          >
            <span className={cn("size-1.5 rounded-full", item.dot)} />
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="setup-key" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {PROVIDERS[provider].label} key
        </Label>
        <Input
          id="setup-key"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          type="password"
          autoComplete="off"
          placeholder={PROVIDERS[provider].keyHint}
          className="font-mono text-[12.5px]"
        />
      </div>

      {result ? (
        <p
          className={cn(
            "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px]",
            result.ok
              ? "border-primary/30 bg-primary/10 text-foreground"
              : "border-destructive/40 bg-destructive/10 text-destructive",
          )}
        >
          {result.ok ? <Check className="size-3.5 shrink-0 text-primary" /> : null}
          {result.ok ? `Key works · ${result.latency_ms} ms round trip` : result.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={saveAndTest} disabled={busy || value.trim().length < 12} className="gap-1.5">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Save & test
        </Button>
        {result?.ok ? (
          <Button size="sm" variant="secondary" onClick={onDone}>
            Continue
          </Button>
        ) : (
          <button
            type="button"
            onClick={onDone}
            className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground transition hover:text-foreground"
          >
            Skip for now
          </button>
        )}
      </div>
    </div>
  );
}