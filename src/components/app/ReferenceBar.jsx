import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { listAssets } from "@/lib/server-fns";

export default function ReferenceBar({ assetIds = [], onChange }) {
  const { data: assets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: () => listAssets(),
    staleTime: 30000,
  });

  const picked = assetIds
    .map((id) => assets.find((asset) => asset.id === id))
    .filter(Boolean);

  if (!picked.length) return null;

  return (
    <div className="flex flex-wrap gap-1.5 px-2 pb-1 pt-1.5">
      {picked.map((asset) => (
        <span
          key={asset.id}
          className="flex max-w-[260px] items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-primary"
        >
          <span className="truncate">{asset.title}</span>
          <button
            type="button"
            onClick={() => onChange(assetIds.filter((id) => id !== asset.id))}
            aria-label={`Remove ${asset.title}`}
            className="shrink-0 text-primary/70 transition hover:text-primary"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
    </div>
  );
}