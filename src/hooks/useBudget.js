import { useQuery } from "@tanstack/react-query";
import { getBudgetState } from "@/lib/server-fns";

export function useBudget() {
  const { data, isLoading } = useQuery({
    queryKey: ["budget"],
    queryFn: () => getBudgetState(),
    staleTime: 30_000,
  });

  return { budget: data ?? null, isLoading };
}