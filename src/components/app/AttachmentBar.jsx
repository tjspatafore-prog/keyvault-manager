import { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const ACCEPT =
  ".txt,.md,.markdown,.csv,.tsv,.json,.jsonl,.html,.htm,.xml,.yml,.yaml,.log,.ini,.toml,.sql,.js,.jsx,.ts,.tsx,.py,.rb,.go,.rs,.java,.c,.h,.cpp,.cs,.sh,.mp3,.m4a,.wav,.webm,.ogg,.oga,.flac,.mp4,application/pdf,image/png,image/jpeg,image/webp,image/gif,audio/*";
const MAX_FILES = 5;
const MAX_BYTES = 12 * 1024 * 1024;

export default function AttachmentBar({ files, onChange, disabled }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const add = async (event) => {
    const picked = [...(event.target.files ?? [])];
    event.target.value = "";
    if (!picked.length) return;

    const room = MAX_FILES - files.length;
    if (room <= 0) {
      toast.error(`Up to ${MAX_FILES} files per question.`);
      return;
    }

    setUploading(true);
    const next = [...files];
    for (const file of picked.slice(0, room)) {
      if (file.size > MAX_BYTES) {
        toast.error(`${file.name} is over 12 MB.`);
        continue;
      }
      try {
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
        next.push({ name: file.name, mime: file.type || "", file_uri });
      } catch {
        toast.error(`Could not upload ${file.name}.`);
      }
    }
    setUploading(false);
    onChange(next);
  };

  const remove = (index) => onChange(files.filter((_, i) => i !== index));

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-1.5 pt-1.5">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
        title="Attach a document, image, PDF or audio recording"
        className="flex items-center gap-1 rounded-lg border border-transparent px-1.5 py-1 font-mono text-[11px] text-muted-foreground transition hover:border-border hover:text-foreground disabled:opacity-50"
      >
        {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Paperclip className="size-3.5" />}
        {uploading ? "Uploading" : "Attach"}
      </button>

      {files.map((file, index) => (
        <span
          key={`${file.file_uri}-${index}`}
          className={cn(
            "flex max-w-[220px] items-center gap-1.5 rounded-lg border border-border bg-muted/60 px-2 py-1",
            "font-mono text-[10.5px] text-muted-foreground",
          )}
        >
          <FileText className="size-3 shrink-0" />
          <span className="truncate">{file.name}</span>
          <button
            type="button"
            onClick={() => remove(index)}
            className="shrink-0 text-muted-foreground/70 transition hover:text-foreground"
            aria-label={`Remove ${file.name}`}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        onChange={add}
        className="hidden"
      />
    </div>
  );
}