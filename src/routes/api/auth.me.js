import { createFileRoute } from "@tanstack/react-router";
import { getSessionUser, isGoogleOAuthEnabled } from "@/lib/auth.server";
import { getStorageBackend } from "@/lib/db.server";

export const Route = createFileRoute("/api/auth/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const user = await getSessionUser(request).catch(() => null);
        return Response.json({
          user,
          googleEnabled: isGoogleOAuthEnabled(),
          storageBackend: getStorageBackend(),
        });
      },
    },
  },
});
