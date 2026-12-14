import { FILE_PROVIDERS } from "./models";
import { estimateRun } from "./cost";
import { streamModel } from "./providers.server";

const TRANSIENT = /rate limit|429|overloaded|unavailable|50[0234]|529/i;
const AUTO_RETRYABLE = /rate limit|429|rejected that API key|401|403|doesn't offer that model|overloaded|unavailable|50[0234]|529/i;

function backupsFor(models, keys, failed, needsFiles) {
  const candidates = (models ?? []).filter((model) => {
    if (model.provider === failed.provider || !keys?.[model.provider]) return false;
    if (needsFiles && !FILE_PROVIDERS.includes(model.provider)) return false;
    return true;
  });

  const sorted = [...candidates].sort(
    (a, b) =>
      (estimateRun(a, { mode: "chat" }).exact ?? Infinity) - (estimateRun(b, { mode: "chat" }).exact ?? Infinity),
  );

  const picked = [];
  const seenProviders = new Set([failed.provider]);
  for (const candidate of sorted) {
    if (seenProviders.has(candidate.provider)) continue;
    seenProviders.add(candidate.provider);
    picked.push(candidate);
    if (picked.length >= 3) break;
  }
  return picked;
}

/**
 * Streams the answer, switching to another provider if the first one refuses.
 * When a user explicitly selects a model (`auto: false`), only transient 429/5xx
 * errors fail over so auth/model errors point cleanly to the chosen provider.
 */
export async function streamWithFailover({
  models,
  keys,
  model,
  system,
  turns,
  onDelta,
  onUsage,
  onNotice,
  auto = false,
}) {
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
    const retryRegex = auto ? AUTO_RETRYABLE : TRANSIENT;
    if (produced || !retryRegex.test(error?.message ?? "")) throw error;

    const backups = backupsFor(models, keys, model, needsFiles);
    if (!backups.length) throw error;

    let lastBackup = null;
    let lastBackupError = null;
    for (const backup of backups) {
      onNotice?.(`${model.name} didn't answer — switching to ${backup.name}`);
      try {
        return { text: await attempt(backup), model: backup, switchedFrom: model };
      } catch (backupError) {
        if (produced) throw backupError;
        lastBackup = backup;
        lastBackupError = backupError;
      }
    }

    throw new Error(
      `${error.message} (Failover to ${lastBackup.name} also failed: ${lastBackupError.message})`,
    );
  }
}