import { getAccessToken } from "@base44/sdk";

/** Runs the same prompt through two models and returns both answers. */
export async function runArena({ prompt, modelA, modelB }) {
  const token = getAccessToken();
  const response = await fetch("/api/arena", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ prompt, modelA, modelB }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The arena run failed. Try again.");
  return data;
}