const TEXT_MIME = /^(text\/|application\/(json|xml|x-www-form-urlencoded|javascript|csv|x-yaml|yaml|toml|sql))/i;
const TEXT_EXT =
  /\.(txt|md|markdown|csv|tsv|json|jsonl|html?|xml|ya?ml|log|ini|toml|sql|js|jsx|ts|tsx|py|rb|go|rs|java|c|h|cpp|cs|sh|env)$/i;
const IMAGE_MIME = /^image\/(png|jpe?g|webp|gif)$/i;

export const MAX_FILES = 5;
const MAX_BYTES = 12 * 1024 * 1024;
const TEXT_LIMIT = 24000;

/** Text, images and PDFs can be read; office documents and audio cannot (yet). */
export function isReadable(name = "", mime = "") {
  return (
    TEXT_MIME.test(mime) ||
    TEXT_EXT.test(name) ||
    IMAGE_MIME.test(mime) ||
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
 * inlined, images and PDFs stay binary for providers that read them natively.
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