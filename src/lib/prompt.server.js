const CITATION_RULES = `Citation rules:
- Every factual claim taken from the sources must carry a citation marker like [1] or [2] directly after the sentence, using the SOURCE numbers given to you.
- Never invent a source number that was not provided. If you did not use a source, do not cite one.
- Do not list the sources yourself at the end; the app renders them separately.`;

const SHAPE_RULES = `Formatting:
- Answer in GitHub-flavoured markdown, starting straight with the answer (no "Sure" or restating the question).
- Open with one or two sentences that answer the question directly, then a short "## Key points" list, then detail sections with "##" headings if the topic needs them.
- Keep it tight: aim for 150-350 words unless the question genuinely needs more.
- End with a section titled exactly "### Related" containing 3 to 4 markdown bullets, each a self-contained follow-up question under 12 words, no numbering, no links.`;

export function buildPrompt({ focusMode, sources }) {
  const withSources = focusMode !== "writing" && sources.length > 0;

  const system = [
    "You are a careful research assistant that answers questions for a curious reader.",
    withSources
      ? "You are given web sources retrieved for this question. Ground your answer in them, and prefer their facts and figures over your own memory."
      : "No web sources are available for this question, so answer from your own knowledge and say so plainly when something may be outdated.",
    CITATION_RULES,
    SHAPE_RULES,
  ].join("\n\n");

  let sourceBlock = "";
  if (withSources) {
    sourceBlock = sources
      .map((source, index) => {
        const excerpt = source.content || source.snippet || "";
        return `SOURCE [${index + 1}] — ${source.title} (${source.domain})\nURL: ${source.url}\nExcerpt: ${excerpt}`;
      })
      .join("\n\n");
  }

  return { system, sourceBlock };
}

export function splitFollowUps(text) {
  const marker = /(?:^|\n)#{2,3}\s*(?:related|related questions|follow[- ]?ups?)\s*\n/i;
  const match = text.match(marker);
  if (!match) return { text: text.trim(), followUps: [] };

  const start = (match.index ?? 0) + (match[0].startsWith("\n") ? 1 : 0);
  const head = text.slice(0, start);
  const tail = text.slice(start + match[0].length);

  const followUps = tail
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^[-*]\s+/.test(line))
    .map((line) =>
      line
        .replace(/^[-*]\s+/, "")
        .replace(/\*\*/g, "")
        .replace(/^\[|\]$/g, "")
        .trim(),
    )
    .filter(Boolean)
    .slice(0, 4);

  return { text: head.trim(), followUps };
}