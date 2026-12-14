import { useCallback, useEffect, useRef, useState } from "react";
import { saveCachedThread } from "@/lib/thread-cache";

/**
 * Runs one question against /api/chat, keeps streamed state, and saves the
 * thread and messages locally so conversations survive serverless cold starts.
 */
export function useAsk({ threadId: initialThreadId = null, initialMessages = [], threadMeta = null } = {}) {
  const [messages, setMessages] = useState(initialMessages);
  const [steps, setSteps] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState(null);
  const threadRef = useRef(initialThreadId);
  const messagesRef = useRef(initialMessages);
  messagesRef.current = messages;

  useEffect(() => {
    threadRef.current = initialThreadId;
    setMessages(initialMessages);
    setSteps([]);
    setError(null);
    setStreaming(false);
  }, [initialThreadId]);

  const ask = useCallback(
    async ({
      query,
      modelId,
      focusMode,
      attachments = [],
      agentId = null,
      projectId = null,
      skillIds = [],
      assetIds = [],
    }) => {
      setError(null);
      setSteps([]);
      setStreaming(true);

      const priorMessages = messagesRef.current.filter((message) => message?.content);
      const clientHistory = priorMessages
        .slice(-16)
        .map(({ role, content }) => ({ role, content: String(content).slice(0, 12000) }));

      const stamp = Date.now();
      const userLocalId = `local-user-${stamp}`;
      const userCreated = new Date(stamp).toISOString();
      const assistantId = `pending-${stamp}`;
      const optimisticUser = {
        id: userLocalId,
        role: "user",
        content: query,
        focus_mode: focusMode,
        created_date: userCreated,
      };
      const optimisticAssistant = {
        id: assistantId,
        role: "assistant",
        content: "",
        sources: [],
        follow_ups: [],
      };
      setMessages([...priorMessages, optimisticUser, optimisticAssistant]);

      let ok = false;
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query,
            modelId,
            focusMode,
            threadId: threadRef.current,
            threadTitle: threadMeta?.title || undefined,
            clientHistory,
            attachments,
            agentId,
            projectId,
            skillIds,
            assetIds,
          }),
        });

        if (!response.ok) {
          const detail = await response.json().catch(() => ({}));
          throw new Error(detail.error || "The request failed. Try again.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let collected = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");

          let split;
          while ((split = buffer.indexOf("\n\n")) !== -1) {
            const block = buffer.slice(0, split);
            buffer = buffer.slice(split + 2);
            const event = block
              .split("\n")
              .find((line) => line.startsWith("event:"))
              ?.slice(6)
              .trim();
            const raw = block
              .split("\n")
              .find((line) => line.startsWith("data:"))
              ?.slice(5)
              .trim();
            if (!event || !raw) continue;

            const data = JSON.parse(raw);
            if (event === "thread") {
              threadRef.current = data.threadId;
            } else if (event === "step") {
              setSteps((prev) => [...prev, data.text]);
            } else if (event === "sources") {
              collected = data;
            } else if (event === "delta") {
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === assistantId ? { ...message, content: message.content + data.delta } : message,
                ),
              );
            } else if (event === "done") {
              const resolvedThreadId = data.threadId || threadRef.current;
              threadRef.current = resolvedThreadId;
              const finalUserMessage = {
                ...optimisticUser,
                id: data.userMessageId || userLocalId,
                thread_id: resolvedThreadId,
              };
              const finalAssistantMessage = {
                id: data.messageId,
                thread_id: resolvedThreadId,
                role: "assistant",
                content: data.text,
                sources: collected,
                follow_ups: data.followUps ?? [],
                model_id: data.model_id ?? modelId,
                model_name: data.model_name,
                focus_mode: focusMode,
                tokens_in: data.tokens?.in,
                tokens_out: data.tokens?.out,
                cost: data.cost,
                routing_reason: data.routingReason,
                created_date: new Date().toISOString(),
              };
              const nextMessages = [...priorMessages, finalUserMessage, finalAssistantMessage];
              setMessages(nextMessages);
              saveCachedThread(
                data.thread ?? {
                  id: resolvedThreadId,
                  title: threadMeta?.title || query.slice(0, 70),
                  preview: data.text.slice(0, 140),
                  model_id: modelId,
                  focus_mode: focusMode,
                  updated_date: new Date().toISOString(),
                },
                nextMessages,
                threadMeta?.parent_title ?? null,
              );
              ok = true;
            } else if (event === "error") {
              throw new Error(data.message);
            }
          }
        }
      } catch (err) {
        setError(err?.message || "Something went wrong. Try again.");
        setMessages((prev) => prev.filter((message) => !(message.id === assistantId && !message.content)));
      } finally {
        setStreaming(false);
        setSteps([]);
      }

      return { ok, threadId: threadRef.current };
    },
    [threadMeta?.parent_title, threadMeta?.title],
  );

  return { messages, steps, streaming, error, ask };
}
