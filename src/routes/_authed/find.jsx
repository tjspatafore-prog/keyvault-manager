import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchAll } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/find")({
  ssr: false,
  validateSearch: (search) => ({ q: typeof search?.q === "string" ? search.q : undefined }),
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: ({ deps }) =>
    deps.q && deps.q.trim().length > 1 ? searchAll({ data: { q: deps.q.trim() } }) : null,
  head: () => ({ meta: [{ title: "Find · BYOK" }] }),
  component: FindPage,
});

const SECTION = "font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground";

function FindPage() {
  const { q } = Route.useSearch();
  const results = Route.useLoaderData();
  const navigate = useNavigate();
  const [value, setValue] = useState(q ?? "");

  const submit = (event) => {
    event.preventDefault();
    const next = value.trim();
    if (next.length < 2) return;
    navigate({ to: "/find", search: { q: next } });
  };

  const total = results
    ? results.threads.length +
      results.messages.length +
      results.deliverables.length +
      results.memories.length +
      results.assets.length
    : 0;

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[820px] px-5 py-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary">Find</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">
          Everything you've saved
        </h1>
        <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">
          One search across conversations, answers, deliverables, memories and assets.
        </p>

        <form onSubmit={submit} className="mt-4 flex gap-2">
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Search for a phrase, a name, a number…"
            className="h-10 text-[13.5px]"
          />
          <Button type="submit" className="h-10 shrink-0 gap-1.5" disabled={value.trim().length < 2}>
            <Search className="size-4" />
            Search
          </Button>
        </form>

        {!results ? (
          <p className="mt-6 text-[12.5px] text-muted-foreground">Type at least two characters to search.</p>
        ) : total === 0 ? (
          <p className="mt-6 text-[12.5px] text-muted-foreground">
            Nothing matched “{results.query}”. Try fewer or different words.
          </p>
        ) : (
          <div className="mt-6 space-y-6">
            {results.messages.length ? (
              <section>
                <p className={SECTION}>Answers & questions · {results.messages.length}</p>
                <div className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/50">
                  {results.messages.map((item) => (
                    <Link
                      key={item.id}
                      to="/search/$threadId"
                      params={{ threadId: item.thread_id }}
                      className="block px-4 py-2.5 transition hover:bg-accent/40"
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">
                          {item.role === "user" ? "Question" : "Answer"}
                        </span>
                        <span className="truncate text-[11.5px] text-muted-foreground">{item.thread_title}</span>
                      </span>
                      <span className="mt-0.5 block text-[12.5px] leading-relaxed text-foreground">{item.snippet}</span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {results.threads.length ? (
              <section>
                <p className={SECTION}>Conversations · {results.threads.length}</p>
                <div className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/50">
                  {results.threads.map((thread) => (
                    <Link
                      key={thread.id}
                      to="/search/$threadId"
                      params={{ threadId: thread.id }}
                      className="block px-4 py-2.5 transition hover:bg-accent/40"
                    >
                      <span className="block truncate text-[12.5px] font-medium text-foreground">{thread.title}</span>
                      <span className="mt-0.5 block text-[12px] leading-relaxed text-muted-foreground">
                        {thread.snippet}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {results.deliverables.length ? (
              <section>
                <p className={SECTION}>Deliverables · {results.deliverables.length}</p>
                <div className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/50">
                  {results.deliverables.map((item) => (
                    <Link
                      key={item.id}
                      to="/agents/$agentId"
                      params={{ agentId: item.agent_id }}
                      className="block px-4 py-2.5 transition hover:bg-accent/40"
                    >
                      <span className="block truncate text-[12.5px] font-medium text-foreground">{item.title}</span>
                      <span className="mt-0.5 block text-[12px] leading-relaxed text-muted-foreground">
                        {item.snippet}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {results.assets.length ? (
              <section>
                <p className={SECTION}>Assets · {results.assets.length}</p>
                <div className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/50">
                  {results.assets.map((asset) => (
                    <Link key={asset.id} to="/studio" className="block px-4 py-2.5 transition hover:bg-accent/40">
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-primary">
                          {asset.kind}
                        </span>
                        <span className="truncate text-[12.5px] font-medium text-foreground">{asset.title}</span>
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-relaxed text-muted-foreground">
                        {asset.snippet}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {results.memories.length ? (
              <section>
                <p className={SECTION}>Memories · {results.memories.length}</p>
                <div className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/50">
                  {results.memories.map((memory) => (
                    <Link key={memory.id} to="/memory" className="block px-4 py-2.5 transition hover:bg-accent/40">
                      <span className="block text-[12.5px] leading-relaxed text-foreground">{memory.snippet}</span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}