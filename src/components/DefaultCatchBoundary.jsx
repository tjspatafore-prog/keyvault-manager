import { ErrorComponent, Link, rootRouteId, useMatch, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function DefaultCatchBoundary({ error }) {
  const router = useRouter();
  const isRoot = useMatch({ strict: false, select: (state) => state.id === rootRouteId });
  const isUnauthorized =
    error?.status === 401 ||
    error?.code === "UNAUTHORIZED" ||
    /^unauthorized$/i.test(String(error?.message ?? "").trim());

  if (isUnauthorized) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
        <h2 className="font-display text-xl font-semibold text-foreground">Session expired</h2>
        <p className="text-sm text-muted-foreground">
          Please sign in again to continue using your workspace.
        </p>
        <div className="flex gap-2">
          <Button onClick={() => { window.location.href = "/login"; }}>
            Sign in
          </Button>
          <Button variant="outline" onClick={() => router.invalidate()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 py-24">
      <ErrorComponent error={error} />
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => router.invalidate()}>
          Try again
        </Button>
        <Button asChild>
          {isRoot ? (
            <Link to="/">Home</Link>
          ) : (
            <Link
              to="/"
              onClick={(e) => {
                e.preventDefault();
                window.history.back();
              }}
            >
              Go back
            </Link>
          )}
        </Button>
      </div>
    </div>
  );
}
