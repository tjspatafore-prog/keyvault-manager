import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import BudgetStrip from "@/components/app/BudgetStrip";
import Conversation from "@/components/app/Conversation";
import SearchBar from "@/components/app/SearchBar";
import ExportMenu from "@/components/export/ExportMenu";
import ShareDialog from "@/components/share/ShareDialog";
import { useAsk } from "@/hooks/useAsk";
import { useModels } from "@/hooks/useModels";
import { branchThread, getThread, saveAsset } from "@/lib/server-fns";
import { AUTO_MODEL, DEFAULT_FOCUS, MODE_LABEL, resolveModel } from "@/lib/models";
import { getCachedThread, saveCachedThread } from "@/lib/thread-cache";

export const Route = createFileRoute("/_authed/search/$threadId")({
  ssr: false,
  loader: async ({ params }) => {
    const remote = await getThread({ data: { id: params.threadId } }).catch(() => null);
    if (remote) {
      saveCachedThread(remote.thread, remote.messages, remote.parent_title);
      return remote;
    }
    const cached = getCachedThread(params.threadId);
    if (cached) return cached;
    throw notFound();
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.thread?.title ?? "Chat · BYOK" }] }),
  component: ThreadPage,
});

function ThreadPage() {
  const data = Route.useLoaderData();
  return <ThreadView key={data.thread.id} data={data} />;
}

function ThreadView({ data }) {
  const { thread, messages: saved, parent_title: parentTitle } = data;
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [pickedModel, setPickedModel] = useState(null);
  const [focus, setFocus] = useState(
    thread.focus_mode === "writing" ? "chat" : (thread.focus_mode || DEFAULT_FOCUS),
  );
  const [files, setFiles] = useState([]);
  const [assetIds, setAssetIds] = useState([]);
  const { messages, steps, streaming, error, ask } = useAsk({
    threadId: thread.id,
    initialMessages: saved,
    threadMeta: { ...thread, parent_title: parentTitle },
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
    } catch {
      const index = messages.findIndex((item) => item.id === message.id);
      if (index === -1) {
        toast.error("Could not branch this thread.");
        return;
      }
      const branchId = crypto.randomUUID();
      const kept = messages.slice(0, index + 1);
      saveCachedThread(
        {
          id: branchId,
          title: `${thread.title} · branch`.slice(0, 90),
          preview: thread.preview ?? "",
          model_id: thread.model_id,
          focus_mode: thread.focus_mode,
          auto_route: thread.auto_route ?? false,
          message_count: kept.length,
          parent_thread_id: thread.id,
          ...(thread.agent_id ? { agent_id: thread.agent_id } : {}),
          ...(thread.project_id ? { project_id: thread.project_id } : {}),
          updated_date: new Date().toISOString(),
        },
        kept,
        thread.title,
      );
      queryClient.invalidateQueries({ queryKey: ["threads"] });
      navigate({ to: "/search/$threadId", params: { threadId: branchId } });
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
            {resolveModel(models, modelId).name} · {MODE_LABEL[focus] ?? focus}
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
          <ShareDialog threadId={thread.id} messages={messages} disabled={streaming} />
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