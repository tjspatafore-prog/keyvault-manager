import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Trash2 } from "lucide-react";
import { deleteProjectDocument } from "@/lib/server-fns";

export default function DocumentList({ files = [], readOnly = false }) {
  const remove = useServerFn(deleteProjectDocument);
  const router = useRouter();

  if (!files.length) {
    return (
      <p className="py-3 text-[12.5px] leading-relaxed text-muted-foreground">
        No documents yet. Everything you add here becomes searchable context for this project's chats.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border/60">
      {files.map((file) => (
        <li key={file.id} className="group flex items-center gap-2.5 py-2">
          <FileText className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground">{file.name}</span>
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
            {file.chunk_count ?? 0} passage{file.chunk_count === 1 ? "" : "s"}
          </span>
          {readOnly ? null : (
            <button
              type="button"
              aria-label={`Delete ${file.name}`}
              onClick={async () => {
                await remove({ data: { id: file.id } });
                router.invalidate();
              }}
              className="rounded p-1 text-muted-foreground opacity-0 transition hover:text-destructive focus:opacity-100 group-hover:opacity-100"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}