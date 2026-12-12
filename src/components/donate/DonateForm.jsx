import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  DONATION_TIERS,
  MAX_DONATION_CENTS,
  MIN_DONATION_CENTS,
  formatUsd,
  validDonationCents,
} from "@/lib/donations";

export default function DonateForm() {
  const [tier, setTier] = useState(DONATION_TIERS[1]);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const usingCustom = custom.trim() !== "";
  const cents = usingCustom ? validDonationCents(Math.round(Number(custom) * 100)) : tier;

  const submit = async () => {
    if (busy) return;
    if (!cents) {
      setError(
        `Enter an amount between ${formatUsd(MIN_DONATION_CENTS)} and ${formatUsd(MAX_DONATION_CENTS)}.`,
      );
      return;
    }
    setError("");
    setBusy(true);

    // Checkout must be a top-level page: in a framed preview open the tab right here,
    // inside the click, so the popup blocker keeps the user activation.
    const framed = window.self !== window.top;
    const tab = framed ? window.open("", "_blank") : null;
    if (framed && !tab) {
      setBusy(false);
      setError("Allow popups to continue to checkout.");
      return;
    }
    if (tab) tab.opener = null;

    try {
      const response = await fetch("/api/public-routes/donate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount_cents: cents }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.url) {
        throw new Error(data.error ?? "Stripe couldn't start the checkout. Try again.");
      }
      if (tab) tab.location.replace(data.url);
      else window.location.assign(data.url);
    } catch (err) {
      tab?.close();
      setBusy(false);
      setError(err.message);
    }
  };

  return (
    <div className="mt-6 space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {DONATION_TIERS.map((value) => {
          const active = !usingCustom && tier === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => {
                setTier(value);
                setCustom("");
                setError("");
              }}
              className={cn(
                "rounded-xl border px-3 py-3 font-display text-lg transition",
                active
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-card/40 text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              {formatUsd(value)}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground">
          $
        </span>
        <Input
          value={custom}
          onChange={(event) => {
            setCustom(event.target.value);
            setError("");
          }}
          inputMode="decimal"
          placeholder="Or enter your own amount"
          className="h-11 rounded-xl pl-7 font-mono text-sm"
        />
      </div>

      <Button onClick={submit} disabled={busy} className="h-11 w-full rounded-xl font-medium">
        {busy ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Opening Stripe…
          </>
        ) : (
          `Donate ${cents ? formatUsd(cents) : ""}`.trim()
        )}
      </Button>

      {error ? <p className="text-[12px] leading-relaxed text-destructive">{error}</p> : null}

      <p className="pt-1 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
        Secure checkout by Stripe · cards never touch this app
      </p>
    </div>
  );
}