import { useQuery } from "@tanstack/react-query";
import { listModels } from "@/lib/server-fns";
import { MODELS } from "@/lib/models";

export function useModels() {
  const { data, isLoading } = useQuery({
    queryKey: ["models"],
    queryFn: () => listModels(),
    staleTime: 300_000,
  });

  return {
    models: data?.models?.length ? data.models : MODELS,
    syncedAt: data?.synced_at ?? null,
    isLoading,
  };
}