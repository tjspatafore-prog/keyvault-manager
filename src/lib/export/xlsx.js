import { parseBlocks } from "./parse";
import { slug } from "./download";

export async function exportXlsx({ title, markdown, sources = [] }) {
  const mod = await import("xlsx");
  const XLSX = mod.default ?? mod;

  const blocks = parseBlocks(markdown);
  const rows = [["Section", "Type", "Content"]];

  for (const block of blocks) {
    if (block.type === "h") rows.push([block.text, `Heading ${block.level}`, ""]);
    else if (block.type === "p") rows.push(["", "Paragraph", block.text]);
    else if (block.type === "quote") rows.push(["", "Quote", block.text]);
    else if (block.type === "code") rows.push(["", "Code", block.text.trim()]);
    else if (block.type === "list") {
      block.items.forEach((item) =>
        rows.push(["", block.kind === "ol" ? "Numbered item" : "Bullet", item]),
      );
    } else if (block.type === "table") {
      block.rows.forEach((row, index) =>
        rows.push([index === 0 ? "Table" : "", index === 0 ? "Header" : "Row", row.join(" | ")]),
      );
    }
  }

  const workbook = XLSX.utils.book_new();
  const overview = XLSX.utils.aoa_to_sheet(rows);
  overview["!cols"] = [{ wch: 28 }, { wch: 15 }, { wch: 96 }];
  XLSX.utils.book_append_sheet(workbook, overview, "Content");

  blocks
    .filter((block) => block.type === "table" && block.rows.length)
    .forEach((table, index) => {
      const sheet = XLSX.utils.aoa_to_sheet(table.rows);
      XLSX.utils.book_append_sheet(workbook, sheet, `Table ${index + 1}`.slice(0, 31));
    });

  if (sources.length) {
    const sheet = XLSX.utils.aoa_to_sheet([
      ["#", "Title", "URL"],
      ...sources.map((source, index) => [index + 1, source.title || source.domain || "", source.url ?? ""]),
    ]);
    sheet["!cols"] = [{ wch: 5 }, { wch: 48 }, { wch: 70 }];
    XLSX.utils.book_append_sheet(workbook, sheet, "Sources");
  }

  XLSX.writeFile(workbook, `${slug(title)}.xlsx`);
}