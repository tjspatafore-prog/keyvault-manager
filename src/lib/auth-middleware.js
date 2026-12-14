import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { getSessionUser, readCookieKeys } from "@/lib/auth.server";
import { createDataClient, getStorageBackend, syncMemoryKeys } from "@/lib/db.server";

async function attachClient(next, request = getRequest()) {
  let userPromise;
  const getSessionUserOnce = () => (userPromise ??= getSessionUser(request));
  const user = await getSessionUserOnce();
  if (user && getStorageBackend() === "memory") {
    syncMemoryKeys(user.id, readCookieKeys(request, user.id));
  }
  const client = createDataClient(user);

  return next({
    context: {
      getBase44: () => client,
      getSessionUser: getSessionUserOnce,
    },
  });
}

// Applied to every server function by src/start.js.
export const authMiddleware = createMiddleware({ type: "function" }).server(({ next }) =>
  attachClient(next),
);

// Applied to every request by src/start.js so API routes receive context.getBase44().
export const base44RequestMiddleware = createMiddleware({ type: "request" }).server(({ next, request }) =>
  attachClient(next, request),
);

// Rejects anonymous server function calls with 401 and sets `context.user`.
export const requireUser = createMiddleware({ type: "function" }).server(async ({ next, context }) => {
  const user = await context.getSessionUser();
  if (!user) {
    setResponseStatus(401);
    throw Object.assign(new Error("Unauthorized"), { status: 401, code: "UNAUTHORIZED" });
  }
  return next({ context: { user } });
});

// Rejects anonymous API route calls with 401 and sets `context.user`.
export const requireUserRoute = createMiddleware({ type: "request" }).server(async ({ next, context }) => {
  const user = await context.getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return next({ context: { user } });
});
