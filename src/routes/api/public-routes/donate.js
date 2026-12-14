import { createFileRoute } from "@tanstack/react-router";
import { validDonationCents } from "@/lib/donations";

const STRIPE_SESSIONS = "https://api.stripe.com/v1/checkout/sessions";

function requestOrigin(request) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  if (host && proto) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

/**
 * Starts a one-off donation checkout. Open to anyone — a donor never needs an account,
 * and nothing is granted by paying, so the amount is the only thing to validate.
 */
export const Route = createFileRoute("/api/public-routes/donate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = requestOrigin(request);

        const body = await request.json().catch(() => ({}));
        const amount = validDonationCents(body.amount_cents);
        if (!amount) {
          return Response.json(
            { error: "Choose an amount between $1 and $1,000." },
            { status: 400 },
          );
        }

        const key = process.env.STRIPE_SECRET_KEY;
        if (!key) {
          return Response.json({ error: "Donations aren't connected yet." }, { status: 400 });
        }

        const params = new URLSearchParams();
        params.set("mode", "payment");
        params.set("submit_type", "donate");
        params.set("line_items[0][quantity]", "1");
        params.set("line_items[0][price_data][currency]", "usd");
        params.set("line_items[0][price_data][unit_amount]", String(amount));
        params.set("line_items[0][price_data][product_data][name]", "Donation to KeyVault Manager");
        params.set("success_url", `${origin}/donate?checkout=success`);
        params.set("cancel_url", `${origin}/donate?checkout=cancelled`);
        params.set("metadata[donation_cents]", String(amount));

        const response = await fetch(STRIPE_SESSIONS, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/x-www-form-urlencoded",
            "Idempotency-Key": crypto.randomUUID(),
            "Stripe-Version": "2025-10-29.clover",
          },
          body: params.toString(),
        });

        const session = await response.json().catch(() => ({}));
        if (!response.ok || !session?.url) {
          return Response.json(
            { error: session?.error?.message ?? "Stripe couldn't start the checkout. Try again." },
            { status: 502 },
          );
        }

        return Response.json({ url: session.url });
      },
    },
  },
});
