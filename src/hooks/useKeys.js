import { useQuery } from "@tanstack/react-query";
import { listKeyStatus } from "@/lib/server-fns";

export function useKeys() {
  const { data, isLoading } = useQuery({
    queryKey: ["keys"],
    queryFn: () => listKeyStatus(),
    staleTime: 30_000,
  });
  return { keys: data ?? [], isLoading };
}