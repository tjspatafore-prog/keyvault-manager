import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, FolderOpen, X } from "lucide-react";
import BudgetStrip from "@/components/app/BudgetStrip";
import Conversation from "@/components/app/Conversation";
import Hero from "@/components/app/Hero";
import SearchBar from "@/components/app/SearchBar";
import { useAsk } from "@/hooks/useAsk";
import { useModels } from "@/hooks/useModels";
import { useWorkspace } from "@/hooks/useWorkspace";
import { listAgents, listProjects } from "@/lib/server-fns";
import { AUTO_MODEL, DEFAULT_FOCUS } from "@/lib/models";

export const Route = createFileRoute("/_authed/")({
  ssr: false,
  validateSearch: (search) => ({
    agent: typeof search?.agent === "string" ? search.agent : undefined,
    project: typeof search?.project === "string" ? search.project : undefined,
    skill: typeof search?.skill === "string" ? search.skill : undefined,
    q: typeof search?.q === "string" ? search.q : undefined,
    t: typeof search?.t === "string" ? search.t : undefined,
  }),
  loader: async () => {
    const [agents, projects] = await Promise.all([listAgents(), listProjects()]);
    return { agents, projects };
  },
  head: () => ({ meta: [{ title: "BYOK — Chat & Agents" }] }),
  component: HomePage,
});

function HomePage() {
  const { agents, projects } = Route.useLoaderData();
  const {
    agent: agentParam,
    project: projectParam,
    skill: skillParam,
    q: presetQuery,
    t: presetToken,
  } = Route.useSearch();
  const agent = agents.find((item) => item.id === agentParam) ?? null;
  const project = projects.find((item) => item.id === projectParam) ?? null;

  const [query, setQuery] = useState("");
  const [pickedModel, setPickedModel] = useState(null);
  const [focus, setFocus] = useState(DEFAULT_FOCUS);
  const [files, setFiles] = useState([]);
  const [assetIds, setAssetIds] = useState([]);
  const { models } = useModels();
  const { workspace } = useWorkspace();
  const modelId = pickedModel ?? AUTO_MODEL;
  const { messages, steps, streaming, error, ask } = useAsk();
  const router = useRouter();
  const queryClient = useQueryClient();

  // A chosen agent brings its own model and mode.
  useEffect(() => {
    if (!agent) return;
    if (agent.focus_mode) setFocus(agent.focus_mode === "writing" ? "chat" : agent.focus_mode);
    if (agent.model_id) setPickedModel(agent.model_id);
  }, [agent?.id]);

  const submit = async (text) => {
    setQuery("");
    const result = await ask({
      query: text,
      modelId,
      focusMode: focus,
      attachments: files,
      agentId: agent?.id ?? null,
      projectId: project?.id ?? null,
      skillIds: skillParam ? [skillParam] : [],
      assetIds,
    });
    setFiles([]);
    setAssetIds([]);
    if (result.ok && result.threadId) {
      queryClient.invalidateQueries({ queryKey: ["threads"] });
      router.navigate({ to: "/search/$threadId", params: { threadId: result.threadId } });
    }
  };

  // A question sent from the command surface arrives as a search param.
  const presetHandled = useRef(null);
  useEffect(() => {
    const key = `${presetQuery ?? ""}|${presetToken ?? ""}`;
    if (!presetQuery || presetHandled.current === key) return;
    presetHandled.current = key;
    submit(presetQuery);
  }, [presetQuery, presetToken]);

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
        {agent || project ? (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {agent ? (
              <span className="flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-primary">
                <Bot className="size-3" />
                {agent.name}
              </span>
            ) : null}
            {project ? (
              <span className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-foreground">
                <FolderOpen className="size-3" />
                {project.name}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => router.navigate({ to: "/", search: {} })}
              aria-label="Clear the working context"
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
          agents={agents}
          agentId={agent?.id ?? null}
          onAgentChange={(id) => {
            if (!id) setFocus(DEFAULT_FOCUS);
            router.navigate({ to: "/", search: (prev) => ({ ...prev, agent: id || undefined }) });
          }}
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