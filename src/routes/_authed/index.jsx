import { useEffect, useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, X } from "lucide-react";
import BudgetStrip from "@/components/app/BudgetStrip";
import Conversation from "@/components/app/Conversation";
import Hero from "@/components/app/Hero";
import SearchBar from "@/components/app/SearchBar";
import { useAsk } from "@/hooks/useAsk";
import { useModels } from "@/hooks/useModels";
import { useWorkspace } from "@/hooks/useWorkspace";
import { listAgents } from "@/lib/server-fns";
import { defaultModelId, DEFAULT_FOCUS } from "@/lib/models";

export const Route = createFileRoute("/_authed/")({
  ssr: false,
  validateSearch: (search) => ({ agent: typeof search?.agent === "string" ? search.agent : undefined }),
  loader: () => listAgents(),
  head: () => ({ meta: [{ title: "BYOK — ask anything" }] }),
  component: HomePage,
});

function HomePage() {
  const agents = Route.useLoaderData();
  const { agent: agentParam } = Route.useSearch();
  const agent = agents.find((item) => item.id === agentParam) ?? null;

  const [query, setQuery] = useState("");
  const [pickedModel, setPickedModel] = useState(null);
  const [focus, setFocus] = useState(DEFAULT_FOCUS);
  const [files, setFiles] = useState([]);
  const { models } = useModels();
  const { workspace } = useWorkspace();
  const modelId = pickedModel ?? defaultModelId(models);
  const { messages, steps, streaming, error, ask } = useAsk();
  const router = useRouter();
  const queryClient = useQueryClient();

  // A chosen agent brings its own model and research mode.
  useEffect(() => {
    if (!agent) return;
    if (agent.focus_mode) setFocus(agent.focus_mode);
    if (agent.model_id) setPickedModel(agent.model_id);
  }, [agent?.id]);

  const submit = async (text) => {
    setQuery("");
    const result = await ask({ query: text, modelId, focusMode: focus, attachments: files, agentId: agent?.id ?? null });
    setFiles([]);
    if (result.ok && result.threadId) {
      queryClient.invalidateQueries({ queryKey: ["threads"] });
      router.navigate({ to: "/search/$threadId", params: { threadId: result.threadId } });
    }
  };

  const active = messages.length > 0 || streaming;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="scrollbar-slim flex-1 overflow-y-auto">
        {active ? (
          <Conversation
            messages={messages}
            steps={steps}
            streaming={streaming}
            error={error}
            onFollowUp={submit}
          />
        ) : (
          <Hero onPick={setQuery} />
        )}
      </div>
      <div className="mx-auto w-full max-w-[840px] px-4 pb-6 pt-4">
        {workspace && !workspace.setup_done ? (
          <Link
            to="/setup"
            className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 transition hover:bg-primary/15"
          >
            <span className="text-[12px] leading-snug text-foreground">
              Finish setup — add a key, choose where your workspace lives, set a budget.
            </span>
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-primary">Start</span>
          </Link>
        ) : null}
        {agent ? (
          <div className="mb-2 flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-primary">
              <Bot className="size-3" />
              {agent.name}
            </span>
            <button
              type="button"
              onClick={() => router.navigate({ to: "/", search: {} })}
              aria-label="Stop using this agent"
              className="rounded p-1 text-muted-foreground transition hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}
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
          busy={streaming}
        />
        <BudgetStrip modelId={modelId} focus={focus} />
      </div>
    </div>
  );
}