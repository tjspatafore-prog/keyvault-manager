import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";
import { currentPath } from "@/lib/authReturnTo";

export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async () => {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { user: null, googleEnabled: false, storageBackend: "memory", error: null };
      }
      throw new Error("Failed to load session");
    }
    const data = await res.json().catch(() => ({}));
    return {
      user: data?.user ?? null,
      googleEnabled: Boolean(data?.googleEnabled),
      storageBackend: data?.storageBackend ?? "memory",
      error: null,
    };
  },
  staleTime: Infinity,
  retry: false,
});

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery(authQuery);

  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      isAuthenticated: Boolean(data?.user),
      isLoadingAuth: isPending,
      googleEnabled: Boolean(data?.googleEnabled),
      storageBackend: data?.storageBackend ?? "memory",
      authError:
        data?.error ?? (error ? { type: "unknown", message: error.message ?? "Failed to load session" } : null),
      refresh: () => queryClient.fetchQuery({ ...authQuery, staleTime: 0 }),
      logout: async () => {
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
        queryClient.setQueryData(authQuery.queryKey, {
          user: null,
          googleEnabled: Boolean(data?.googleEnabled),
          storageBackend: data?.storageBackend ?? "memory",
          error: null,
        });
        window.location.href = "/login";
      },
      navigateToLogin: () => {
        window.location.href = `/login?returnTo=${encodeURIComponent(currentPath())}`;
      },
    }),
    [data, error, isPending, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
