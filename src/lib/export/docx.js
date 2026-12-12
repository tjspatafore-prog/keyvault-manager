import { parseBlocks } from "./parse";
import { saveBlob, slug } from "./download";

export async function exportDocx({ title, markdown, sources = [] }) {
  const {
    AlignmentType,
    Document,
    HeadingLevel,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import("docx");

  const blocks = parseBlocks(markdown);
  const children = [
    new Paragraph({ text: title || "Untitled", heading: HeadingLevel.TITLE }),
    new Paragraph({
      children: [new TextRun({ text: new Date().toLocaleDateString("en-US"), color: "6B7280", size: 20 })],
      spacing: { after: 240 },
    }),
  ];

  const headingFor = (level) =>
    level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;

  for (const block of blocks) {
    if (block.type === "h") {
      children.push(
        new Paragraph({ text: block.text, heading: headingFor(block.level), spacing: { before: 260, after: 120 } }),
      );
    } else if (block.type === "p") {
      children.push(
        new Paragraph({ children: [new TextRun({ text: block.text, size: 22 })], spacing: { after: 160 } }),
      );
    } else if (block.type === "quote") {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: block.text, italics: true, size: 22 })],
          indent: { left: 360 },
          spacing: { after: 160 },
        }),
      );
    } else if (block.type === "list") {
      block.items.forEach((item, index) => {
        if (block.kind === "ol") {
          children.push(
            new Paragraph({ children: [new TextRun({ text: `${index + 1}. ${item}`, size: 22 })], spacing: { after: 80 } }),
          );
        } else {
          children.push(new Paragraph({ text: item, bullet: { level: 0 }, spacing: { after: 80 } }));
        }
      });
    } else if (block.type === "code") {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: block.text.trim(), font: "Courier New", size: 18 })],
          shading: { fill: "F4F4F5" },
          spacing: { before: 120, after: 200 },
        }),
      );
    } else if (block.type === "table" && block.rows.length) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: block.rows.map(
            (row, rowIndex) =>
              new TableRow({
                children: row.map(
                  (cell) =>
                    new TableCell({
                      shading: rowIndex === 0 ? { fill: "F1F5F9" } : undefined,
                      children: [
                        new Paragraph({
                          children: [new TextRun({ text: cell, bold: rowIndex === 0, size: 20 })],
                        }),
                      ],
                    }),
                ),
              }),
          ),
        }),
      );
      children.push(new Paragraph({ text: "", spacing: { after: 200 } }));
    }
  }

  if (sources.length) {
    children.push(
      new Paragraph({ text: "Sources", heading: HeadingLevel.HEADING_2, spacing: { before: 320, after: 120 } }),
    );
    sources.forEach((source, index) => {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `[${index + 1}] ${source.title || source.domain || source.url} `, size: 20 }),
            new TextRun({ text: source.url ?? "", size: 20, color: "6B7280" }),
          ],
          spacing: { after: 80 },
        }),
      );
    });
  }

  children.push(
    new Paragraph({
      children: [new TextRun({ text: "Made with KeyVault Manager", size: 18, color: "9CA3AF" })],
      alignment: AlignmentType.CENTER,
      spacing: { before: 360 },
    }),
  );

  const doc = new Document({ sections: [{ properties: {}, children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, `${slug(title)}.docx`);
}