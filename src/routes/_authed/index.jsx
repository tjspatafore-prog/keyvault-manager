import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import Conversation from "@/components/app/Conversation";
import Hero from "@/components/app/Hero";
import SearchBar from "@/components/app/SearchBar";
import { useAsk } from "@/hooks/useAsk";
import { DEFAULT_FOCUS, DEFAULT_MODEL } from "@/lib/models";

export const Route = createFileRoute("/_authed/")({
  ssr: false,
  head: () => ({ meta: [{ title: "BYOK — ask anything" }] }),
  component: HomePage,
});

function HomePage() {
  const [query, setQuery] = useState("");
  const [modelId, setModelId] = useState(DEFAULT_MODEL);
  const [focus, setFocus] = useState(DEFAULT_FOCUS);
  const { messages, steps, streaming, error, ask } = useAsk();
  const router = useRouter();
  const queryClient = useQueryClient();

  const submit = async (text) => {
    setQuery("");
    const result = await ask({ query: text, modelId, focusMode: focus });
    if (result.ok && result.threadId) {
      queryClient.invalidateQueries({ queryKey: ["threads"] });
      router.navigate({ to: "/search/$threadId", params: { threadId: result.threadId } });
    }
  };

  const active = messages.length > 0 || streaming;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="scrollbar-slim flex-1 overflow-y-auto">
        {active ? (
          <Conversation
            messages={messages}
            steps={steps}
            streaming={streaming}
            error={error}
            onFollowUp={submit}
          />
        ) : (
          <Hero onPick={setQuery} />
        )}
      </div>
      <div className="mx-auto w-full max-w-[840px] px-4 pb-6 pt-4">
        <SearchBar
          value={query}
          onChange={setQuery}
          onSubmit={submit}
          modelId={modelId}
          onModelChange={setModelId}
          focus={focus}
          onFocusChange={setFocus}
          busy={streaming}
        />
      </div>
    </div>
  );
}