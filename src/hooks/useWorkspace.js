import { useQuery } from "@tanstack/react-query";
import { getWorkspace } from "@/lib/server-fns";

export function useWorkspace() {
  const { data, isLoading } = useQuery({
    queryKey: ["workspace"],
    queryFn: () => getWorkspace(),
    staleTime: 60_000,
  });

  return { workspace: data ?? null, isLoading };
}