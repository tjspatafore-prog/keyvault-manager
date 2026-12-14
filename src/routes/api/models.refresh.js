import { createFileRoute } from "@tanstack/react-router";
import { refreshModelCatalog } from "@/lib/catalog.server";

export const Route = createFileRoute("/api/models/refresh")({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        const cronSecret = process.env.CRON_SECRET;
        const authHeader = request.headers.get("authorization") ?? "";
        const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
        const user = isCron ? null : await context.getSessionUser();

        if (!isCron && user?.role !== "admin") {
          const status = user ? 403 : 401;
          return Response.json(
            { error: user ? "Only an admin can refresh the model list." : "Unauthorized" },
            { status },
          );
        }

        const body = await request.json().catch(() => ({}));
        const result = await refreshModelCatalog(context.getBase44().asServiceRole, {
          force: Boolean(body.force),
        });

        if (!result.ok) {
          return Response.json({ error: result.error }, { status: 502 });
        }

        return Response.json({
          ok: true,
          skipped: Boolean(result.skipped),
          count: result.count,
          synced_at: result.synced_at,
          providers: result.providers,
        });
      },
    },
  },
});
