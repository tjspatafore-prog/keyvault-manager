import { useEffect, useRef, useState } from "react";
import { BookmarkPlus, Check, Copy, GitBranch, Loader2, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { useKeys } from "@/hooks/useKeys";
import { DEEPGRAM_VOICES } from "@/lib/models";
import FollowUps from "./FollowUps";
import Markdown from "./Markdown";
import MessageMeta from "./MessageMeta";
import SourcesPanel from "./SourcesPanel";
import StreamSteps from "./StreamSteps";

export default function MessageBlock({ message, steps, streaming, onFollowUp, onBranch, onSaveAsset }) {
  const [activeCite, setActiveCite] = useState(null);
  const { keys } = useKeys();
  const hasDeepgram = keys.some((k) => k.provider === "deepgram");
  const [voice, setVoice] = useState(DEEPGRAM_VOICES[0].id);
  const [speaking, setSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [copied, setCopied] = useState(false);
  const audioRef = useRef(null);
  const urlRef = useRef(null);

  const copyContent = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy message.");
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setSpeaking(false);
  };

  useEffect(() => () => stopAudio(), []);

  const listen = async () => {
    if (speaking) {
      stopAudio();
      return;
    }
    setLoadingAudio(true);
    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message.content, voice }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Could not synthesize audio.");
      }
      const blob = await res.blob();
      stopAudio();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      urlRef.current = url;
      audioRef.current = audio;
      audio.onended = () => stopAudio();
      audio.onerror = () => {
        stopAudio();
        toast.error("Could not play generated audio.");
      };
      setSpeaking(true);
      await audio.play();
    } catch (err) {
      stopAudio();
      toast.error(err?.message || "Voice playback failed.");
    } finally {
      setLoadingAudio(false);
    }
  };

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
          {message.content ? (
            <button
              type="button"
              onClick={copyContent}
              className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground"
            >
              {copied ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          ) : null}
          {hasDeepgram && message.content ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={listen}
                disabled={loadingAudio}
                className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground disabled:opacity-50"
              >
                {loadingAudio ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : speaking ? (
                  <Square className="size-3 text-primary" />
                ) : (
                  <Volume2 className="size-3" />
                )}
                {speaking ? "Stop" : "Listen"}
              </button>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                disabled={speaking || loadingAudio}
                aria-label="Deepgram voice"
                className="rounded border border-border bg-background/60 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground focus:outline-none"
              >
                {DEEPGRAM_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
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
