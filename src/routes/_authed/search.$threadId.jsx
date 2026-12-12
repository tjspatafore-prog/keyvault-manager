import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import BudgetStrip from "@/components/app/BudgetStrip";
import Conversation from "@/components/app/Conversation";
import SearchBar from "@/components/app/SearchBar";
import ExportMenu from "@/components/export/ExportMenu";
import { useAsk } from "@/hooks/useAsk";
import { useModels } from "@/hooks/useModels";
import { branchThread, getThread, saveAsset, shareAnswer } from "@/lib/server-fns";
import { AUTO_MODEL, DEFAULT_FOCUS, resolveModel } from "@/lib/models";

export const Route = createFileRoute("/_authed/search/$threadId")({
  ssr: false,
  loader: async ({ params }) => {
    const data = await getThread({ data: { id: params.threadId } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.thread?.title ?? "Search · BYOK" }] }),
  component: ThreadPage,
});

function ThreadPage() {
  const { thread, messages: saved, parent_title: parentTitle } = Route.useLoaderData();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [pickedModel, setPickedModel] = useState(null);
  const [focus, setFocus] = useState(thread.focus_mode || DEFAULT_FOCUS);
  const [files, setFiles] = useState([]);
  const [assetIds, setAssetIds] = useState([]);
  const [sharing, setSharing] = useState(false);
  const { messages, steps, streaming, error, ask } = useAsk({
    threadId: thread.id,
    initialMessages: saved,
  });
  const queryClient = useQueryClient();
  const { models } = useModels();
  const modelId = pickedModel ?? (thread.auto_route ? AUTO_MODEL : resolveModel(models, thread.model_id ?? "").id);
  const scrollRef = useRef(null);
  const last = messages[messages.length - 1];

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, last?.content, steps.length]);

  const submit = async (text) => {
    setQuery("");
    await ask({ query: text, modelId, focusMode: focus, attachments: files, assetIds });
    setFiles([]);
    setAssetIds([]);
    queryClient.invalidateQueries({ queryKey: ["threads"] });
  };

  const saveMessage = async (message) => {
    const title =
      message.content
        .split("\n")
        .find((line) => line.trim())
        ?.replace(/^#+\s*/, "")
        .slice(0, 110) || "Saved answer";
    try {
      await saveAsset({
        data: { title, content: message.content, kind: "answer", source: "thread", source_id: thread.id },
      });
      queryClient.invalidateQueries({ queryKey: ["assets"] });
      toast.success("Saved to Studio as an asset");
    } catch (err) {
      toast.error(err?.message || "Could not save that asset.");
    }
  };

  const branch = async (message) => {
    try {
      const { id } = await branchThread({ data: { thread_id: thread.id, message_id: message.id } });
      queryClient.invalidateQueries({ queryKey: ["threads"] });
      navigate({ to: "/search/$threadId", params: { threadId: id } });
    } catch (err) {
      toast.error(err?.message || "Could not branch this thread.");
    }
  };

  const share = async () => {
    const answer = [...messages]
      .reverse()
      .find((message) => message.role === "assistant" && message.id && !message.id.startsWith("pending"));
    if (!answer) return;
    setSharing(true);
    try {
      const { slug } = await shareAnswer({ data: { thread_id: thread.id, message_id: answer.id } });
      await navigator.clipboard.writeText(`${window.location.origin}/share/${slug}`);
      toast.success("Share link copied");
    } catch (err) {
      toast.error(err?.message || "Could not create a share link.");
    } finally {
      setSharing(false);
    }
  };

  const transcript = messages
    .filter((message) => message.content)
    .map((message) => `${message.role === "user" ? "## Question" : "## Answer"}\n\n${message.content}`)
    .join("\n\n");
  const lastSources = [...messages].reverse().find((message) => message.role === "assistant")?.sources ?? [];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-foreground">{thread.title}</p>
          <p className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {resolveModel(models, modelId).name} · {focus}
          </p>
          {parentTitle ? (
            <Link
              to="/search/$threadId"
              params={{ threadId: thread.parent_thread_id }}
              className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-primary hover:underline"
            >
              Branched from {parentTitle}
            </Link>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ExportMenu
            title={thread.title}
            markdown={transcript ? `# ${thread.title}\n\n${transcript}` : ""}
            sources={lastSources}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={share}
            disabled={sharing || streaming || !messages.some((message) => message.role === "assistant")}
            className="shrink-0 gap-1.5"
          >
            {sharing ? <Loader2 className="size-3.5 animate-spin" /> : <Share2 className="size-3.5" />}
            Share
          </Button>
        </div>
      </div>

      <div ref={scrollRef} className="scrollbar-slim min-h-0 flex-1 overflow-y-auto">
        <Conversation
          messages={messages}
          steps={steps}
          streaming={streaming}
          error={error}
          onFollowUp={submit}
          onBranch={branch}
          onSaveAsset={saveMessage}
        />
      </div>

      <div className="mx-auto w-full max-w-[840px] shrink-0 px-4 pb-5 pt-3">
        <SearchBar
          value={query}
          onChange={setQuery}
          onSubmit={submit}
          modelId={modelId}
          onModelChange={setPickedModel}
          focus={focus}
          onFocusChange={setFocus}
          attachments={files}
          onAttachmentsChange={setFiles}
          assetIds={assetIds}
          onAssetIdsChange={setAssetIds}
          busy={streaming}
        />
        <BudgetStrip modelId={modelId} focus={focus} />
      </div>
    </div>
  );
}