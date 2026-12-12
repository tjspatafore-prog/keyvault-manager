import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";
import CitationPill from "./CitationPill";

const flatten = (node) => {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flatten).join("");
  if (node?.props?.children) return flatten(node.props.children);
  return "";
};

function withCitations(children, onCite, activeCite) {
  const out = [];
  let key = 0;
  const push = (node) => {
    out.push(node);
  };

  const walk = (child) => {
    if (typeof child === "string") {
      const regex = /\[(\d{1,2})\]/g;
      let last = 0;
      let match;
      while ((match = regex.exec(child))) {
        if (match.index > last) push(child.slice(last, match.index));
        const n = Number(match[1]);
        push(<CitationPill key={`cite-${key++}`} n={n} onCite={onCite} active={activeCite === n} />);
        last = match.index + match[0].length;
      }
      if (last < child.length) push(child.slice(last));
      return;
    }
    if (Array.isArray(child)) {
      child.forEach(walk);
      return;
    }
    push(child);
  };

  walk(children);
  return out;
}

function CodeBlock({ children }) {
  const [copied, setCopied] = useState(false);
  const text = flatten(children);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="group relative mb-4">
      <button
        type="button"
        onClick={copy}
        className="absolute right-2 top-2 rounded-md border border-border bg-card/90 px-1.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground opacity-0 transition hover:text-primary group-hover:opacity-100"
      >
        {copied ? "copied" : "copy"}
      </button>
      <pre className="scrollbar-slim overflow-x-auto rounded-xl border border-border bg-[hsl(230_25%_4%)] p-4 font-mono text-[12.5px] leading-relaxed">
        {children}
      </pre>
    </div>
  );
}

export default function Markdown({ content, onCite, activeCite }) {
  const wrap = (children) => withCitations(children, onCite, activeCite);

  return (
    <div className="text-[15px] leading-[1.75] text-foreground/90">
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="mb-3.5 last:mb-0">{wrap(children)}</p>,
          li: ({ children }) => <li className="mb-1.5">{wrap(children)}</li>,
          h1: ({ children }) => (
            <h2 className="mb-2 mt-5 font-display text-[1.25rem] font-semibold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2 mt-5 font-display text-[1.25rem] font-semibold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1.5 mt-4 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
              {children}
            </h3>
          ),
          ul: ({ children }) => <ul className="mb-3.5 list-disc space-y-1 pl-5 marker:text-primary/60">{children}</ul>,
          ol: ({ children }) => <ol className="mb-3.5 list-decimal space-y-1 pl-5 marker:text-primary/60">{children}</ol>,
          strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
          blockquote: ({ children }) => (
            <blockquote className="mb-3.5 border-l-2 border-primary/40 pl-3 text-muted-foreground">{children}</blockquote>
          ),
          hr: () => <hr className="my-5 border-border" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
            >
              {children}
            </a>
          ),
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          code: ({ className, children }) => (
            <code
              className={cn(
                "font-mono",
                className
                  ? "text-[12.5px] text-foreground/90"
                  : "rounded bg-secondary/60 px-1.5 py-0.5 text-[12.5px] text-primary/90",
              )}
            >
              {children}
            </code>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}