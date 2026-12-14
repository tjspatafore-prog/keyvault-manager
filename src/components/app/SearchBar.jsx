import { ArrowUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useKeys } from "@/hooks/useKeys";
import { useModels } from "@/hooks/useModels";
import { AUTO_MODEL, PROVIDERS, resolveModel } from "@/lib/models";
import { routeModel } from "@/lib/router";
import AgentPicker from "./AgentPicker";
import AssetPicker from "./AssetPicker";
import AttachmentBar from "./AttachmentBar";
import FocusChips from "./FocusChips";
import ReferenceBar from "./ReferenceBar";
import KeyStatusPill from "./KeyStatusPill";
import ModelPicker from "./ModelPicker";

export default function SearchBar({
  value,
  onChange,
  onSubmit,
  modelId,
  onModelChange,
  focus,
  onFocusChange,
  agents = [],
  agentId = null,
  onAgentChange,
  attachments = [],
  onAttachmentsChange,
  assetIds = [],
  onAssetIdsChange,
  busy,
}) {
  const { keys } = useKeys();
  const { models, syncedAt } = useModels();
  const keyMap = Object.fromEntries(keys.map((k) => [k.provider, true]));
  const auto = modelId === AUTO_MODEL;
  const routed = auto ? routeModel(models, keyMap, focus) : null;
  const model = routed?.model ?? resolveModel(models, modelId);
  const hasKey = auto ? !!routed : keys.some((k) => k.provider === model.provider);
  const activeAgent = agents.find((item) => item.id === agentId) ?? null;

  const submit = () => {
    const text = value.trim();
    if (!text || busy) return;
    onSubmit(text);
  };

  return (
    <div className="w-full">
      <div className="rounded-2xl border border-border bg-card/80 p-2 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl transition focus-within:border-primary/45 focus-within:shadow-[0_0_28px_hsl(var(--primary)/0.18)]">
        <AttachmentBar files={attachments} onChange={onAttachmentsChange} disabled={busy} />
        {onAssetIdsChange ? <ReferenceBar assetIds={assetIds} onChange={onAssetIdsChange} /> : null}
        <textarea
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={activeAgent ? `Message ${activeAgent.name}…` : "Message any model or agent…"}
          className="scrollbar-slim max-h-40 w-full resize-none bg-transparent px-3 py-2.5 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground/70"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <ModelPicker
              modelId={modelId}
              onChange={onModelChange}
              models={models}
              syncedAt={syncedAt}
              keys={keyMap}
              focus={focus}
            />
            {onAgentChange ? (
              <AgentPicker agents={agents} agentId={agentId} onChange={onAgentChange} />
            ) : null}
            <FocusChips focus={focus} onChange={onFocusChange} />
            {onAssetIdsChange ? <AssetPicker assetIds={assetIds} onChange={onAssetIdsChange} /> : null}
          </div>
          <div className="flex items-center gap-2">
            <KeyStatusPill keys={keys} className="hidden sm:flex" />
            <Button
              size="icon"
              className="size-9 rounded-xl"
              onClick={submit}
              disabled={busy || !value.trim()}
              aria-label="Send message"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
            </Button>
          </div>
        </div>
      </div>
      {!hasKey ? (
        <p className="px-2 pt-2 font-mono text-[10.5px] text-muted-foreground">
          {auto
            ? "Add one provider key in settings and Auto will pick the cheapest model that fits."
            : `No ${PROVIDERS[model.provider].label} key saved — add one in settings to use this model.`}
        </p>
      ) : null}
    </div>
  );
}