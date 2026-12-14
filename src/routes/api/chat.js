import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { AUTO_MODEL, FILE_PROVIDERS, normalizeModels, PROVIDERS, resolveModel, swarmModels, usesWebSearch } from "@/lib/models";
import { buildDeepQueriesPrompt, buildPrompt, buildSynthesisPrompt, buildWorkerPrompt, splitFollowUps } from "@/lib/prompt.server";
import { streamModel } from "@/lib/providers.server";
import { loadAttachments } from "@/lib/attachments.server";
import { readPages, searchWeb } from "@/lib/search.server";
import { buildKnowledgeBlock, buildMemoryBlock, rankChunks } from "@/lib/knowledge";
import { buildSkillBlock, skillIds } from "@/lib/skills";
import { costOf, estimateRun } from "@/lib/cost";
import { budgetBlock, loadBudget, logUsage } from "@/lib/budget";
import { routeModel } from "@/lib/router";
import { streamWithFailover } from "@/lib/failover.server";
import { createShield } from "@/lib/redact";
import { resolveKeys } from "@/lib/team.server";

const FOCUS_MODES = ["chat", "web", "academic", "writing", "deep", "swarm"];

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

const unique = (items) => {
  const seen = new Set();
  return items.filter((item) => {
    if (!item?.url || seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
};

export const Route = createFileRoute("/api/chat")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const body = await request.json().catch(() => ({}));
        const query = String(body.query ?? "").trim().slice(0, 24000);
        const modelId = String(body.modelId ?? "");
        const threadId = body.threadId ? String(body.threadId) : null;
        const threadTitle = String(body.threadTitle ?? "").trim().slice(0, 70);
        const clientHistory = Array.isArray(body.clientHistory)
          ? body.clientHistory
              .filter(
                (msg) =>
                  msg &&
                  (msg.role === "user" || msg.role === "assistant") &&
                  typeof msg.content === "string" &&
                  msg.content.trim(),
              )
              .slice(-16)
              .map((msg) => ({ role: msg.role, content: msg.content.slice(0, 12000) }))
          : [];
        const agentId = body.agentId ? String(body.agentId) : null;
        const projectId = body.projectId ? String(body.projectId) : null;
        const assetIds = Array.isArray(body.assetIds)
          ? body.assetIds.filter((id) => typeof id === "string").slice(0, 6)
          : [];

        if (!query) return Response.json({ error: "Ask a question first." }, { status: 400 });

        const base44 = context.getBase44();
        const catalogPage = await base44.entities.ModelCatalog.list({ limit: 1 }).catch(() => null);
        const models = normalizeModels(asList(catalogPage)[0]?.models ?? []);

        const keys = await resolveKeys(base44);
        if (!Object.keys(keys).some((p) => PROVIDERS[p])) {
          return Response.json(
            { error: "Add a provider key in settings — or ask an admin for a team key — then ask again." },
            { status: 400 },
          );
        }

        const { texts, files, skipped } = await loadAttachments(
          Array.isArray(body.attachments) ? body.attachments : [],
          { openaiKey: keys.openai, deepgramKey: keys.deepgram },
        );

        let thread = null;
        let history = [];
        if (threadId) {
          thread = await base44.entities.Thread.get(threadId).catch(() => null);
          if (thread) {
            const result = await base44.entities.Message.filter(
              { thread_id: threadId },
              { sort: "created_date", limit: 40 },
            );
            history = asList(result)
              .slice(-16)
              .map((message) => ({ role: message.role, content: message.content }));
            if (!history.length && clientHistory.length) history = clientHistory;
          } else if (clientHistory.length) {
            history = clientHistory;
          }
        }

        // The redaction shield masks identifiers before anything reaches a provider.
        const workspaceRecord = asList(await base44.entities.WorkspaceSetting.list({ limit: 1 }))[0];
        const shield = workspaceRecord?.redaction ? createShield(workspaceRecord.redaction_terms ?? []) : null;
        const safeHistory = shield
          ? history.map((message) => ({ ...message, content: shield.mask(message.content) }))
          : history;

        // A thread keeps its project, so follow-ups still read the same documents.
        const projectRefId = projectId ?? thread?.project_id ?? null;
        const project = projectRefId
          ? await base44.entities.Project.get(projectRefId).catch(() => null)
          : null;

        // A thread keeps the agent it was started with, so follow-ups stay in character.
        const agentRecordId = agentId ?? thread?.agent_id ?? null;
        const agent = agentRecordId
          ? await base44.entities.Agent.get(agentRecordId).catch(() => null)
          : null;
        // Skills come from the agent and from the command surface (/skill).
        const pickedSkillIds = Array.isArray(body.skillIds)
          ? body.skillIds.filter((id) => typeof id === "string").slice(0, 6)
          : [];
        const skillIdsToLoad = [...new Set([...skillIds(agent), ...pickedSkillIds])];
        const skillBlock = skillIdsToLoad.length
          ? buildSkillBlock(
              asList(await base44.entities.Skill.filter({ id: { $in: skillIdsToLoad } }, { limit: 12 })),
            )
          : "";
        const focusMode = FOCUS_MODES.includes(body.focusMode)
          ? body.focusMode
          : (agent?.focus_mode ?? "chat");

        // "auto" asks the router to pick; naming a model overrides it for the thread.
        const wantsAuto = modelId === AUTO_MODEL || (!modelId && thread?.auto_route === true);
        const routed = wantsAuto ? routeModel(models, keys, focusMode) : null;
        const model = routed?.model ?? resolveModel(models, modelId);
        const routingReason = routed?.reason ?? null;

        if (!keys[model.provider]) {
          return Response.json(
            {
              error: `No ${PROVIDERS[model.provider].label} key available — add yours in settings or ask an admin for a team key.`,
            },
            { status: 400 },
          );
        }
        if (files.length && !FILE_PROVIDERS.includes(model.provider)) {
          return Response.json(
            {
              error: `${model.name} can't read images or PDFs. Switch to Claude, GPT or Gemini, or attach a text file instead.`,
            },
            { status: 400 },
          );
        }

        const attachBlock = texts
          .map((file) => `ATTACHED FILE — ${file.name}\n${file.text}`)
          .join("\n\n");

        // Estimate first, refuse early: a heavy run must never start past the budget.
        const runEstimate = estimateRun(model, {
          mode: focusMode,
          promptChars: query.length + attachBlock.length,
          attachments: files.length + texts.length,
        });
        const blocked = budgetBlock(runEstimate, await loadBudget(base44));
        if (blocked) return Response.json({ error: blocked }, { status: 400 });

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            const send = (event, data) =>
              controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

            try {
              if (!thread) {
                thread = await base44.entities.Thread.create({
                  ...(threadId ? { id: threadId } : {}),
                  title: threadTitle || query.slice(0, 70),
                  preview: query.slice(0, 140),
                  model_id: model.id,
                  focus_mode: focusMode,
                  auto_route: wantsAuto,
                  message_count: 0,
                  ...(agent ? { agent_id: agent.id } : {}),
                  ...(project ? { project_id: project.id } : {}),
                });
              }
              const userMsg = await base44.entities.Message.create({
                thread_id: thread.id,
                role: "user",
                content: query,
                model_id: model.id,
                focus_mode: focusMode,
              });
              send("thread", { threadId: thread.id });

              if (skipped.length) {
                send("step", { text: `Skipped ${skipped.join(", ")}` });
              }

              // Project knowledge and remembered facts travel with every prompt.
              let projectBlock = "";
              let projectCitations = [];
              if (project) {
                const [memoryRecords, chunkRecords] = await Promise.all([
                  base44.entities.Memory.list({ limit: 100 }).catch(() => []),
                  base44.entities.KnowledgeChunk.filter(
                    { project_id: project.id },
                    { sort: "seq", limit: 400 },
                  ).catch(() => []),
                ]);
                const memories = asList(memoryRecords).filter(
                  (memory) => !memory.project_id || memory.project_id === project.id,
                );
                const ranked = rankChunks(query, asList(chunkRecords), 5);
                projectBlock = [buildMemoryBlock(memories), buildKnowledgeBlock(project, ranked)]
                  .filter(Boolean)
                  .join("\n\n");
                projectCitations = ranked.map((chunk) => ({
                  title: `${chunk.file_name}${typeof chunk.seq === "number" ? ` · part ${chunk.seq + 1}` : ""}`,
                  url: `/projects/${project.id}`,
                  domain: "Project knowledge",
                  snippet: chunk.text.slice(0, 220),
                }));
                if (ranked.length) {
                  send("step", {
                    text: `Reading ${ranked.length} passage${ranked.length === 1 ? "" : "s"} from ${project.name}`,
                  });
                }
              } else {
                const memoryRecords = await base44.entities.Memory.list({ limit: 100 }).catch(() => []);
                projectBlock = buildMemoryBlock(
                  asList(memoryRecords).filter((memory) => !memory.project_id),
                );
              }

              let assetBlock = "";
              const assetCitations = [];
              if (assetIds.length) {
                const records = asList(
                  await base44.entities.Asset.filter({ id: { $in: assetIds } }, { limit: 6 }),
                );
                let budget = 16000;
                const parts = [];
                for (const asset of records) {
                  if (budget <= 0) break;
                  const text = String(asset.content ?? "").slice(0, budget);
                  if (!text) continue;
                  budget -= text.length;
                  parts.push(`ASSET — ${asset.title}\n${text}`);
                  assetCitations.push({
                    title: asset.title,
                    url: "/studio",
                    domain: "Saved asset",
                    snippet: text.slice(0, 200),
                  });
                }
                if (parts.length) {
                  assetBlock = `SAVED ASSETS THE USER REFERENCED\n\n${parts.join("\n\n---\n\n")}`;
                  send("step", {
                    text: `Reading ${parts.length} saved asset${parts.length === 1 ? "" : "s"}`,
                  });
                }
              }

              // Token accounting for this run: real counts where providers report them.
              const usage = { input: 0, output: 0 };
              let totalCost = 0;
              const addUsage = (next) => {
                usage.input += next?.input ?? 0;
                usage.output += next?.output ?? 0;
              };
              const searchKeys = { tavily: keys.tavily, brave: keys.brave };

              let sources = [];
              const runWebSearch = usesWebSearch(focusMode);
              if (runWebSearch) {
                const deep = focusMode === "deep";
                send("step", {
                  text: deep
                    ? `Researching “${query.slice(0, 56)}” from several angles`
                    : `Searching the web for “${query.slice(0, 64)}”`,
                });

                const searchQuery = shield ? shield.mask(query) : query;
                let queries = [searchQuery];
                if (deep) {
                  let planned = [];
                  try {
                    const planner = routeModel(models, keys, "chat")?.model ?? model;
                    const planPrompt = buildDeepQueriesPrompt(searchQuery);
                    const pUsage = { input: 0, output: 0 };
                    const planRaw = await streamModel({
                      provider: planner.provider,
                      apiKey: keys[planner.provider],
                      apiModel: planner.apiModel,
                      system: planPrompt.system,
                      turns: [{ role: "user", content: planPrompt.user }],
                      onDelta: () => {},
                      onUsage: (next) => {
                        pUsage.input += next?.input ?? 0;
                        pUsage.output += next?.output ?? 0;
                      },
                    });
                    const pIn = pUsage.input || Math.ceil(planPrompt.user.length / 4);
                    const pOut = pUsage.output || Math.max(1, Math.round(planRaw.length / 4));
                    usage.input += pIn;
                    usage.output += pOut;
                    totalCost += costOf(planner, pIn, pOut);
                    planned = planRaw
                      .split("\n")
                      .map((line) => line.replace(/^[\s\-*\d.)"']+/, "").replace(/["']+$/, "").trim())
                      .filter((line) => line.length > 3)
                      .slice(0, 4);
                  } catch {
                    planned = [];
                  }
                  queries =
                    planned.length >= 2
                      ? planned.map((q) => (shield ? shield.mask(q) : q))
                      : [searchQuery, `${searchQuery} latest data and statistics`, `${searchQuery} expert analysis criticism`];
                }
                const found = unique((await Promise.all(queries.map((q) => searchWeb(q, focusMode, searchKeys)))).flat());

                if (found.length) {
                  const take = deep ? 10 : 4;
                  send("step", { text: `Reading ${Math.min(found.length, take)} of ${found.length} sources` });
                  sources = await readPages(found, take);
                } else {
                  send("step", { text: "No live results — answering from model knowledge" });
                }
              }

              const allSources = [...assetCitations, ...projectCitations, ...sources];
              if (allSources.length) {
                send(
                  "sources",
                  allSources.map(({ content: _content, ...rest }) => rest),
                );
              }

              const { system, sourceBlock } = buildPrompt({
                focusMode,
                sources,
                attached: texts,
                persona: agent ? { name: agent.name, instructions: agent.instructions } : null,
                skills: skillBlock,
              });
              const userPrompt = runWebSearch ? `QUESTION: ${query}` : query;
              const rawUserContent = [projectBlock, assetBlock, attachBlock, sourceBlock, userPrompt]
                .filter(Boolean)
                .join("\n\n---\n\n");
              const userContent = shield ? shield.mask(rawUserContent) : rawUserContent;
              if (shield && shield.total()) {
                send("step", {
                  text: `Shield masked ${shield.total()} identifier${shield.total() === 1 ? "" : "s"} before sending`,
                });
              }
              const turns = [...safeHistory, { role: "user", content: userContent, files }];

              let raw;
              let answeredBy = model;
              if (focusMode === "swarm") {
                const team = swarmModels(models, keys, model);
                send("step", {
                  text: `Consulting ${team.length} model${team.length === 1 ? "" : "s"} in parallel`,
                });
                const worker = buildWorkerPrompt({ focusMode, sources });

                const settled = await Promise.all(
                  team.map(async (member) => {
                    try {
                      const wUsage = { input: 0, output: 0 };
                      const answer = await streamModel({
                        provider: member.provider,
                        apiKey: keys[member.provider],
                        apiModel: member.apiModel,
                        system: worker.system,
                        turns: turns.map((turn) =>
                          FILE_PROVIDERS.includes(member.provider) ? turn : { ...turn, files: [] },
                        ),
                        onDelta: () => {},
                        onUsage: (next) => {
                          wUsage.input += next?.input ?? 0;
                          wUsage.output += next?.output ?? 0;
                        },
                      });
                      const wIn = wUsage.input || Math.ceil(userContent.length / 4);
                      const wOut = wUsage.output || Math.max(1, Math.round(answer.length / 4));
                      usage.input += wIn;
                      usage.output += wOut;
                      totalCost += costOf(member, wIn, wOut);
                      send("step", { text: `${member.name} finished` });
                      return { label: member.name, answer };
                    } catch {
                      return null;
                    }
                  }),
                );

                const answers = settled.filter(Boolean);
                if (!answers.length) throw new Error("Every model in the swarm failed. Check your keys and try again.");

                send("step", { text: `Merging ${answers.length} answers with ${model.name}` });
                const synth = buildSynthesisPrompt({ sources, answers });
                const rawSynthContent = [
                  projectBlock,
                  assetBlock,
                  attachBlock,
                  synth.sourceBlock,
                  synth.answersBlock,
                  `QUESTION: ${query}`,
                ]
                  .filter(Boolean)
                  .join("\n\n---\n\n");
                const synthContent = shield ? shield.mask(rawSynthContent) : rawSynthContent;
                const sUsage = { input: 0, output: 0 };
                const merged = await streamWithFailover({
                  models,
                  keys,
                  model,
                  system: synth.system,
                  turns: [
                    ...safeHistory,
                    {
                      role: "user",
                      content: synthContent,
                      files,
                    },
                  ],
                  onDelta: shield ? () => {} : (delta) => send("delta", { delta }),
                  onUsage: (next) => {
                    sUsage.input += next?.input ?? 0;
                    sUsage.output += next?.output ?? 0;
                  },
                  onNotice: (text) => send("step", { text }),
                  auto: wantsAuto,
                });
                raw = merged.text;
                answeredBy = merged.model;
                const sIn = sUsage.input || Math.ceil(synthContent.length / 4);
                const sOut = sUsage.output || Math.max(1, Math.round(raw.length / 4));
                usage.input += sIn;
                usage.output += sOut;
                totalCost += costOf(answeredBy, sIn, sOut);
              } else {
                send("step", {
                  text: runWebSearch ? `Writing the answer with ${model.name}` : `${model.name} is replying…`,
                });
                const mUsage = { input: 0, output: 0 };
                const run = await streamWithFailover({
                  models,
                  keys,
                  model,
                  system,
                  turns,
                  onDelta: shield ? () => {} : (delta) => send("delta", { delta }),
                  onUsage: (next) => {
                    mUsage.input += next?.input ?? 0;
                    mUsage.output += next?.output ?? 0;
                  },
                  onNotice: (text) => send("step", { text }),
                  auto: wantsAuto,
                });
                raw = run.text;
                answeredBy = run.model;
                const mIn = mUsage.input || runEstimate.inputTokens;
                const mOut = mUsage.output || Math.max(1, Math.round(raw.length / 4));
                usage.input += mIn;
                usage.output += mOut;
                totalCost += costOf(answeredBy, mIn, mOut);
              }

              const { text, followUps } = splitFollowUps(raw);
              const finalText = shield ? shield.restore(text) : text;
              const finalFollowUps = shield ? followUps.map((item) => shield.restore(item)) : followUps;
              const tokensIn = usage.input || runEstimate.inputTokens;
              const tokensOut = usage.output || Math.max(1, Math.round(finalText.length / 4));
              const cost = totalCost;
              const saved = await base44.entities.Message.create({
                thread_id: thread.id,
                role: "assistant",
                content: finalText,
                sources: allSources.map(({ content: _content, ...rest }) => rest),
                follow_ups: finalFollowUps,
                model_id: answeredBy.id,
                model_name: answeredBy.name,
                focus_mode: focusMode,
                tokens_in: tokensIn,
                tokens_out: tokensOut,
                cost,
                routing_reason: routingReason ?? "",
              });
              await base44.entities.Thread.update(thread.id, {
                preview: finalText.slice(0, 140),
                model_id: model.id,
                focus_mode: focusMode,
                auto_route: wantsAuto,
                message_count: (thread.message_count ?? 0) + 2,
                ...(agent ? { agent_id: agent.id } : {}),
                ...(project ? { project_id: project.id } : {}),
              });

              await logUsage(base44, {
                model: answeredBy,
                mode: focusMode,
                label: query.slice(0, 120),
                inputTokens: tokensIn,
                outputTokens: tokensOut,
                cost,
              });

              const updatedThread = {
                id: thread.id,
                title: thread.title,
                preview: finalText.slice(0, 140),
                model_id: model.id,
                focus_mode: focusMode,
                auto_route: wantsAuto,
                agent_id: agent?.id ?? thread.agent_id ?? null,
                project_id: project?.id ?? thread.project_id ?? null,
                created_date: thread.created_date,
                updated_date: new Date().toISOString(),
              };

              send("done", {
                text: finalText,
                followUps: finalFollowUps,
                threadId: thread.id,
                userMessageId: userMsg.id,
                messageId: saved.id,
                model_id: answeredBy.id,
                model_name: answeredBy.name,
                tokens: { in: tokensIn, out: tokensOut },
                cost,
                routingReason,
                thread: updatedThread,
              });
            } catch (error) {
              send("error", { message: error?.message || "Something went wrong. Try again." });
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          },
        });
      },
    },
  },
});