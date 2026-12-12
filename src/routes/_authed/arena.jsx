import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import ArenaAnswer from "@/components/arena/ArenaAnswer";
import ArenaHistory from "@/components/arena/ArenaHistory";
import ArenaRunForm from "@/components/arena/ArenaRunForm";
import { runArena } from "@/lib/arena-client";
import { listArenaVotes, saveArenaVote } from "@/lib/server-fns";
import { useModels } from "@/hooks/useModels";
import { useKeys } from "@/hooks/useKeys";

export const Route = createFileRoute("/_authed/arena")({
  ssr: false,
  loader: () => listArenaVotes(),
  head: () => ({ meta: [{ title: "Arena · BYOK" }] }),
  component: ArenaPage,
});

function ArenaPage() {
  const votes = Route.useLoaderData();
  const router = useRouter();
  const { models } = useModels();
  const { keys } = useKeys();
  const [prompt, setPrompt] = useState("");
  const [modelA, setModelA] = useState(null);
  const [modelB, setModelB] = useState(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [winner, setWinner] = useState(null);
  const [error, setError] = useState(null);

  const usable = models.filter((model) => keys.some((key) => key.provider === model.provider));
  const first = modelA ?? usable[0]?.id ?? "";
  const second =
    modelB ??
    usable.find((model) => model.id !== first && model.provider !== usable[0]?.provider)?.id ??
    usable.find((model) => model.id !== first)?.id ??
    "";

  const run = async () => {
    setRunning(true);
    setError(null);
    setWinner(null);
    setResult(null);
    try {
      const data = await runArena({ prompt: prompt.trim(), modelA: first, modelB: second });
      setResult(data);
    } catch (err) {
      setError(err?.message || "The arena run failed. Try again.");
    } finally {
      setRunning(false);
    }
  };

  const vote = async (side) => {
    if (!result || winner) return;
    setWinner(side);
    try {
      await saveArenaVote({
        data: {
          prompt: prompt.trim(),
          model_a_id: result.a.model_id,
          model_a_name: result.a.model_name,
          answer_a: result.a.answer ?? "",
          model_b_id: result.b.model_id,
          model_b_name: result.b.model_name,
          answer_b: result.b.answer ?? "",
          cost_a: result.a.cost ?? 0,
          cost_b: result.b.cost ?? 0,
          winner: side,
        },
      });
      await router.invalidate();
      toast.success("Vote saved");
    } catch (err) {
      setWinner(null);
      toast.error(err?.message || "Could not save that vote.");
    }
  };

  return (
    <div className="scrollbar-slim flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1000px] px-5 py-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Same prompt, two models</p>
        <h1 className="mt-1 font-display text-[24px] font-semibold tracking-tight text-foreground">Arena</h1>
        <p className="mt-1.5 max-w-[60ch] text-[13px] leading-relaxed text-muted-foreground">
          Ask two models the same question, read them side by side, and vote. The winner is saved so you can see which
          model actually suits your work.
        </p>

        <div className="mt-5">
          <ArenaRunForm
            prompt={prompt}
            onPromptChange={setPrompt}
            models={usable.length ? usable : models}
            modelA={first}
            modelB={second}
            onModelA={setModelA}
            onModelB={setModelB}
            running={running}
            onRun={run}
          />
        </div>

        {error ? (
          <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">
            {error}
          </p>
        ) : null}

        {result ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <ArenaAnswer
              side="a"
              modelName={result.a.model_name}
              answer={result.a.answer}
              error={result.a.error}
              cost={result.a.cost}
              latency={result.a.latency}
              winner={winner}
              onVote={result.a.error ? null : vote}
            />
            <ArenaAnswer
              side="b"
              modelName={result.b.model_name}
              answer={result.b.answer}
              error={result.b.error}
              cost={result.b.cost}
              latency={result.b.latency}
              winner={winner}
              onVote={result.b.error ? null : vote}
            />
            {!winner ? (
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={() => vote("tie")}
                  className="w-full rounded-lg border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground transition hover:text-foreground"
                >
                  Too close to call
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Your votes</p>
          <ArenaHistory votes={votes} />
        </div>
      </div>
    </div>
  );
}