const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

/** Team keys are read with the service role: members must be able to use one without ever reading it. */
async function teamKeyRows(base44) {
  return asList(await base44.asServiceRole.entities.TeamKey.list({ limit: 20 }));
}

/** Provider + last four + policy only. The key itself never leaves the server. */
export async function teamKeySummary(base44) {
  const rows = await teamKeyRows(base44);
  return rows.map((row) => ({
    id: row.id,
    provider: row.provider,
    label: row.label ?? "",
    last_four: row.last_four ?? "",
    member_access: row.member_access ?? "usage",
    updated_date: row.updated_date,
  }));
}

/** Personal keys first, team keys filling the providers a member hasn't set up. */
export async function resolveKeys(base44) {
  const personal = asList(await base44.entities.ProviderKey.list({ limit: 20 }))
    .filter((row) => row.api_key)
    .map((row) => ({ provider: row.provider, api_key: row.api_key }));

  const covered = new Set(personal.map((row) => row.provider));
  const team = (await teamKeyRows(base44))
    .filter(
      (row) =>
        row.api_key && (row.member_access ?? "usage") === "usage" && !covered.has(row.provider),
    )
    .map((row) => ({ provider: row.provider, api_key: row.api_key }));

  return Object.fromEntries([...personal, ...team].map((row) => [row.provider, row.api_key]));
}

/** Mirrors a project's sharing state onto everything that belongs to it. */
export async function syncVisibility(entity, filter, visibility) {
  for (let pass = 0; pass < 10; pass += 1) {
    const result = await entity.updateMany(
      { ...filter, visibility: { $ne: visibility } },
      { $set: { visibility } },
    );
    if (!result?.has_more) return;
  }
}