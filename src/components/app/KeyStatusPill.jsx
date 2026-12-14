import { Link } from "@tanstack/react-router";
import { PROVIDERS } from "@/lib/models";
import { cn } from "@/lib/utils";

export default function KeyStatusPill({ keys = [], className }) {
  const count = keys.filter((key) => PROVIDERS[key.provider]).length;
  return (
    <Link
      to="/settings"
      className={cn(
        "flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] transition hover:border-primary/30",
        className,
      )}
    >
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          count ? "bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.75)]" : "bg-muted-foreground/60",
        )}
      />
      <span className={count ? "text-foreground/80" : "text-muted-foreground"}>
        {count ? `${count} key${count === 1 ? "" : "s"} active` : "No keys yet"}
      </span>
    </Link>
  );
}