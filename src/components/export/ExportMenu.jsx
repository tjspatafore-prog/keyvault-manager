import { useState } from "react";
import { ChevronDown, Download, FileDown, FileSpreadsheet, FileText, Loader2, Presentation } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FORMATS, exportAsset } from "@/lib/export";

const ICONS = {
  pdf: FileDown,
  docx: FileText,
  pptx: Presentation,
  xlsx: FileSpreadsheet,
  md: FileText,
};

export default function ExportMenu({ title, markdown, sources = [], disabled = false }) {
  const [busy, setBusy] = useState(null);
  const empty = disabled || !String(markdown ?? "").trim();

  const run = async (format) => {
    setBusy(format);
    try {
      await exportAsset(format, { title, markdown, sources });
      toast.success(`${FORMATS.find((item) => item.id === format).label} exported`);
    } catch (error) {
      toast.error(error?.message || "That export failed. Try another format.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={empty} className="gap-1.5">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
          Export
          <ChevronDown className="size-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
          Take it with you
        </DropdownMenuLabel>
        {FORMATS.map((format) => {
          const Icon = ICONS[format.id] ?? FileText;
          return (
            <DropdownMenuItem
              key={format.id}
              onSelect={() => run(format.id)}
              disabled={Boolean(busy)}
              className="gap-2"
            >
              <Icon className="size-4 text-muted-foreground" />
              <span className="flex-1">{format.label}</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                {format.hint}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}