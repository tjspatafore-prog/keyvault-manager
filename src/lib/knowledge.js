const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "are", "was", "were", "you", "your",
  "what", "when", "which", "how", "why", "who", "not", "but", "all", "can", "its", "into", "about",
  "they", "them", "then", "than", "there", "their", "been", "being", "will", "would", "should",
  "could", "does", "did", "has", "had", "our", "out", "use", "using", "also", "more", "most", "some",
  "such", "only", "other", "over", "very", "just", "like", "make", "made", "many", "much", "one",
  "two", "per", "may", "might", "must", "his", "her", "she", "him", "we", "it", "is", "of", "to",
  "in", "on", "at", "by", "as", "or", "an", "a", "be", "do", "if", "so", "no", "up",
]);

const terms = (text) =>
  (text ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOP.has(word));

/** Split a document into overlapping passages that keep paragraph boundaries. */
export function chunkText(text, { size = 1200, overlap = 180 } = {}) {
  const clean = (text ?? "").replace(/\r\n/g, "\n").trim();
  if (!clean) return [];

  const pieces = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + size);
    if (end < clean.length) {
      const boundary = Math.max(clean.lastIndexOf("\n\n", end), clean.lastIndexOf(". ", end));
      if (boundary > start + size * 0.5) end = boundary + 1;
    }
    const slice = clean.slice(start, end).trim();
    if (slice.length > 40) pieces.push(slice);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return pieces;
}

/** Lexical retrieval: no embeddings, no extra provider cost, works with any key. */
export function rankChunks(query, chunks, limit = 5) {
  const queryTerms = [...new Set(terms(query))];
  if (!queryTerms.length || !chunks?.length) return [];

  return chunks
    .map((chunk) => {
      const text = (chunk.text ?? "").toLowerCase();
      let score = 0;
      for (const term of queryTerms) {
        const hits = text.split(term).length - 1;
        if (hits) score += 1 + Math.log(hits);
      }
      const distinct = queryTerms.filter((term) => text.includes(term)).length;
      score += distinct * 0.6;
      return { ...chunk, score };
    })
    .filter((chunk) => chunk.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function buildKnowledgeBlock(project, ranked = []) {
  if (!project) return "";
  const header = [
    `PROJECT — ${project.name}`,
    project.description ? project.description : null,
    project.instructions ? `PROJECT INSTRUCTIONS: ${project.instructions}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  if (!ranked.length) return header;

  const passages = ranked
    .map((chunk, index) => `[K${index + 1}] from “${chunk.file_name}”\n${chunk.text}`)
    .join("\n\n");

  return `${header}

KNOWLEDGE FROM THIS PROJECT — the passages below come from the user's own documents. When you use one, cite it inline as [K1], [K2] and name the document it came from. If the answer is not in them, say so instead of guessing.

${passages}`;
}

export function buildMemoryBlock(memories = []) {
  const facts = memories.map((memory) => (memory.text ?? "").trim()).filter(Boolean);
  if (!facts.length) return "";
  return `WHAT YOU REMEMBER ABOUT THIS USER — durable context, follow it unless the user corrects it:
${facts.map((fact) => `- ${fact}`).join("\n")}`;
}