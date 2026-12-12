import { createFileRoute } from "@tanstack/react-router";
import { secrets } from "base44:runtime";
import { validDonationCents } from "@/lib/donations";

const STRIPE_SESSIONS = "https://api.stripe.com/v1/checkout/sessions";

/**
 * Starts a one-off donation checkout. Open to anyone — a donor never needs an account,
 * and nothing is granted by paying, so the amount is the only thing to validate.
 */
export const Route = createFileRoute("/api/public-routes/donate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("Base44-Api-Url")?.replace(/\/$/, "");
        if (!origin) {
          console.log("donate: missing Base44-Api-Url header");
          return Response.json({ error: "Checkout isn't available right now." }, { status: 400 });
        }

        const body = await request.json().catch(() => ({}));
        const amount = validDonationCents(body.amount_cents);
        if (!amount) {
          return Response.json(
            { error: "Choose an amount between $1 and $1,000." },
            { status: 400 },
          );
        }

        const key = secrets.get("STRIPE_SECRET_KEY");
        if (!key) {
          console.log("donate: STRIPE_SECRET_KEY is not set");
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
        params.set("metadata[base44_app_id]", secrets.get("BASE44_APP_ID") ?? "");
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
          console.log("donate: stripe error", response.status, session?.error?.message);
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