import { Loader2, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROVIDERS } from "@/lib/models";

export default function ArenaRunForm({
  prompt,
  onPromptChange,
  models,
  modelA,
  modelB,
  onModelA,
  onModelB,
  running,
  onRun,
}) {
  return (
    <div className="rounded-xl border border-border bg-card/60 p-4">
      <Textarea
        value={prompt}
        onChange={(event) => onPromptChange(event.target.value)}
        rows={3}
        placeholder="Ask both models the same thing — a judgement call, a rewrite, a tricky explanation."
        className="resize-none"
      />
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Select value={modelA} onValueChange={onModelA}>
          <SelectTrigger>
            <SelectValue placeholder="Model A" />
          </SelectTrigger>
          <SelectContent>
            {models.map((model) => (
              <SelectItem key={model.id} value={model.id}>
                {model.name} · {PROVIDERS[model.provider]?.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={modelB} onValueChange={onModelB}>
          <SelectTrigger>
            <SelectValue placeholder="Model B" />
          </SelectTrigger>
          <SelectContent>
            {models.map((model) => (
              <SelectItem key={model.id} value={model.id}>
                {model.name} · {PROVIDERS[model.provider]?.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onRun} disabled={running || prompt.trim().length < 4} className="gap-1.5">
          {running ? <Loader2 className="size-3.5 animate-spin" /> : <Swords className="size-3.5" />}
          {running ? "Both models working" : "Run both"}
        </Button>
        <span className="font-mono text-[10px] text-muted-foreground">
          {models.length === 0 ? "Add a provider key to unlock models" : "Same prompt, no search, your keys"}
        </span>
      </div>
    </div>
  );
}