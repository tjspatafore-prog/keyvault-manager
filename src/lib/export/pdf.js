import { parseBlocks } from "./parse";
import { saveBlob, slug } from "./download";

export async function exportPdf({ title, markdown, sources = [] }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  const margin = 56;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const width = pageWidth - margin * 2;
  let y = margin;

  const ensure = (needed) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const write = (text, { size = 11, style = "normal", gap = 8, color = "#111827", indent = 0 } = {}) => {
    if (!text) return;
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(color);
    const lines = doc.splitTextToSize(text, width - indent);
    for (const line of lines) {
      ensure(size + 5);
      doc.text(line, margin + indent, y);
      y += size + 5;
    }
    y += gap;
  };

  write(title || "Untitled", { size: 22, style: "bold", gap: 4 });
  write(new Date().toLocaleDateString("en-US"), { size: 9, color: "#6B7280", gap: 18 });

  for (const block of parseBlocks(markdown)) {
    if (block.type === "h") {
      if (block.level === 1) {
        write(block.text, { size: 16, style: "bold", gap: 4, color: "#111827" });
        y += 4;
      } else if (block.level === 2) {
        write(block.text, { size: 13, style: "bold", gap: 4, color: "#111827" });
        y += 2;
      } else {
        write(block.text, { size: 11.5, style: "bold", gap: 2, color: "#374151" });
      }
    } else if (block.type === "p") {
      write(block.text, { gap: 10 });
    } else if (block.type === "quote") {
      write(block.text, { style: "italic", color: "#4B5563", indent: 18, gap: 10 });
    } else if (block.type === "list") {
      block.items.forEach((item, index) => {
        write(`${block.kind === "ol" ? `${index + 1}.` : "•"}  ${item}`, { indent: 12, gap: 5 });
      });
      y += 4;
    } else if (block.type === "code") {
      block.text
        .trim()
        .split("\n")
        .forEach((line) => write(line || " ", { size: 9, color: "#374151", indent: 12, gap: 2 }));
      y += 8;
    } else if (block.type === "table" && block.rows.length) {
      block.rows.forEach((row, rowIndex) => {
        const line = row.join("   ·   ");
        write(line, {
          size: rowIndex === 0 ? 9.5 : 9,
          style: rowIndex === 0 ? "bold" : "normal",
          color: rowIndex === 0 ? "#111827" : "#374151",
          gap: 4,
        });
      });
      y += 8;
    }
  }

  if (sources.length) {
    y += 6;
    write("Sources", { size: 13, style: "bold", gap: 6 });
    sources.forEach((source, index) => {
      write(`[${index + 1}] ${source.title || source.domain || ""} ${source.url ?? ""}`, {
        size: 8.5,
        color: "#6B7280",
        gap: 3,
      });
    });
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor("#9CA3AF");
    doc.text(`${page} / ${pages}`, pageWidth - margin, pageHeight - 24, { align: "right" });
  }

  saveBlob(doc.output("blob"), `${slug(title)}.pdf`);
}