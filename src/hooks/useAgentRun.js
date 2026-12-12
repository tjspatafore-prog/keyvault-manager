import { useCallback, useState } from "react";
import { getAccessToken } from "@base44/sdk";

/**
 * Runs one agent task against /api/agent-run and keeps its progress in state.
 * Returns true when the run finished and the deliverable was saved.
 */
export function useAgentRun() {
  const [steps, setSteps] = useState([]);
  const [stream, setStream] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const run = useCallback(async ({ agentId, task }) => {
    setSteps([]);
    setStream("");
    setResult(null);
    setError(null);
    setRunning(true);
    let ok = false;

    try {
      const token = getAccessToken();
      const response = await fetch("/api/agent-run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ agentId, task }),
      });

      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.error || "The agent could not start.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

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
          if (event === "step") {
            setSteps((prev) => [...prev, data.text]);
          } else if (event === "delta") {
            setStream((prev) => prev + data.delta);
          } else if (event === "done") {
            setResult(data);
            ok = true;
          } else if (event === "error") {
            throw new Error(data.message);
          }
        }
      }
    } catch (err) {
      setError(err?.message || "Something went wrong. Try again.");
    } finally {
      setRunning(false);
    }

    return ok;
  }, []);

  return { steps, stream, running, error, result, run };
}