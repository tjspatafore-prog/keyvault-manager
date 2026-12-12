import { useState } from "react";
import { BookmarkPlus, GitBranch } from "lucide-react";
import FollowUps from "./FollowUps";
import Markdown from "./Markdown";
import MessageMeta from "./MessageMeta";
import SourcesPanel from "./SourcesPanel";
import StreamSteps from "./StreamSteps";

export default function MessageBlock({ message, steps, streaming, onFollowUp, onBranch, onSaveAsset }) {
  const [activeCite, setActiveCite] = useState(null);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-2xl rounded-br-md border border-border bg-secondary/50 px-4 py-2.5 text-[14.5px] leading-relaxed text-foreground">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card/50 p-4 shadow-[0_18px_50px_-40px_hsl(var(--primary)/0.45)] sm:p-5">
      {streaming && !message.content ? <StreamSteps steps={steps} /> : null}
      {message.content ? (
        <Markdown content={message.content} onCite={setActiveCite} activeCite={activeCite} />
      ) : null}
      {streaming && message.content ? (
        <span className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-primary align-middle" />
      ) : null}
      <SourcesPanel sources={message.sources} active={activeCite} onSelect={setActiveCite} />
      {!streaming ? <MessageMeta message={message} /> : null}
      {!streaming ? <FollowUps items={message.follow_ups} onPick={onFollowUp} /> : null}
      {!streaming && message.id && !String(message.id).startsWith("pending") ? (
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border pt-2">
          {onBranch ? (
            <button
              type="button"
              onClick={() => onBranch(message)}
              className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground"
            >
              <GitBranch className="size-3" />
              Branch from here
            </button>
          ) : null}
          {onSaveAsset ? (
            <button
              type="button"
              onClick={() => onSaveAsset(message)}
              className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground"
            >
              <BookmarkPlus className="size-3" />
              Save as asset
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}