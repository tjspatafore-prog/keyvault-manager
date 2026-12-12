import { FILE_PROVIDERS } from "./models";
import { estimateRun } from "./cost";
import { streamModel } from "./providers.server";

// Errors worth trying another vendor for: throttling, a rejected key, a model the
// key cannot reach, or a provider having a bad day.
const RETRYABLE = /rate limit|429|rejected that API key|401|403|doesn't offer that model|overloaded|unavailable|50[0234]|529/i;

function backupFor(models, keys, failed, needsFiles) {
  const candidates = (models ?? []).filter((model) => {
    if (model.provider === failed.provider || !keys?.[model.provider]) return false;
    if (needsFiles && !FILE_PROVIDERS.includes(model.provider)) return false;
    return true;
  });

  return (
    [...candidates].sort(
      (a, b) =>
        (estimateRun(a, { mode: "web" }).exact ?? Infinity) - (estimateRun(b, { mode: "web" }).exact ?? Infinity),
    )[0] ?? null
  );
}

/**
 * Streams the answer, switching once to another provider if the first one refuses.
 * A switch is only attempted before any text arrived, so an answer is never stitched
 * together from two models.
 */
export async function streamWithFailover({ models, keys, model, system, turns, onDelta, onUsage, onNotice }) {
  let produced = false;
  const needsFiles = turns.some((turn) => turn.files?.length);

  const attempt = (candidate) => {
    produced = false;
    const usable = FILE_PROVIDERS.includes(candidate.provider)
      ? turns
      : turns.map((turn) => ({ ...turn, files: [] }));

    return streamModel({
      provider: candidate.provider,
      apiKey: keys[candidate.provider],
      apiModel: candidate.apiModel,
      system,
      turns: usable,
      onDelta: (delta) => {
        produced = true;
        onDelta(delta);
      },
      onUsage,
    });
  };

  try {
    return { text: await attempt(model), model, switchedFrom: null };
  } catch (error) {
    if (produced || !RETRYABLE.test(error?.message ?? "")) throw error;
    const backup = backupFor(models, keys, model, needsFiles);
    if (!backup) throw error;
    onNotice?.(`${model.name} didn't answer — switching to ${backup.name}`);
    return { text: await attempt(backup), model: backup, switchedFrom: model };
  }
}