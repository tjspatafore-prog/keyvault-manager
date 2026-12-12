import { useQuery } from "@tanstack/react-query";
import { AtSign, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { listAssets } from "@/lib/server-fns";

export default function AssetPicker({ assetIds = [], onChange }) {
  const { data: assets = [], isLoading } = useQuery({
    queryKey: ["assets"],
    queryFn: () => listAssets(),
    staleTime: 30000,
  });

  const toggle = (id) =>
    onChange(assetIds.includes(id) ? assetIds.filter((item) => item !== id) : [...assetIds, id].slice(0, 6));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 rounded-lg px-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground"
        >
          <AtSign className="size-3" />
          Assets{assetIds.length ? ` · ${assetIds.length}` : ""}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
          Reference a saved asset
        </DropdownMenuLabel>
        {isLoading ? (
          <div className="px-2 py-3">
            <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
          </div>
        ) : assets.length === 0 ? (
          <p className="px-2 py-3 text-[12px] leading-relaxed text-muted-foreground">
            Save an answer from a conversation first — it lands in Studio as an asset.
          </p>
        ) : (
          assets.map((asset) => (
            <DropdownMenuItem key={asset.id} onSelect={(event) => event.preventDefault()} onClick={() => toggle(asset.id)}>
              <span className="flex w-full items-center gap-2">
                <span
                  className={`size-3.5 shrink-0 rounded-[4px] border ${
                    assetIds.includes(asset.id) ? "border-primary bg-primary" : "border-border"
                  }`}
                />
                <span className="min-w-0 flex-1 truncate">{asset.title}</span>
                <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                  {asset.kind ?? "answer"}
                </span>
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}