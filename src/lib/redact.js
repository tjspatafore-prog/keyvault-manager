// The redaction shield: masks identifiers on the way out, restores them on the way back.

const PATTERNS = [
  { kind: "EMAIL", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { kind: "KEY", re: /\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|xai-[A-Za-z0-9_-]{16,}|tvly-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g },
  { kind: "PHONE", re: /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g },
];

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function createShield(terms = []) {
  const originals = new Map();
  const tokensByValue = new Map();
  const counts = {};

  const swap = (text, pattern, kind, caseInsensitive = false) =>
    text.replace(pattern, (match) => {
      if (/^«[A-Z]+_\d+»$/.test(match)) return match;
      const cacheKey = `${kind}:${caseInsensitive ? match.toLowerCase() : match}`;
      const existing = tokensByValue.get(cacheKey);
      if (existing) return existing;
      counts[kind] = (counts[kind] ?? 0) + 1;
      const token = `«${kind}_${counts[kind]}»`;
      originals.set(token, match);
      tokensByValue.set(cacheKey, token);
      return token;
    });

  const custom = (Array.isArray(terms) ? terms : [])
    .map((term) => String(term ?? "").trim())
    .filter((term) => term.length >= 2)
    .slice(0, 20);

  const mask = (text) => {
    if (!text) return text;
    let out = String(text);
    for (const pattern of PATTERNS) out = swap(out, pattern.re, pattern.kind);
    for (const term of custom) out = swap(out, new RegExp(escape(term), "gi"), "TERM", true);
    return out;
  };

  const restore = (text) => {
    if (!text) return text;
    let out = String(text);
    originals.forEach((original, token) => {
      out = out.split(token).join(original);
    });
    return out;
  };

  const total = () => originals.size;

  return { mask, restore, total };
}