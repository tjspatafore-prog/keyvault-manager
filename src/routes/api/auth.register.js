import { createFileRoute } from "@tanstack/react-router";
import { hashPassword, sessionCookieHeader } from "@/lib/auth.server";
import { countUsers, createUser, findUserByEmail } from "@/lib/db.server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const Route = createFileRoute("/api/auth/register")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => ({}));
        const email = String(body.email ?? "").trim().toLowerCase();
        const password = String(body.password ?? "");
        const full_name = String(body.full_name ?? "").trim().slice(0, 120);

        if (!EMAIL_RE.test(email)) {
          return Response.json({ error: "Enter a valid email address." }, { status: 400 });
        }
        if (password.length < 8 || password.length > 200) {
          return Response.json({ error: "Use a password with at least 8 characters." }, { status: 400 });
        }

        const existing = await findUserByEmail(email);
        if (existing) {
          return Response.json({ error: "An account with that email already exists." }, { status: 409 });
        }

        const total = await countUsers();
        const role = total === 0 ? "admin" : "user";
        const user = await createUser({
          email,
          full_name,
          password_hash: hashPassword(password),
          role,
        });

        return Response.json(
          { user },
          { headers: { "Set-Cookie": sessionCookieHeader(user.id, request) } },
        );
      },
    },
  },
});
