const TEXT_MIME = /^(text\/|application\/(json|xml|x-www-form-urlencoded|javascript|csv|x-yaml|yaml|toml|sql))/i;
const TEXT_EXT =
  /\.(txt|md|markdown|csv|tsv|json|jsonl|html?|xml|ya?ml|log|ini|toml|sql|js|jsx|ts|tsx|py|rb|go|rs|java|c|h|cpp|cs|sh|env)$/i;
const IMAGE_MIME = /^image\/(png|jpe?g|webp|gif)$/i;
const AUDIO_MIME = /^audio\/(mpeg|mp3|mp4|m4a|x-m4a|wav|x-wav|wave|webm|ogg|oga|flac)$/i;
const AUDIO_EXT = /\.(mp3|m4a|mpga|mpeg|mp4|wav|webm|ogg|oga|flac)$/i;

export const MAX_FILES = 5;
const MAX_BYTES = 12 * 1024 * 1024;
const TEXT_LIMIT = 24000;

/** Text, images, PDFs and audio recordings can be read; office documents cannot (yet). */
export function isReadable(name = "", mime = "") {
  return (
    TEXT_MIME.test(mime) ||
    TEXT_EXT.test(name) ||
    IMAGE_MIME.test(mime) ||
    AUDIO_MIME.test(mime) ||
    AUDIO_EXT.test(name) ||
    mime === "application/pdf"
  );
}

function toBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Turns the caller's uploaded file references into model input: text files are
 * inlined, audio is transcribed to text, images and PDFs stay binary for the
 * providers that read them natively.
 */
export async function loadAttachments(base44, items = []) {
  const texts = [];
  const files = [];
  const skipped = [];

  for (const item of items.slice(0, MAX_FILES)) {
    if (!item?.file_uri) continue;
    const name = String(item.name ?? "file").slice(0, 120);
    const mime = String(item.mime ?? "");

    if (!isReadable(name, mime)) {
      skipped.push(name);
      continue;
    }

    // Audio never goes to a model as binary: it is transcribed here, then travels as text.
    if (AUDIO_MIME.test(mime) || AUDIO_EXT.test(name)) {
      try {
        const transcript = await base44.asServiceRole.integrations.Core.TranscribeAudio({
          audio_url: item.file_uri,
        });
        const text = String(transcript ?? "").trim();
        if (text) texts.push({ name: `${name} (transcript)`, text: text.slice(0, TEXT_LIMIT) });
        else skipped.push(`${name} (no speech found)`);
      } catch {
        skipped.push(`${name} (could not transcribe)`);
      }
      continue;
    }

    try {
      const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
        file_uri: item.file_uri,
        expires_in: 300,
      });
      const res = await fetch(signed_url);
      if (!res.ok) throw new Error("unreadable");
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > MAX_BYTES) {
        skipped.push(`${name} (over 12 MB)`);
        continue;
      }

      const isImage = IMAGE_MIME.test(mime);
      if (isImage || mime === "application/pdf") {
        files.push({ name, mime: isImage ? mime : "application/pdf", data: toBase64(bytes) });
      } else {
        const text = new TextDecoder().decode(bytes).slice(0, TEXT_LIMIT);
        if (text.trim()) texts.push({ name, text });
        else skipped.push(name);
      }
    } catch {
      skipped.push(name);
    }
  }

  return { texts, files, skipped };
}