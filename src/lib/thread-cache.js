const STORAGE_KEY = "byok.threads.v1";
const MAX_THREADS = 80;
const FALLBACK_MAX_THREADS = 30;
const MAX_MESSAGES_PER_THREAD = 200;

function getStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function readStore() {
  const storage = getStorage();
  if (!storage) return { threads: {} };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { threads: {} };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.threads !== "object" || Array.isArray(parsed.threads)) {
      return { threads: {} };
    }
    return { threads: { ...parsed.threads } };
  } catch {
    return { threads: {} };
  }
}

function trimThreadsMap(map, limit) {
  const sorted = Object.values(map)
    .filter((entry) => entry && entry.id)
    .sort((a, b) => Date.parse(b.updated_date ?? 0) - Date.parse(a.updated_date ?? 0))
    .slice(0, limit);
  return Object.fromEntries(sorted.map((entry) => [entry.id, entry]));
}

function writeStore(threadsMap) {
  const storage = getStorage();
  if (!storage) return;
  const trimmed = trimThreadsMap(threadsMap, MAX_THREADS);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ threads: trimmed }));
  } catch {
    try {
      const smaller = trimThreadsMap(trimmed, FALLBACK_MAX_THREADS);
      storage.setItem(STORAGE_KEY, JSON.stringify({ threads: smaller }));
    } catch {
      // Ignore quota errors cleanly so chatting keeps working.
    }
  }
}

function normalizeMessage(message) {
  return {
    id: message.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    thread_id: message.thread_id,
    role: message.role === "assistant" ? "assistant" : "user",
    content: String(message.content ?? ""),
    model_id: message.model_id ?? null,
    model_name: message.model_name ?? null,
    focus_mode: message.focus_mode ?? null,
    sources: Array.isArray(message.sources) ? message.sources : [],
    follow_ups: Array.isArray(message.follow_ups) ? message.follow_ups : [],
    tokens_in: message.tokens_in ?? null,
    tokens_out: message.tokens_out ?? null,
    cost: typeof message.cost === "number" ? message.cost : null,
    routing_reason: message.routing_reason ?? "",
    created_date: message.created_date || new Date().toISOString(),
  };
}

export function listCachedThreads() {
  const { threads } = readStore();
  return Object.values(threads)
    .filter((entry) => entry && entry.id)
    .sort((a, b) => Date.parse(b.updated_date ?? 0) - Date.parse(a.updated_date ?? 0))
    .map((entry) => ({
      id: entry.id,
      title: entry.title || "Conversation",
      preview: entry.preview || "",
      updated_date: entry.updated_date || entry.created_date || new Date().toISOString(),
      model_id: entry.model_id ?? null,
      focus_mode: entry.focus_mode ?? "chat",
    }));
}

export function getCachedThread(id) {
  if (!id) return null;
  const { threads } = readStore();
  const entry = threads[id];
  if (!entry) return null;
  const { messages = [], parent_title = null, ...thread } = entry;
  return {
    thread: {
      ...thread,
      id: entry.id,
      title: entry.title || "Conversation",
      preview: entry.preview || "",
      created_date: entry.created_date || new Date().toISOString(),
      updated_date: entry.updated_date || entry.created_date || new Date().toISOString(),
    },
    messages: Array.isArray(messages) ? messages.map((msg) => ({ ...msg, thread_id: entry.id })) : [],
    parent_title: parent_title ?? null,
  };
}

export function saveCachedThread(thread, messages = [], parentTitle = null) {
  if (!thread?.id || !getStorage()) return;
  const store = readStore();
  const prev = store.threads[thread.id] ?? {};
  const now = new Date().toISOString();

  const normalizedMessages = (Array.isArray(messages) ? messages : [])
    .filter((msg) => msg && msg.content)
    .slice(-MAX_MESSAGES_PER_THREAD)
    .map((msg) => normalizeMessage({ ...msg, thread_id: thread.id }));

  const firstUser = normalizedMessages.find((msg) => msg.role === "user")?.content ?? "";
  const lastAssistant = [...normalizedMessages].reverse().find((msg) => msg.role === "assistant")?.content ?? "";

  store.threads[thread.id] = {
    id: thread.id,
    title: thread.title || prev.title || firstUser.slice(0, 70) || "Conversation",
    preview: thread.preview ?? lastAssistant.slice(0, 140) ?? prev.preview ?? "",
    model_id: thread.model_id ?? prev.model_id ?? null,
    focus_mode: thread.focus_mode ?? prev.focus_mode ?? "chat",
    auto_route: thread.auto_route ?? prev.auto_route ?? false,
    agent_id: thread.agent_id !== undefined ? thread.agent_id : (prev.agent_id ?? null),
    project_id: thread.project_id !== undefined ? thread.project_id : (prev.project_id ?? null),
    parent_thread_id: thread.parent_thread_id ?? prev.parent_thread_id ?? null,
    parent_title: parentTitle ?? prev.parent_title ?? null,
    message_count: normalizedMessages.length || thread.message_count || prev.message_count || 0,
    created_date: thread.created_date || prev.created_date || now,
    updated_date: thread.updated_date || now,
    messages: normalizedMessages.length ? normalizedMessages : (prev.messages ?? []),
  };

  writeStore(store.threads);
}

export function deleteCachedThread(id) {
  if (!id || !getStorage()) return;
  const store = readStore();
  if (!(id in store.threads)) return;
  delete store.threads[id];
  writeStore(store.threads);
}

export function mergeThreadLists(serverThreads = [], cachedThreads = listCachedThreads()) {
  const byId = new Map();
  for (const item of cachedThreads) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of serverThreads) {
    if (!item?.id) continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
      continue;
    }
    const prevTime = Date.parse(prev.updated_date ?? 0);
    const nextTime = Date.parse(item.updated_date ?? 0);
    byId.set(item.id, prevTime > nextTime ? prev : item);
  }
  return [...byId.values()].sort((a, b) => Date.parse(b.updated_date ?? 0) - Date.parse(a.updated_date ?? 0));
}
