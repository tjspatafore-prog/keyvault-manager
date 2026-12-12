// Reads a ChatGPT or Claude export file and flattens it into importable conversations.

const MAX_MESSAGES = 200;
const MAX_CHARS = 12000;

const trim = (text) => String(text ?? "").slice(0, MAX_CHARS).trim();

function chatGptMessages(conversation) {
  const mapping = conversation.mapping ?? {};
  let nodeId = conversation.current_node;
  if (!nodeId || !mapping[nodeId]) {
    const ids = Object.keys(mapping);
    nodeId = ids.length ? ids[ids.length - 1] : null;
  }

  const path = [];
  const seen = new Set();
  while (nodeId && mapping[nodeId] && !seen.has(nodeId)) {
    seen.add(nodeId);
    path.push(mapping[nodeId]);
    nodeId = mapping[nodeId].parent;
  }

  return path
    .reverse()
    .map((node) => {
      const message = node?.message;
      const role = message?.author?.role;
      if (role !== "user" && role !== "assistant") return null;
      const parts = message?.content?.parts;
      const text = Array.isArray(parts)
        ? parts.filter((part) => typeof part === "string").join("\n")
        : message?.content?.text;
      const content = trim(text);
      return content ? { role, content } : null;
    })
    .filter(Boolean);
}

function claudeMessages(conversation) {
  return (conversation.chat_messages ?? [])
    .map((message) => {
      const content = trim(message?.text);
      if (!content) return null;
      return { role: message?.sender === "assistant" ? "assistant" : "user", content };
    })
    .filter(Boolean);
}

function toDate(value) {
  if (!value) return null;
  if (typeof value === "number") return new Date(value * 1000).toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function parseExport(raw) {
  let data;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    throw new Error("That file isn't valid JSON. Use the conversations.json from your export.");
  }

  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.conversations)
      ? data.conversations
      : [];

  if (!list.length) throw new Error("No conversations found. Use the conversations.json from your export.");

  const source = list.some((item) => Array.isArray(item?.chat_messages)) ? "Claude" : "ChatGPT";

  const conversations = list
    .map((item, index) => {
      const messages = (Array.isArray(item?.chat_messages) ? claudeMessages(item) : chatGptMessages(item)).slice(
        0,
        MAX_MESSAGES,
      );
      return {
        key: String(item?.uuid ?? item?.id ?? `conversation-${index}`),
        title: trim(item?.title ?? item?.name) || "Imported conversation",
        date: toDate(item?.created_at ?? item?.create_time),
        messages,
      };
    })
    .filter((conversation) => conversation.messages.length > 0);

  if (!conversations.length) throw new Error("Those conversations had no readable messages.");

  return { source, conversations };
}