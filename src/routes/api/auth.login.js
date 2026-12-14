import { createFileRoute } from "@tanstack/react-router";
import { sessionCookieHeader, verifyPassword } from "@/lib/auth.server";
import { findUserAuthByEmail } from "@/lib/db.server";

export const Route = createFileRoute("/api/auth/login")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => ({}));
        const email = String(body.email ?? "").trim().toLowerCase();
        const password = String(body.password ?? "");

        if (!email || !password) {
          return Response.json({ error: "Enter both your email and password." }, { status: 400 });
        }

        const record = await findUserAuthByEmail(email);
        if (!record || !verifyPassword(password, record.password_hash)) {
          return Response.json({ error: "Invalid email or password." }, { status: 401 });
        }

        const user = {
          id: record.id,
          email: record.email,
          full_name: record.full_name ?? "",
          role: record.role ?? "user",
          created_date: record.created_date,
        };

        return Response.json(
          { user },
          { headers: { "Set-Cookie": sessionCookieHeader(user.id, request) } },
        );
      },
    },
  },
});
