const CITATION_RULES = `Citation rules:
- Every factual claim taken from the sources must carry a citation marker like [1] or [2] directly after the sentence, using the SOURCE numbers given to you.
- Never invent a source number that was not provided. If you did not use a source, do not cite one.
- Do not list the sources yourself at the end; the app renders them separately.`;

const SHAPE_RULES = `Formatting:
- Answer in GitHub-flavoured markdown, starting straight with the answer (no "Sure" or restating the question).
- Open with one or two sentences that answer the question directly, then a short "## Key points" list, then detail sections with "##" headings if the topic needs them.
- Keep it tight: aim for 150-350 words unless the question genuinely needs more.
- End with a section titled exactly "### Related" containing 3 to 4 markdown bullets, each a self-contained follow-up question under 12 words, no numbering, no links.`;

const CHAT_SHAPE_RULES = `Formatting:
- Answer naturally and directly in GitHub-flavoured markdown, matching the depth the message calls for (brief for quick questions or greetings; thorough with clean structure and code blocks for complex requests).
- When the topic invites further exploration, optionally end with a section titled exactly "### Related" containing 2 to 3 short follow-up prompts as markdown bullets (under 12 words each, no numbering, no links). Skip "### Related" for brief greetings, confirmations, or simple one-line answers.`;

const DEEP_SHAPE_RULES = `Formatting:
- Write a research brief in GitHub-flavoured markdown, starting straight with the finding (no preamble, no restating the question).
- Open with a three or four sentence summary of what the evidence says, then "## What the sources show", "## Detail", "## Where they disagree" (only when they do) and "## Open questions".
- Use as much room as the question deserves, up to about 1500 words. Add a markdown table whenever you compare options, figures or dates.
- End with a section titled exactly "### Related" containing 3 to 4 markdown bullets, each a follow-up question under 12 words, no numbering, no links.`;

function sourceBlockFor(sources, withSources) {
  if (!withSources) return "";
  return sources
    .map((source, index) => {
      const excerpt = source.content || source.snippet || "";
      return `SOURCE [${index + 1}] — ${source.title} (${source.domain})\nURL: ${source.url}\nExcerpt: ${excerpt}`;
    })
    .join("\n\n");
}

export function buildPrompt({ focusMode, sources, attached = [], persona = null, skills = "" }) {
  const isChat = focusMode === "chat" || focusMode === "writing";
  const deep = focusMode === "deep";
  const withSources = !isChat && sources.length > 0;

  const attachedLine = attached.length
    ? `The user attached ${attached.length === 1 ? "a file" : `${attached.length} files`} (${attached
        .map((file) => file.name)
        .join(", ")}). Their contents appear before the message; treat them as primary evidence for anything about the user's own material.`
    : "";

  const system = isChat
    ? [
        persona
          ? `You are ${persona.name}. ${persona.instructions}\n\nStay in that role throughout the conversation.`
          : "You are a helpful, capable AI assistant.",
        attachedLine,
        skills,
        CHAT_SHAPE_RULES,
      ]
        .filter(Boolean)
        .join("\n\n")
    : [
        persona
          ? `You are ${persona.name}. ${persona.instructions}\n\nStay in that role for every answer.`
          : "You are a careful research assistant that answers questions for a curious reader.",
        withSources
          ? "You are given web sources retrieved for this question. Ground your answer in them, and prefer their facts and figures over your own memory."
          : "No web sources are available for this question, so answer from your own knowledge and say so plainly when something may be outdated.",
        attachedLine,
        skills,
        CITATION_RULES,
        deep ? DEEP_SHAPE_RULES : SHAPE_RULES,
      ]
        .filter(Boolean)
        .join("\n\n");

  return { system, sourceBlock: sourceBlockFor(sources, withSources) };
}

/** One independent member of a swarm: short, self-contained, no follow-up list. */
export function buildWorkerPrompt({ focusMode, sources }) {
  const withSources = focusMode !== "chat" && focusMode !== "writing" && sources.length > 0;
  const system = [
    "You are one of several expert models answering the same question independently. Work alone, from your own reasoning.",
    withSources
      ? "Use the web sources below and cite them as [1], [2] …"
      : "Answer directly from your own knowledge and reasoning.",
    withSources ? CITATION_RULES : "",
    "Answer in at most 350 words of plain markdown. Start straight with the answer, take a clear position, and add no 'Related' section.",
  ]
    .filter(Boolean)
    .join("\n\n");

  return { system, sourceBlock: sourceBlockFor(sources, withSources) };
}

/** The lead answer that merges the swarm's independent attempts. */
export function buildSynthesisPrompt({ sources, answers }) {
  const withSources = sources.length > 0;
  const system = [
    "You are the lead assistant. Several models answered the same message independently, and you receive their answers.",
    "Produce one definitive answer: keep what is correct and well supported, resolve disagreements explicitly by saying which reading the evidence favours, and drop anything unsupported or contradictory.",
    withSources
      ? "You also have the web sources; cite them with [1], [2] … as usual."
      : "Answer directly from the responses and your own knowledge.",
    withSources ? CITATION_RULES : "",
    withSources ? SHAPE_RULES : CHAT_SHAPE_RULES,
  ]
    .filter(Boolean)
    .join("\n\n");

  const answersBlock = answers
    .map((answer, index) => `ANSWER ${index + 1} (${answer.label}):\n${answer.answer}`)
    .join("\n\n");

  return { system, sourceBlock: sourceBlockFor(sources, withSources), answersBlock };
}

/** Plans 3-4 distinct search queries for Deep Research. */
export function buildDeepQueriesPrompt(query) {
  const system = [
    "You are a research planner breaking a question into web searches.",
    "Reply with 3 to 4 distinct, focused web search queries (one per line), covering core facts, recent data/statistics, and counterarguments or limitations.",
    "No numbering, no bullets, no quotes around lines, no commentary.",
  ].join("\n\n");
  return { system, user: `QUESTION: ${query}` };
}

/** The three planning angles an autonomous agent outlines before it executes. */
export function buildPlanPrompt({ agent, task, useWeb = false }) {
  const system = [
    `You are ${agent.name}. ${agent.instructions}`,
    useWeb
      ? "You are planning a task before doing it. Reply with 3 short lines only, each one a web search query that gathers what you need. No numbering, no bullets, no commentary."
      : "You are planning a task before doing it. Reply with 3 short lines only, each one a concrete step you will take to complete the task using your own knowledge and reasoning. No numbering, no bullets, no commentary.",
  ].join("\n\n");
  return { system, user: `TASK: ${task}` };
}

/** The finished document an autonomous agent hands back. */
export function buildDeliverablePrompt({ agent, task, plan, sources }) {
  const withSources = sources.length > 0;
  const system = [
    `You are ${agent.name}. ${agent.instructions}`,
    "Your work is ready to compile. Produce the final deliverable for the user: complete, self-contained and ready to use, in GitHub-flavoured markdown.",
    "Start with a single '# ' title line, then the content. No preamble, no mention of these instructions, no 'Related questions' section.",
    withSources
      ? "You are given the web sources you gathered. Cite them as [1], [2] … wherever a fact comes from one."
      : "Produce this deliverable directly from your own knowledge and reasoning; flag any time-sensitive assumptions plainly.",
    withSources ? CITATION_RULES : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const planHeading = withSources ? "SEARCH ANGLES YOU USED:" : "PLAN YOU FOLLOWED:";
  const userBlock = [
    `TASK: ${task}`,
    `${planHeading}\n${plan.map((line) => `- ${line}`).join("\n")}`,
    sourceBlockFor(sources, withSources),
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");

  return { system, userBlock };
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