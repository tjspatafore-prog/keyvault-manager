import crypto from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { isGoogleOAuthEnabled } from "@/lib/auth.server";

const OAUTH_COOKIE = "kv_oauth_state";

function requestOrigin(request) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  if (host && proto) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

function safePath(raw) {
  if (!raw || typeof raw !== "string") return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  return raw;
}

export const Route = createFileRoute("/api/auth/google")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isGoogleOAuthEnabled()) {
          return Response.json(
            { error: "Google OAuth is not configured on this server." },
            { status: 400 },
          );
        }

        const origin = requestOrigin(request);
        const url = new URL(request.url);
        const returnTo = safePath(url.searchParams.get("returnTo"));
        const state = crypto.randomBytes(24).toString("base64url");
        const payload = Buffer.from(JSON.stringify({ state, returnTo })).toString("base64url");

        const params = new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID,
          redirect_uri: `${origin}/api/auth/google/callback`,
          response_type: "code",
          scope: "openid email profile",
          state,
          prompt: "select_account",
        });

        const secure = origin.startsWith("https://") || process.env.VERCEL ? "; Secure" : "";
        return new Response(null, {
          status: 302,
          headers: {
            Location: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
            "Set-Cookie": `${OAUTH_COOKIE}=${encodeURIComponent(payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${secure}`,
          },
        });
      },
    },
  },
});
