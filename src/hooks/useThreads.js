import { useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteThread, listThreads } from "@/lib/server-fns";

export function useThreads() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["threads"],
    queryFn: () => listThreads(),
  });

  const removeThread = async (id) => {
    queryClient.setQueryData(["threads"], (prev) => (prev ?? []).filter((thread) => thread.id !== id));
    await deleteThread({ data: { id } });
    queryClient.invalidateQueries({ queryKey: ["threads"] });
  };

  return { threads: data ?? [], isLoading, removeThread };
}