/** Runs the same prompt through two models and returns both answers. */
export async function runArena({ prompt, modelA, modelB }) {
  const response = await fetch("/api/arena", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ prompt, modelA, modelB }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The arena run failed. Try again.");
  return data;
}
