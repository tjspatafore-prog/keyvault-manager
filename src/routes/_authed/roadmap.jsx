import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Compass, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import RoadmapPhaseCard from "@/components/app/RoadmapPhaseCard";
import { ALREADY_LIVE, DECISIONS, STAGES, STORAGE_MODES } from "@/lib/roadmap";
import { listRoadmapState, setPhaseStatus } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/roadmap")({
  ssr: false,
  loader: async () => {
    const rows = await listRoadmapState();
    return Object.fromEntries(rows.map((row) => [row.slug, row.status]));
  },
  head: () => ({ meta: [{ title: "Roadmap · BYOK" }] }),
  component: RoadmapPage,
});

function RoadmapPage() {
  const stored = Route.useLoaderData();
  const [statuses, setStatuses] = useState(stored ?? {});

  const statusFor = (slug) => statuses[slug] ?? "planned";

  const changeStatus = async (slug, value) => {
    setStatuses((prev) => ({ ...prev, [slug]: value }));
    try {
      await setPhaseStatus({ data: { slug, status: value } });
    } catch {
      setStatuses((prev) => ({ ...prev, [slug]: stored?.[slug] ?? "planned" }));
      toast.error("Could not save that status.");
    }
  };
  const shipped = STAGES.filter((stage) => statusFor(stage.slug) === "shipped").length;

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[900px] px-5 py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Plan</p>
            <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">Roadmap</h1>
            <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">
              Eight phases, each shippable on its own. Daily value, visible privacy, and the powerful path kept
              reachable — in that order, every time.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/60 px-4 py-3 text-right">
            <p className="font-display text-[22px] font-semibold leading-none text-foreground">
              {shipped}
              <span className="text-muted-foreground">/{STAGES.length}</span>
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">shipped</p>
          </div>
        </div>

        <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
          {DECISIONS.map((decision) => (
            <div key={decision.title} className="rounded-xl border border-border bg-card/40 p-3.5">
              <p className="flex items-center gap-1.5 font-display text-[12.5px] font-semibold text-foreground">
                <Compass className="size-3.5 text-primary" />
                {decision.title}
              </p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">{decision.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Phases</p>
          <div className="mt-2 space-y-2">
            {STAGES.map((stage, index) => (
              <RoadmapPhaseCard
                key={stage.slug}
                stage={stage}
                status={statusFor(stage.slug)}
                defaultOpen={index === 0}
                onStatusChange={(value) => changeStatus(stage.slug, value)}
              />
            ))}
          </div>
        </div>

        <div className="mt-7 grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card/40 p-4">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
              <ShieldCheck className="size-3.5" />
              Storage model
            </p>
            <div className="mt-2 space-y-2.5">
              {STORAGE_MODES.map((mode) => (
                <div key={mode.name}>
                  <p className="text-[12.5px] font-medium text-foreground">{mode.name}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{mode.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card/40 p-4">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
              <CheckCircle2 className="size-3.5" />
              Already live
            </p>
            <ul className="mt-2 space-y-1">
              {ALREADY_LIVE.map((item) => (
                <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-foreground/80">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-primary/60" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-border pt-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
              Phase 1 builds on this base; nothing below replaces it.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}