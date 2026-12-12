import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import Markdown from "@/components/app/Markdown";
import SourcesPanel from "@/components/app/SourcesPanel";
import { getShared } from "@/lib/server-fns";

export const Route = createFileRoute("/share/$slug")({
  loader: async ({ params }) => {
    const shared = await getShared({ data: { slug: params.slug } });
    if (!shared) throw notFound();
    return shared;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.question} · BYOK` : "Shared answer · BYOK" },
      { name: "description", content: loaderData?.answer?.slice(0, 150) ?? "A cited answer shared from BYOK." },
    ],
  }),
  component: SharePage,
});

function SharePage() {
  const shared = Route.useLoaderData();

  return (
    <div className="ambient-glow min-h-screen bg-background">
      <header className="mx-auto flex w-full max-w-[840px] items-center justify-between px-5 py-5">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-primary font-mono text-[10px] font-bold text-primary-foreground">
            BY
          </span>
          <span className="font-display text-[13px] font-semibold tracking-tight">BYOK</span>
        </Link>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Shared answer</span>
      </header>

      <main className="mx-auto w-full max-w-[840px] px-5 pb-20">
        <h1 className="font-display text-[1.75rem] font-semibold leading-tight tracking-tight sm:text-[2rem]">
          {shared.question}
        </h1>
        <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
          {shared.model_name || "AI answer"}
        </p>

        <div className="mt-6 rounded-2xl border border-border bg-card/50 p-5">
          <Markdown content={shared.answer} />
          <SourcesPanel sources={shared.sources} />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/40 px-4 py-3">
          <p className="text-[12.5px] text-muted-foreground">
            Cited answers from the live web, with your own API key.
          </p>
          <Button asChild size="sm">
            <Link to="/">Ask your own</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}