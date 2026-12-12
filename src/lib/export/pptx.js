import { parseBlocks, splitSections } from "./parse";
import { slug } from "./download";

const MAX_BULLETS = 5;
const MAX_BULLET_CHARS = 230;

const clip = (text) =>
  text.length > MAX_BULLET_CHARS ? `${text.slice(0, MAX_BULLET_CHARS).trimEnd()}…` : text;

const bulletsOf = (blocks) => {
  const bullets = [];
  for (const block of blocks) {
    if (block.type === "p" || block.type === "quote") bullets.push(clip(block.text));
    else if (block.type === "list") block.items.forEach((item) => bullets.push(clip(item)));
    else if (block.type === "table") block.rows.slice(1).forEach((row) => bullets.push(clip(row.join(" · "))));
  }
  return bullets.filter(Boolean);
};

const chunk = (items, size) => {
  const out = [];
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size));
  return out;
};

export async function exportPptx({ title, markdown, sources = [] }) {
  const mod = await import("pptxgenjs");
  const PptxGenJS = mod.default ?? mod;
  const deck = new PptxGenJS();
  deck.layout = "LAYOUT_16x9";
  deck.author = "KeyVault Manager";
  deck.title = title || "Export";

  const cover = deck.addSlide();
  cover.background = { color: "120F0C" };
  cover.addShape("rect", { x: 0, y: 0, w: 0.16, h: 5.63, fill: { color: "D9704A" } });
  cover.addText(title || "Untitled", {
    x: 0.7,
    y: 1.9,
    w: 8.6,
    h: 1.5,
    fontSize: 34,
    bold: true,
    color: "F6F1EA",
    fontFace: "Arial",
    valign: "middle",
  });
  cover.addText(new Date().toLocaleDateString("en-US"), {
    x: 0.72,
    y: 3.35,
    w: 6,
    h: 0.4,
    fontSize: 13,
    color: "B9AFA2",
    fontFace: "Arial",
  });

  const sections = splitSections(parseBlocks(markdown));
  const slides = sections.flatMap((section) => {
    const bullets = bulletsOf(section.blocks);
    if (!bullets.length) return [];
    return chunk(bullets, MAX_BULLETS).map((group, index) => ({
      title: section.title ?? title ?? "Overview",
      index,
      group,
    }));
  });

  slides.forEach((slide, order) => {
    const page = deck.addSlide();
    page.background = { color: "FFFFFF" };
    page.addShape("rect", { x: 0, y: 0, w: 10, h: 0.12, fill: { color: "D9704A" } });
    page.addText(slide.index ? `${slide.title} (cont.)` : slide.title, {
      x: 0.6,
      y: 0.45,
      w: 8.8,
      h: 0.9,
      fontSize: 24,
      bold: true,
      color: "120F0C",
      fontFace: "Arial",
    });
    page.addText(
      slide.group.map((text) => ({ text, options: { bullet: true, breakLine: true } })),
      {
        x: 0.7,
        y: 1.55,
        w: 8.6,
        h: 3.5,
        fontSize: 14,
        color: "374151",
        fontFace: "Arial",
        lineSpacingMultiple: 1.25,
        valign: "top",
      },
    );
    page.addText(`${order + 1}`, {
      x: 9.1,
      y: 5.0,
      w: 0.4,
      h: 0.3,
      fontSize: 10,
      color: "9CA3AF",
      align: "right",
      fontFace: "Arial",
    });
  });

  if (sources.length) {
    const page = deck.addSlide();
    page.background = { color: "FFFFFF" };
    page.addText("Sources", {
      x: 0.6,
      y: 0.45,
      w: 8.8,
      h: 0.8,
      fontSize: 24,
      bold: true,
      color: "120F0C",
      fontFace: "Arial",
    });
    page.addText(
      sources.slice(0, 8).map((source, index) => ({
        text: `[${index + 1}] ${source.title || source.domain || source.url}`,
        options: { bullet: true, breakLine: true },
      })),
      {
        x: 0.7,
        y: 1.4,
        w: 8.6,
        h: 3.6,
        fontSize: 12,
        color: "374151",
        fontFace: "Arial",
        lineSpacingMultiple: 1.2,
        valign: "top",
      },
    );
  }

  await deck.writeFile({ fileName: `${slug(title)}.pptx` });
}