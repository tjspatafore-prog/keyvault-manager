import MessageBlock from "./MessageBlock";

export default function Conversation({ messages, steps, streaming, error, onFollowUp, onBranch, onSaveAsset }) {
  return (
    <div className="mx-auto w-full max-w-[840px] space-y-4 px-4 py-6">
      {messages.map((message, index) => (
        <MessageBlock
          key={message.id}
          message={message}
          steps={steps}
          streaming={streaming && index === messages.length - 1 && message.role === "assistant"}
          onFollowUp={onFollowUp}
          onBranch={onBranch}
          onSaveAsset={onSaveAsset}
        />
      ))}
      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-[13px] leading-relaxed text-foreground">
          {error}
        </div>
      ) : null}
    </div>
  );
}