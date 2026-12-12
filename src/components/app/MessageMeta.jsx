import { formatUsd } from "@/lib/cost";

const tokens = (value) => {
  if (typeof value !== "number") return null;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
};

/** What one answer cost: model, tokens, dollars, and why the router chose it. */
export default function MessageMeta({ message }) {
  const parts = [];
  if (message.model_name) parts.push(message.model_name);

  const tin = tokens(message.tokens_in);
  const tout = tokens(message.tokens_out);
  if (tin || tout) parts.push(`${tin ?? "?"} in / ${tout ?? "?"} out`);
  if (typeof message.cost === "number") parts.push(`~${formatUsd(message.cost)}`);

  if (!parts.length) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-border/60 pt-2 font-mono text-[10px] text-muted-foreground">
      {parts.map((part, index) => (
        <span key={`${part}-${index}`} className="flex items-center gap-2.5">
          {index > 0 ? <span className="size-0.5 rounded-full bg-border" /> : null}
          {part}
        </span>
      ))}
      {message.routing_reason ? <span className="text-primary/80">{message.routing_reason}</span> : null}
    </div>
  );
}