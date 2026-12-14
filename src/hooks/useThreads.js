import { useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteThread, listThreads } from "@/lib/server-fns";
import { deleteCachedThread, listCachedThreads, mergeThreadLists } from "@/lib/thread-cache";

export function useThreads() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["threads"],
    initialData: () => listCachedThreads(),
    initialDataUpdatedAt: 0,
    queryFn: async () => {
      const remote = await listThreads().catch(() => []);
      return mergeThreadLists(remote, listCachedThreads());
    },
  });

  const removeThread = async (id) => {
    deleteCachedThread(id);
    queryClient.setQueryData(["threads"], (prev) => (prev ?? []).filter((thread) => thread.id !== id));
    await deleteThread({ data: { id } }).catch(() => {});
    queryClient.invalidateQueries({ queryKey: ["threads"] });
  };

  return { threads: data ?? [], isLoading, removeThread };
}
