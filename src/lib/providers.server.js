import { PROVIDERS } from "./models";

const COMPATIBLE = {
  openai: "https://api.openai.com/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  grok: "https://api.x.ai/v1/chat/completions",
  kimi: "https://api.moonshot.ai/v1/chat/completions",
  qwen: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions",
  minimax: "https://api.minimax.io/v1/chat/completions",
};

function friendlyError(provider, status, body) {
  const label = PROVIDERS[provider]?.label ?? provider;
  if (status === 401 || status === 403) return `${label} rejected that API key. Check it in settings.`;
  if (status === 429) return `${label} is rate limiting this key. Wait a moment or pick another model.`;
  if (status === 404) return `${label} doesn't offer that model for your key. Try a different model.`;
  if (status === 400) return `${label} refused the request: ${body.slice(0, 180)}`;
  return `${label} returned an error (${status}). ${body.slice(0, 140)}`;
}

function* extractSseData(chunk) {
  for (const line of chunk.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    yield payload;
  }
}

async function* ssePayloads(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
    let index;
    while ((index = buffer.indexOf("\n\n")) !== -1) {
      const chunk = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      yield* extractSseData(chunk);
    }
  }
  buffer += decoder.decode().replace(/\r\n?/g, "\n");
  if (buffer.trim()) yield* extractSseData(buffer);
}

function textFromParts(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part === "string" ? part : (part?.text ?? ""))).join("");
  }
  return "";
}

function extractEventContent(provider, json, usage) {
  if (json?.error?.message) {
    throw new Error(friendlyError(provider, 400, json.error.message));
  }
  if (provider === "anthropic") {
    if (json.type === "message_start" && json.message?.usage) {
      const u = json.message.usage;
      usage.input =
        (u.input_tokens ?? 0) +
        (u.cache_creation_input_tokens ?? 0) +
        (u.cache_read_input_tokens ?? 0);
    }
    if (json.type === "message_delta" && json.usage?.output_tokens) usage.output = json.usage.output_tokens;
    if (json.type === "content_block_delta") return json.delta?.text ?? "";
    if (Array.isArray(json.content)) {
      if (json.usage) {
        const u = json.usage;
        usage.input =
          (u.input_tokens ?? 0) +
          (u.cache_creation_input_tokens ?? 0) +
          (u.cache_read_input_tokens ?? 0);
        usage.output = u.output_tokens ?? usage.output;
      }
      return json.content
        .filter((block) => block?.type === "text" || typeof block?.text === "string")
        .map((block) => block.text ?? "")
        .join("");
    }
    return "";
  }
  if (provider === "google") {
    if (json.usageMetadata) {
      usage.input = json.usageMetadata.promptTokenCount ?? usage.input;
      usage.output = json.usageMetadata.candidatesTokenCount ?? usage.output;
    }
    return (json.candidates?.[0]?.content?.parts ?? [])
      .filter((part) => !part.thought)
      .map((part) => part.text ?? "")
      .join("");
  }
  if (json.usage) {
    usage.input = json.usage.prompt_tokens ?? usage.input;
    usage.output = json.usage.completion_tokens ?? usage.output;
  }
  return (
    textFromParts(json.choices?.[0]?.delta?.content) ||
    textFromParts(json.choices?.[0]?.message?.content) ||
    (typeof json.choices?.[0]?.text === "string" ? json.choices[0].text : "")
  );
}

// Attached files travel as native content parts so the provider reads them itself.
function anthropicContent(turn) {
  if (!turn.files?.length) return turn.content;
  return [
    { type: "text", text: turn.content },
    ...turn.files.map((file) =>
      file.mime === "application/pdf"
        ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: file.data } }
        : { type: "image", source: { type: "base64", media_type: file.mime, data: file.data } },
    ),
  ];
}

function openaiContent(turn) {
  if (!turn.files?.length) return turn.content;
  return [
    { type: "text", text: turn.content },
    ...turn.files.map((file) =>
      file.mime === "application/pdf"
        ? { type: "file", file: { filename: file.name, file_data: `data:application/pdf;base64,${file.data}` } }
        : { type: "image_url", image_url: { url: `data:${file.mime};base64,${file.data}` } },
    ),
  ];
}

function googleParts(turn) {
  return [
    { text: turn.content },
    ...(turn.files ?? []).map((file) => ({ inlineData: { mimeType: file.mime, data: file.data } })),
  ];
}

/**
 * Streams a completion from the provider that owns the user's key.
 * `onDelta` receives text fragments; the full text is returned when the stream ends.
 */
export async function streamModel({ provider, apiKey, apiModel, system, turns, onDelta, onUsage }) {
  // The user pays with their own key, so the ceiling is high enough for a full
  // deep-research answer. A short answer still stops when the model is done.
  const OUTPUT_CAP = 65536;
  const FALLBACK_CAP = 8000;

  let url;
  let headers = { "Content-Type": "application/json" };
  let payload;
  let capKey = "max_tokens";

  if (provider === "anthropic") {
    url = "https://api.anthropic.com/v1/messages";
    headers = {
      ...headers,
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    };
    // Thinking is always on for the current Claude models, and thinking tokens count
    // against this budget, so it also has to leave room for the answer itself.
    const systemPayload =
      system && system.length >= 2000
        ? [{ type: "text", text: system, cache_control: { type: "ephemeral" } }]
        : system;
    payload = {
      model: apiModel,
      stream: true,
      system: systemPayload,
      messages: turns.map((turn) => ({ role: turn.role, content: anthropicContent(turn) })),
    };
  } else if (provider === "google") {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${apiModel}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
    capKey = "maxOutputTokens";
    payload = {
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map((t) => ({
        role: t.role === "assistant" ? "model" : "user",
        parts: t.files?.length ? googleParts(t) : [{ text: t.content }],
      })),
      generationConfig: { temperature: 0.4 },
    };
  } else if (provider === "openai") {
    // Reasoning models count their thinking against the output budget and reject
    // both `max_tokens` and a custom temperature.
    url = COMPATIBLE.openai;
    capKey = "max_completion_tokens";
    headers = { ...headers, Authorization: `Bearer ${apiKey}` };
    payload = {
      model: apiModel,
      stream: true,
      stream_options: { include_usage: true },
      messages: [
        { role: "system", content: system },
        ...turns.map((turn) => ({ role: turn.role, content: openaiContent(turn) })),
      ],
    };
  } else {
    url = COMPATIBLE[provider];
    if (!url) throw new Error(`No endpoint configured for ${provider}.`);
    headers = {
      ...headers,
      Authorization: `Bearer ${apiKey}`,
      ...(provider === "openrouter"
        ? { "HTTP-Referer": "https://ai-byok.online", "X-Title": "BYOK KeyVault" }
        : {}),
    };
    payload = {
      model: apiModel,
      stream: true,
      ...(provider === "openrouter" ? { stream_options: { include_usage: true } } : { temperature: 0.4 }),
      messages: [
        { role: "system", content: system },
        ...turns.map(({ role, content }) => ({ role, content })),
      ],
    };
  }

  const post = (cap, { omitTemperature = false } = {}) => {
    let bodyPayload;
    if (capKey === "maxOutputTokens") {
      const generationConfig = { ...payload.generationConfig, maxOutputTokens: cap };
      if (omitTemperature) delete generationConfig.temperature;
      bodyPayload = { ...payload, generationConfig };
    } else {
      bodyPayload = { ...payload, [capKey]: cap };
      if (omitTemperature) {
        const { temperature: _ignored, ...rest } = bodyPayload;
        bodyPayload = rest;
      }
    }
    return fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(300000),
    });
  };

  let res = await post(OUTPUT_CAP);

  // Some models allow less output than the ceiling or disallow a custom temperature;
  // retry once with a safer setting instead of failing the answer.
  if (res.status === 400) {
    const rejected = await res.text().catch(() => "");
    const badTokens = /max[_ ]?(completion_)?tokens|output token/i.test(rejected);
    const badTemp = /temperature/i.test(rejected);
    if (!badTokens && !badTemp) {
      throw new Error(friendlyError(provider, 400, rejected));
    }
    res = await post(badTokens ? FALLBACK_CAP : OUTPUT_CAP, { omitTemperature: badTemp });
  }

  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    throw new Error(friendlyError(provider, res.status, body));
  }

  // Real token counts where the provider reports them; the caller falls back to
  // an estimate when a stream carries no usage.
  const usage = { input: null, output: null };
  let full = "";

  const contentType = (res.headers?.get?.("content-type") ?? "").toLowerCase();
  if (contentType.includes("application/json") && !contentType.includes("text/event-stream")) {
    const json = await res.json().catch(() => null);
    if (json) {
      const text = extractEventContent(provider, json, usage);
      if (text) {
        full = text;
        onDelta(text);
      }
    }
  } else {
    for await (const payloadText of ssePayloads(res.body)) {
      let json;
      try {
        json = JSON.parse(payloadText);
      } catch {
        continue;
      }
      const delta = extractEventContent(provider, json, usage);
      if (delta) {
        full += delta;
        onDelta(delta);
      }
    }
  }

  const label = PROVIDERS[provider]?.label ?? provider;
  if (!full.trim()) {
    throw new Error(`${label} (${apiModel}) returned an empty answer. Try again or switch models.`);
  }
  onUsage?.(usage);
  return full;
}