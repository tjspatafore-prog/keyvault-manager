const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#x27;": "'",
  "&#39;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
};

function stripTags(html) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHref(href) {
  try {
    const absolute = href.startsWith("http") ? href : `https:${href}`;
    const url = new URL(absolute);
    const target = url.searchParams.get("uddg");
    if (target) return decodeURIComponent(target);
    return absolute;
  } catch {
    return "";
  }
}

function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function parseDdg(html) {
  const results = [];
  const anchors = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];
  for (const match of anchors) {
    const attrs = match[1];
    if (!/result__a|result-link/.test(attrs)) continue;
    const href = attrs.match(/href="([^"]+)"/)?.[1];
    if (!href) continue;
    const url = decodeHref(href);
    const title = stripTags(match[2]);
    if (!url.startsWith("http") || !title) continue;
    results.push({ title, url, domain: domainOf(url), snippet: "" });
  }

  const snippets = [...html.matchAll(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].map((m) =>
    stripTags(m[1]),
  );
  const liteSnippets = [...html.matchAll(/class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/g)].map((m) =>
    stripTags(m[1]),
  );
  const pool = snippets.length ? snippets : liteSnippets;

  const seen = new Set();
  return results
    .filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return true;
    })
    .map((r, i) => ({ ...r, snippet: pool[i] ?? "" }));
}

async function ddgPost(query) {
  try {
    const res = await fetch("https://html.duckduckgo.com/html/", {
      method: "POST",
      headers: {
        "User-Agent": UA,
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept-Language": "en-US,en;q=0.9",
      },
      body: new URLSearchParams({ q: query, kl: "us-en" }).toString(),
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return [];
    return parseDdg(await res.text());
  } catch {
    return [];
  }
}

async function ddgLite(query) {
  try {
    const res = await fetch(`https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return [];
    return parseDdg(await res.text());
  } catch {
    return [];
  }
}

async function tavilySearch(query, apiKey, deep = false) {
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: deep ? "advanced" : "basic",
        max_results: 7,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    return (data?.results ?? [])
      .filter((item) => item?.url && item?.title)
      .map((item) => ({
        title: item.title,
        url: item.url,
        domain: domainOf(item.url),
        snippet: String(item.content ?? "").slice(0, 320),
        ...(item.raw_content || item.content
          ? { content: String(item.raw_content || item.content).slice(0, 3500) }
          : {}),
      }));
  } catch {
    return [];
  }
}

async function braveSearch(query, apiKey) {
  try {
    const res = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=7`, {
      headers: { "X-Subscription-Token": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    return (data?.web?.results ?? [])
      .filter((item) => item?.url && item?.title)
      .map((item) => ({
        title: item.title,
        url: item.url,
        domain: domainOf(item.url),
        snippet: String(item.description ?? "").slice(0, 320),
      }));
  } catch {
    return [];
  }
}

export async function searchWeb(query, mode = "web", searchKeys = {}) {
  const scoped =
    mode === "academic"
      ? `${query} (site:arxiv.org OR site:nih.gov OR site:nature.com OR site:pubmed.ncbi.nlm.nih.gov OR filetype:pdf)`
      : query;

  if (searchKeys?.tavily) {
    const tavily = await tavilySearch(scoped, searchKeys.tavily, mode === "deep");
    if (tavily.length) return tavily.slice(0, 7);
  }
  if (searchKeys?.brave) {
    const brave = await braveSearch(scoped, searchKeys.brave);
    if (brave.length) return brave.slice(0, 7);
  }

  let results = await ddgPost(scoped);
  if (!results.length) results = await ddgLite(scoped);
  if (!results.length && scoped !== query) results = await ddgPost(query);
  return results.slice(0, 7);
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<\/(p|div|section|article|li|h[1-6]|tr|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

export async function readPages(sources, limit = 4) {
  const chosen = sources.slice(0, limit);
  const enriched = await Promise.all(
    chosen.map(async (source) => {
      try {
        const res = await fetch(source.url, {
          headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return source;
        const type = res.headers.get("content-type") ?? "";
        if (!type.includes("html") && !type.includes("text")) return source;
        const text = htmlToText(await res.text());
        if (source.content && source.content.length >= 400 && text.length < source.content.length) {
          return source;
        }
        return { ...source, content: text.slice(0, 3500) };
      } catch {
        return source;
      }
    }),
  );
  return enriched;
}