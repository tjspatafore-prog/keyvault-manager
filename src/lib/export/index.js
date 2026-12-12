import { saveBlob, slug } from "./download";
import { exportDocx } from "./docx";
import { exportPdf } from "./pdf";
import { exportPptx } from "./pptx";
import { exportXlsx } from "./xlsx";

export const FORMATS = [
  { id: "pdf", label: "PDF", hint: "Print-ready document" },
  { id: "docx", label: "Word", hint: "Editable .docx" },
  { id: "pptx", label: "PowerPoint", hint: "Slide deck" },
  { id: "xlsx", label: "Excel", hint: "Sections and tables" },
  { id: "md", label: "Markdown", hint: "Plain text" },
];

export async function exportAsset(format, { title, markdown, sources = [] }) {
  const name = title || "Untitled";
  const asset = { title: name, markdown: markdown ?? "", sources };

  if (format === "pdf") return exportPdf(asset);
  if (format === "docx") return exportDocx(asset);
  if (format === "pptx") return exportPptx(asset);
  if (format === "xlsx") return exportXlsx(asset);

  if (format === "md") {
    const blob = new Blob([`# ${name}\n\n${asset.markdown}`], { type: "text/markdown;charset=utf-8" });
    saveBlob(blob, `${slug(name)}.md`);
    return;
  }

  throw new Error("Unknown export format.");
}