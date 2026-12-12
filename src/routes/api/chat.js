import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { normalizeModels, PROVIDERS, resolveModel } from "@/lib/models";
import { buildPrompt, splitFollowUps } from "@/lib/prompt.server";
import { streamModel } from "@/lib/providers.server";
import { readPages, searchWeb } from "@/lib/search.server";

const FOCUS_MODES = ["web", "academic", "writing"];

export const Route = createFileRoute("/api/chat")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const body = await request.json().catch(() => ({}));
        const query = String(body.query ?? "").trim().slice(0, 24000);
        const modelId = String(body.modelId ?? "");
        const threadId = body.threadId ? String(body.threadId) : null;
        const focusMode = FOCUS_MODES.includes(body.focusMode) ? body.focusMode : "web";

        if (!query) return Response.json({ error: "Ask a question first." }, { status: 400 });

        const base44 = context.getBase44();
        const catalogPage = await base44.entities.ModelCatalog.list({ limit: 1 }).catch(() => null);
        const catalogRecord = (Array.isArray(catalogPage) ? catalogPage : (catalogPage?.items ?? []))[0];
        const model = resolveModel(normalizeModels(catalogRecord?.models ?? []), modelId);

        const keys = await base44.entities.ProviderKey.filter({ provider: model.provider });
        const apiKey = keys[0]?.api_key;
        if (!apiKey) {
          return Response.json(
            { error: `Add your ${PROVIDERS[model.provider].label} API key in settings, then ask again.` },
            { status: 400 },
          );
        }

        let thread = null;
        let history = [];
        if (threadId) {
          thread = await base44.entities.Thread.get(threadId).catch(() => null);
          if (thread) {
            const result = await base44.entities.Message.filter(
              { thread_id: threadId },
              { sort: "created_date", limit: 40 },
            );
            const messages = Array.isArray(result) ? result : (result?.items ?? []);
            history = messages
              .slice(-16)
              .map((message) => ({ role: message.role, content: message.content }));
          }
        }

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            const send = (event, data) =>
              controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

            try {
              if (!thread) {
                thread = await base44.entities.Thread.create({
                  title: query.slice(0, 70),
                  preview: query.slice(0, 140),
                  model_id: model.id,
                  focus_mode: focusMode,
                  message_count: 0,
                });
              }
              await base44.entities.Message.create({
                thread_id: thread.id,
                role: "user",
                content: query,
                model_id: model.id,
                focus_mode: focusMode,
              });
              send("thread", { threadId: thread.id });

              let sources = [];
              if (focusMode !== "writing") {
                send("step", { text: `Searching the web for “${query.slice(0, 64)}”` });
                const found = await searchWeb(query, focusMode);
                if (found.length) {
                  send("step", { text: `Reading ${Math.min(found.length, 4)} of ${found.length} sources` });
                  sources = await readPages(found, 4);
                  send(
                    "sources",
                    sources.map(({ content: _content, ...rest }) => rest),
                  );
                } else {
                  send("step", { text: "No live results — answering from model knowledge" });
                }
              }

              send("step", { text: `Writing the answer with ${model.name}` });

              const { system, sourceBlock } = buildPrompt({ focusMode, sources });
              const turns = [
                ...history.map((message) => ({ role: message.role, content: message.content })),
                {
                  role: "user",
                  content: sourceBlock ? `${sourceBlock}\n\n---\n\nQUESTION: ${query}` : query,
                },
              ];

              const raw = await streamModel({
                provider: model.provider,
                apiKey,
                apiModel: model.apiModel,
                system,
                turns,
                onDelta: (delta) => send("delta", { delta }),
              });

              const { text, followUps } = splitFollowUps(raw);
              const saved = await base44.entities.Message.create({
                thread_id: thread.id,
                role: "assistant",
                content: text,
                sources: sources.map(({ content: _content, ...rest }) => rest),
                follow_ups: followUps,
                model_id: model.id,
                focus_mode: focusMode,
              });
              await base44.entities.Thread.update(thread.id, {
                preview: text.slice(0, 140),
                model_id: model.id,
                focus_mode: focusMode,
                message_count: (thread.message_count ?? 0) + 2,
              });

              send("done", { text, followUps, threadId: thread.id, messageId: saved.id });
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