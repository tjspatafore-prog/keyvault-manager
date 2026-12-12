// Turns a markdown answer into flat blocks the exporters can lay out.

const clean = (text) =>
  String(text ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|\s)\*([^*\s][^*]*)\*/g, "$1$2")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/^\s*>\s?/, "")
    .trim();

export function parseBlocks(markdown = "") {
  const lines = String(markdown ?? "").replace(/\r/g, "").split("\n");
  const blocks = [];
  let paragraph = [];
  let list = null;
  let code = null;
  let table = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: "p", text: clean(paragraph.join(" ")) });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push(list);
      list = null;
    }
  };
  const flushTable = () => {
    if (table) {
      blocks.push(table);
      table = null;
    }
  };
  const flushAll = () => {
    flushParagraph();
    flushList();
    flushTable();
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");

    if (code) {
      if (line.trim().startsWith("```")) {
        blocks.push(code);
        code = null;
      } else {
        code.text += `${line}\n`;
      }
      continue;
    }

    if (line.trim().startsWith("```")) {
      flushAll();
      code = { type: "code", text: "" };
      continue;
    }

    if (!line.trim()) {
      flushAll();
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line.trim());
    if (heading) {
      flushAll();
      blocks.push({ type: "h", level: Math.min(3, heading[1].length), text: clean(heading[2]) });
      continue;
    }

    if (line.trim().startsWith("|")) {
      if (/^[\s|:-]+$/.test(line.trim())) continue;
      flushParagraph();
      flushList();
      const cells = line
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => clean(cell));
      if (!table) table = { type: "table", rows: [] };
      table.rows.push(cells);
      continue;
    }

    flushTable();

    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushParagraph();
      const kind = bullet ? "ul" : "ol";
      if (!list || list.kind !== kind) {
        flushList();
        list = { type: "list", kind, items: [] };
      }
      list.items.push(clean((bullet ?? numbered)[1]));
      continue;
    }

    if (/^\s*>/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push({ type: "quote", text: clean(line) });
      continue;
    }

    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushAll();
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  flushAll();
  if (code) blocks.push(code);
  return blocks;
}

/** Groups blocks under their headings — a deck turns each group into a slide. */
export function splitSections(blocks) {
  const sections = [];
  let current = { title: null, blocks: [] };

  for (const block of blocks) {
    if (block.type === "h" && block.level <= 2) {
      if (current.title || current.blocks.length) sections.push(current);
      current = { title: block.text, blocks: [] };
    } else {
      current.blocks.push(block);
    }
  }

  if (current.title || current.blocks.length) sections.push(current);
  return sections;
}

/** The plain-text gist of a markdown answer, for card previews. */
export function excerpt(markdown = "", limit = 200) {
  const text = parseBlocks(markdown)
    .filter((block) => block.type === "p" || block.type === "h")
    .map((block) => block.text)
    .join(" ");
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
}