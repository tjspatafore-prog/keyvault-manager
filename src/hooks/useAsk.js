import { useCallback, useRef, useState } from "react";
import { getAccessToken } from "@base44/sdk";

/**
 * Runs one question against /api/chat and keeps the streamed answer in state.
 * Returns { ok, threadId } when the run settles.
 */
export function useAsk({ threadId: initialThreadId = null, initialMessages = [] } = {}) {
  const [messages, setMessages] = useState(initialMessages);
  const [steps, setSteps] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState(null);
  const threadRef = useRef(initialThreadId);

  const ask = useCallback(async ({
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

    const stamp = Date.now();
    const assistantId = `pending-${stamp}`;
    setMessages((prev) => [
      ...prev,
      { id: `local-user-${stamp}`, role: "user", content: query },
      { id: assistantId, role: "assistant", content: "", sources: [], follow_ups: [] },
    ]);

    let ok = false;
    try {
      const token = getAccessToken();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          query,
          modelId,
          focusMode,
          threadId: threadRef.current,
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
        buffer += decoder.decode(value, { stream: true });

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
            setMessages((prev) =>
              prev.map((message) =>
                message.id === assistantId
                  ? {
                      ...message,
                      id: data.messageId,
                      content: data.text,
                      sources: collected,
                      follow_ups: data.followUps,
                      model_name: data.model_name,
                      tokens_in: data.tokens?.in,
                      tokens_out: data.tokens?.out,
                      cost: data.cost,
                      routing_reason: data.routingReason,
                    }
                  : message,
              ),
            );
            threadRef.current = data.threadId;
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
  }, []);

  return { messages, steps, streaming, error, ask };
}