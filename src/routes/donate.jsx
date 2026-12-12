import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import DonateForm from "@/components/donate/DonateForm";

export const Route = createFileRoute("/donate")({
  validateSearch: (search) => ({
    checkout: typeof search.checkout === "string" ? search.checkout : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Support KeyVault" },
      { name: "description", content: "Chip in to keep KeyVault running — no ads, no subscription." },
    ],
  }),
  component: DonatePage,
});

function DonatePage() {
  const { checkout } = Route.useSearch();

  return (
    <main className="ambient-glow min-h-screen bg-background">
      <div className="mx-auto w-full max-w-[560px] px-4 py-14 sm:py-20">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition hover:text-foreground"
        >
          <span className="grid size-7 place-items-center rounded-md bg-primary font-mono text-[10px] font-bold text-primary-foreground">
            BY
          </span>
          KeyVault
        </Link>

        {checkout === "success" ? (
          <section className="mt-8 rounded-2xl border border-border bg-card p-8 text-center">
            <CheckCircle2 className="mx-auto size-10 text-primary" />
            <h1 className="mt-4 font-display text-2xl tracking-tight">Thank you</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Your donation went through. It keeps the vault online, ad-free, and running on your own
              keys.
            </p>
            <Button asChild className="mt-6 rounded-xl">
              <Link to="/">Back to the app</Link>
            </Button>
          </section>
        ) : (
          <section className="mt-8 rounded-2xl border border-border bg-card/70 p-6 sm:p-8">
            <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              <Heart className="size-3.5 text-primary" />
              Support the project
            </p>
            <h1 className="mt-3 font-display text-3xl tracking-tight">Keep the vault running</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              KeyVault has no ads and no subscription. If it saves you time, chip in once — any amount
              helps cover hosting and keeps new features shipping.
            </p>

            {checkout === "cancelled" ? (
              <p className="mt-4 rounded-lg border border-border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
                Checkout was cancelled — nothing was charged.
              </p>
            ) : null}

            <DonateForm />
          </section>
        )}
      </div>
    </main>
  );
}