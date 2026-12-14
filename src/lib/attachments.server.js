const TEXT_MIME = /^(text\/|application\/(json|xml|x-www-form-urlencoded|javascript|csv|x-yaml|yaml|toml|sql))/i;
const TEXT_EXT =
  /\.(txt|md|markdown|csv|tsv|json|jsonl|html?|xml|ya?ml|log|ini|toml|sql|js|jsx|ts|tsx|py|rb|go|rs|java|c|h|cpp|cs|sh|env)$/i;
const IMAGE_MIME = /^image\/(png|jpe?g|webp|gif)$/i;
const AUDIO_MIME = /^audio\/(mpeg|mp3|mp4|m4a|x-m4a|wav|x-wav|wave|webm|ogg|oga|flac)$/i;
const AUDIO_EXT = /\.(mp3|m4a|mpga|mpeg|mp4|wav|webm|ogg|oga|flac)$/i;

export const MAX_FILES = 5;
const MAX_BYTES = 3.5 * 1024 * 1024;
const TEXT_LIMIT = 24000;

/** Text, images, PDFs and audio recordings can be read; office documents cannot (yet). */
export function isReadable(name = "", mime = "") {
  return (
    TEXT_MIME.test(mime) ||
    TEXT_EXT.test(name) ||
    IMAGE_MIME.test(mime) ||
    AUDIO_MIME.test(mime) ||
    AUDIO_EXT.test(name) ||
    mime === "application/pdf" ||
    /\.pdf$/i.test(name)
  );
}

async function transcribeWithDeepgram(bytes, mime, deepgramKey) {
  const res = await fetch("https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true", {
    method: "POST",
    headers: {
      Authorization: `Token ${deepgramKey}`,
      "Content-Type": mime || "audio/mpeg",
    },
    body: bytes,
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) return "";
  const parsed = await res.json().catch(() => null);
  return String(parsed?.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "").trim();
}

async function transcribeWithOpenAI(bytes, name, mime, openaiKey) {
  const form = new FormData();
  form.append("model", "whisper-1");
  form.append("file", new Blob([bytes], { type: mime || "audio/mpeg" }), name);
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${openaiKey}` },
    body: form,
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) return "";
  const parsed = await res.json().catch(() => null);
  return String(parsed?.text ?? "").trim();
}

/**
 * Turns the caller's uploaded base64 attachments into model input: text files are
 * decoded inline, audio is transcribed via Deepgram Nova-3 (preferred) or OpenAI
 * Whisper, and images/PDFs stay binary for providers that read them natively.
 */
export async function loadAttachments(items = [], { openaiKey = "", deepgramKey = "" } = {}) {
  const texts = [];
  const files = [];
  const skipped = [];

  for (const item of items.slice(0, MAX_FILES)) {
    if (!item?.data || typeof item.data !== "string") continue;
    const name = String(item.name ?? "file").slice(0, 120);
    const mime = String(item.mime ?? "");

    if (!isReadable(name, mime)) {
      skipped.push(name);
      continue;
    }

    let bytes;
    try {
      bytes = new Uint8Array(Buffer.from(item.data, "base64"));
    } catch {
      skipped.push(name);
      continue;
    }

    if (bytes.length > MAX_BYTES) {
      skipped.push(`${name} (over 3 MB)`);
      continue;
    }

    if (AUDIO_MIME.test(mime) || AUDIO_EXT.test(name)) {
      if (!deepgramKey && !openaiKey) {
        skipped.push(`${name} (add a Deepgram or OpenAI key to transcribe audio)`);
        continue;
      }
      try {
        let text = "";
        if (deepgramKey) {
          text = await transcribeWithDeepgram(bytes, mime, deepgramKey);
        }
        if (!text && openaiKey) {
          text = await transcribeWithOpenAI(bytes, name, mime, openaiKey);
        }
        if (text) texts.push({ name: `${name} (transcript)`, text: text.slice(0, TEXT_LIMIT) });
        else skipped.push(`${name} (could not transcribe)`);
      } catch {
        skipped.push(`${name} (could not transcribe)`);
      }
      continue;
    }

    const isImage = IMAGE_MIME.test(mime);
    const isPdf = mime === "application/pdf" || /\.pdf$/i.test(name);
    if (isImage || isPdf) {
      files.push({ name, mime: isImage ? mime : "application/pdf", data: item.data });
    } else {
      const text = new TextDecoder().decode(bytes).slice(0, TEXT_LIMIT);
      if (text.trim()) texts.push({ name, text });
      else skipped.push(name);
    }
  }

  return { texts, files, skipped };
}
