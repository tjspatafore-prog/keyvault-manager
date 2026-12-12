// Ranking helpers for the "find everything" search.

export const termsOf = (query) =>
  String(query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 1)
    .slice(0, 8);

export const scoreOf = (text, terms) => {
  const haystack = String(text ?? "").toLowerCase();
  if (!haystack) return 0;
  let score = 0;
  for (const term of terms) {
    const at = haystack.indexOf(term);
    if (at === -1) continue;
    score += 1;
    if (at < 160) score += 0.5;
  }
  return score;
};

export const snippetOf = (text, query, span = 190) => {
  const source = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!source) return "";
  const at = source.toLowerCase().indexOf(String(query ?? "").toLowerCase());
  if (at === -1) return source.length > span ? `${source.slice(0, span)}…` : source;
  const start = Math.max(0, at - Math.floor(span / 3));
  const slice = source.slice(start, start + span);
  return `${start > 0 ? "…" : ""}${slice}${start + span < source.length ? "…" : ""}`;
};