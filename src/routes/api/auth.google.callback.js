import crypto from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { hashPassword, isGoogleOAuthEnabled, parseCookie, sessionCookieHeader } from "@/lib/auth.server";
import { countUsers, createUser, findUserByEmail } from "@/lib/db.server";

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

export const Route = createFileRoute("/api/auth/google/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isGoogleOAuthEnabled()) {
          return Response.redirect(new URL("/login", requestOrigin(request)), 302);
        }

        const origin = requestOrigin(request);
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");

        let stored = null;
        try {
          const rawCookie = parseCookie(request, OAUTH_COOKIE);
          if (rawCookie) stored = JSON.parse(Buffer.from(rawCookie, "base64url").toString("utf8"));
        } catch {
          stored = null;
        }

        const clearOauthCookie = `${OAUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
        if (!code || !state || !stored?.state || state !== stored.state) {
          return new Response(null, {
            status: 302,
            headers: {
              Location: `${origin}/login?error=oauth_state`,
              "Set-Cookie": clearOauthCookie,
            },
          });
        }

        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: `${origin}/api/auth/google/callback`,
            grant_type: "authorization_code",
          }).toString(),
        }).catch(() => null);

        const tokenData = await tokenRes?.json().catch(() => null);
        if (!tokenRes?.ok || !tokenData?.access_token) {
          return new Response(null, {
            status: 302,
            headers: {
              Location: `${origin}/login?error=oauth_token`,
              "Set-Cookie": clearOauthCookie,
            },
          });
        }

        const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        }).catch(() => null);
        const profile = await userRes?.json().catch(() => null);

        if (!userRes?.ok || !profile?.email) {
          return new Response(null, {
            status: 302,
            headers: {
              Location: `${origin}/login?error=oauth_profile`,
              "Set-Cookie": clearOauthCookie,
            },
          });
        }

        let user = await findUserByEmail(profile.email);
        if (!user) {
          const total = await countUsers();
          user = await createUser({
            email: profile.email,
            full_name: profile.name ?? "",
            password_hash: hashPassword(crypto.randomBytes(32).toString("hex")),
            role: total === 0 ? "admin" : "user",
          });
        }

        const headers = new Headers();
        headers.set("Location", `${origin}${safePath(stored.returnTo)}`);
        headers.append("Set-Cookie", sessionCookieHeader(user.id, request));
        headers.append("Set-Cookie", clearOauthCookie);

        return new Response(null, { status: 302, headers });
      },
    },
  },
});
