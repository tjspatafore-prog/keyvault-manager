import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { DEEPGRAM_VOICES } from "@/lib/models";
import { resolveKeys } from "@/lib/team.server";

const ALLOWED_VOICES = new Set(DEEPGRAM_VOICES.map((v) => v.id));

function stripMarkdown(text) {
  return String(text ?? "")
    .replace(/```[\s\S]*?```/g, " Code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[(?:\d+|K\d+)\]/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>-]{1,3}/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2000);
}

export const Route = createFileRoute("/api/voice/speak")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const body = await request.json().catch(() => ({}));
        const voice = ALLOWED_VOICES.has(body.voice) ? body.voice : DEEPGRAM_VOICES[0].id;
        const text = stripMarkdown(body.text);

        if (!text) {
          return Response.json({ error: "Nothing to read aloud." }, { status: 400 });
        }

        const keys = await resolveKeys(context.getBase44());
        if (!keys.deepgram) {
          return Response.json(
            { error: "Add a Deepgram key in settings to use Aura-2 voices." },
            { status: 400 },
          );
        }

        const res = await fetch(
          `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(voice)}`,
          {
            method: "POST",
            headers: {
              Authorization: `Token ${keys.deepgram}`,
              "Content-Type": "application/json",
              Accept: "audio/mpeg",
            },
            body: JSON.stringify({ text }),
            signal: AbortSignal.timeout(30000),
          },
        ).catch(() => null);

        if (!res) {
          return Response.json({ error: "Could not reach Deepgram right now." }, { status: 502 });
        }
        if (res.status === 401 || res.status === 403) {
          return Response.json({ error: "Deepgram rejected that API key. Check it in settings." }, { status: 400 });
        }
        if (!res.ok || !res.body) {
          return Response.json({ error: `Deepgram returned ${res.status}. Try again.` }, { status: 502 });
        }

        return new Response(res.body, {
          status: 200,
          headers: {
            "Content-Type": res.headers.get("content-type") || "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
