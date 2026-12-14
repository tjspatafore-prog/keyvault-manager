import { createFileRoute } from "@tanstack/react-router";
import { clearSessionCookieHeader } from "@/lib/auth.server";

export const Route = createFileRoute("/api/auth/logout")({
  server: {
    handlers: {
      POST: async ({ request }) =>
        Response.json(
          { ok: true },
          { headers: { "Set-Cookie": clearSessionCookieHeader(request) } },
        ),
    },
  },
});
