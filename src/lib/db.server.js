import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;

const PUBLIC_READ = new Set(["SharedAnswer", "ModelCatalog"]);
const TEAM_READ = new Set(["Project", "ProjectFile", "KnowledgeChunk", "Memory", "Agent", "Skill"]);
const ADMIN_ONLY = new Set(["TeamKey"]);
const RESERVED_KEYS = new Set(["id", "entity", "created_by_id", "visibility", "created_date", "updated_date"]);

function connectionString() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL || "";
}

export function getStorageBackend() {
  return connectionString() ? "postgres" : "memory";
}

function getMemoryStore() {
  if (!globalThis.__kvMemoryStore) {
    globalThis.__kvMemoryStore = {
      users: new Map(),
      records: new Map(),
    };
  }
  return globalThis.__kvMemoryStore;
}

function getPool() {
  const url = connectionString();
  if (!url) return null;
  if (!globalThis.__kvPgPool || globalThis.__kvPgUrl !== url) {
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    globalThis.__kvPgPool = new Pool({
      connectionString: url,
      max: 5,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
    globalThis.__kvPgUrl = url;
    globalThis.__kvPgReady = null;
  }
  return globalThis.__kvPgPool;
}

async function ensureSchema() {
  const pool = getPool();
  if (!pool) return null;
  if (!globalThis.__kvPgReady) {
    globalThis.__kvPgReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS kv_users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          full_name TEXT NOT NULL DEFAULT '',
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user',
          created_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS kv_records (
          id TEXT PRIMARY KEY,
          entity TEXT NOT NULL,
          created_by_id TEXT,
          visibility TEXT NOT NULL DEFAULT 'private',
          data JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query("CREATE INDEX IF NOT EXISTS idx_kv_records_entity_owner ON kv_records (entity, created_by_id);");
      await pool.query("CREATE INDEX IF NOT EXISTS idx_kv_records_entity_vis ON kv_records (entity, visibility);");
    })().catch((err) => {
      globalThis.__kvPgReady = null;
      throw err;
    });
  }
  await globalThis.__kvPgReady;
  return pool;
}

const toIso = (value) => (value instanceof Date ? value.toISOString() : String(value ?? new Date().toISOString()));

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name ?? "",
    role: row.role ?? "user",
    created_date: toIso(row.created_date),
  };
}

export async function findUserAuthByEmail(email) {
  const clean = String(email ?? "").trim().toLowerCase();
  if (!clean) return null;
  const pool = await ensureSchema();
  if (!pool) {
    for (const user of getMemoryStore().users.values()) {
      if (user.email === clean) return { ...user };
    }
    return null;
  }
  const res = await pool.query(
    "SELECT id, email, full_name, password_hash, role, created_date FROM kv_users WHERE email = $1 LIMIT 1",
    [clean],
  );
  const row = res.rows[0];
  return row ? { ...row, created_date: toIso(row.created_date) } : null;
}

export async function findUserByEmail(email) {
  return sanitizeUser(await findUserAuthByEmail(email));
}

export async function findUserById(id) {
  if (!id) return null;
  const pool = await ensureSchema();
  if (!pool) {
    return sanitizeUser(getMemoryStore().users.get(id) ?? null);
  }
  const res = await pool.query(
    "SELECT id, email, full_name, role, created_date FROM kv_users WHERE id = $1 LIMIT 1",
    [id],
  );
  return sanitizeUser(res.rows[0] ?? null);
}

export async function countUsers() {
  const pool = await ensureSchema();
  if (!pool) return getMemoryStore().users.size;
  const res = await pool.query("SELECT COUNT(*)::int AS total FROM kv_users");
  return res.rows[0]?.total ?? 0;
}

export async function createUser({ email, full_name = "", password_hash, role = "user" }) {
  const cleanEmail = String(email ?? "").trim().toLowerCase();
  const id = crypto.randomUUID();
  const created_date = new Date().toISOString();
  const pool = await ensureSchema();
  if (!pool) {
    const user = { id, email: cleanEmail, full_name: String(full_name ?? ""), password_hash, role, created_date };
    getMemoryStore().users.set(id, user);
    return sanitizeUser(user);
  }
  const res = await pool.query(
    `INSERT INTO kv_users (id, email, full_name, password_hash, role, created_date)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, email, full_name, role, created_date`,
    [id, cleanEmail, String(full_name ?? ""), password_hash, role, created_date],
  );
  return sanitizeUser(res.rows[0]);
}

function hydrateRecord(row) {
  if (!row) return null;
  return {
    ...(row.data ?? {}),
    id: row.id,
    created_by_id: row.created_by_id ?? null,
    visibility: row.visibility ?? "private",
    created_date: toIso(row.created_date),
    updated_date: toIso(row.updated_date),
  };
}

function stripReserved(payload) {
  const clean = {};
  for (const [key, value] of Object.entries(payload ?? {})) {
    if (!RESERVED_KEYS.has(key) && value !== undefined) clean[key] = value;
  }
  return clean;
}

function canRead(entity, rec, user, service) {
  if (service) return true;
  if (PUBLIC_READ.has(entity)) return true;
  if (ADMIN_ONLY.has(entity)) return user?.role === "admin";
  if (!user) return false;
  if (rec.created_by_id === user.id) return true;
  return TEAM_READ.has(entity) && rec.visibility === "team";
}

function canWrite(entity, rec, user, service) {
  if (service) return true;
  if (ADMIN_ONLY.has(entity)) return user?.role === "admin";
  if (!user) return false;
  return rec.created_by_id === user.id || user.role === "admin";
}

function matchesQuery(record, query) {
  if (!query) return true;
  for (const [key, cond] of Object.entries(query)) {
    const value = record[key];
    if (cond && typeof cond === "object" && !Array.isArray(cond)) {
      if ("$in" in cond) {
        if (!Array.isArray(cond.$in) || !cond.$in.includes(value)) return false;
      }
      if ("$ne" in cond) {
        if (value === cond.$ne) return false;
      }
    } else if (value !== cond) {
      return false;
    }
  }
  return true;
}

function sortRecords(items, sort) {
  if (!sort || typeof sort !== "string") return items;
  const desc = sort.startsWith("-");
  const field = desc ? sort.slice(1) : sort;
  return [...items].sort((a, b) => {
    const av = a[field];
    const bv = b[field];
    if (av === bv) return 0;
    if (av === undefined || av === null) return 1;
    if (bv === undefined || bv === null) return -1;
    if (typeof av === "number" && typeof bv === "number") return desc ? bv - av : av - bv;
    return desc ? String(bv).localeCompare(String(av)) : String(av).localeCompare(String(bv));
  });
}

function parseOpts(optsOrSort, maybeLimit) {
  if (typeof optsOrSort === "string") {
    return { sort: optsOrSort, limit: typeof maybeLimit === "number" ? maybeLimit : undefined };
  }
  return {
    sort: optsOrSort?.sort,
    limit: typeof optsOrSort?.limit === "number" ? optsOrSort.limit : undefined,
  };
}

function notFoundError() {
  return Object.assign(new Error("Not found"), { status: 404 });
}

function createEntityRepo(entity, user, service) {
  const memoryBucket = () => {
    const store = getMemoryStore().records;
    if (!store.has(entity)) store.set(entity, new Map());
    return store.get(entity);
  };

  const fetchAllRaw = async () => {
    const pool = await ensureSchema();
    if (!pool) {
      return [...memoryBucket().values()].map(hydrateRecord);
    }
    const res = await pool.query(
      "SELECT id, created_by_id, visibility, data, created_date, updated_date FROM kv_records WHERE entity = $1",
      [entity],
    );
    return res.rows.map(hydrateRecord);
  };

  const fetchByIdRaw = async (id) => {
    const pool = await ensureSchema();
    if (!pool) {
      const row = memoryBucket().get(id);
      return row ? hydrateRecord(row) : null;
    }
    const res = await pool.query(
      "SELECT id, created_by_id, visibility, data, created_date, updated_date FROM kv_records WHERE entity = $1 AND id = $2 LIMIT 1",
      [entity, id],
    );
    return res.rows[0] ? hydrateRecord(res.rows[0]) : null;
  };

  const saveRaw = async (row) => {
    const pool = await ensureSchema();
    if (!pool) {
      memoryBucket().set(row.id, row);
      return hydrateRecord(row);
    }
    await pool.query(
      `INSERT INTO kv_records (id, entity, created_by_id, visibility, data, created_date, updated_date)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         visibility = EXCLUDED.visibility,
         data = EXCLUDED.data,
         updated_date = EXCLUDED.updated_date`,
      [row.id, entity, row.created_by_id, row.visibility, JSON.stringify(row.data), row.created_date, row.updated_date],
    );
    return hydrateRecord(row);
  };

  const deleteByIdRaw = async (id) => {
    const pool = await ensureSchema();
    if (!pool) {
      memoryBucket().delete(id);
      return;
    }
    await pool.query("DELETE FROM kv_records WHERE entity = $1 AND id = $2", [entity, id]);
  };

  return {
    async list(opts = {}) {
      const { sort, limit } = parseOpts(opts);
      const visible = (await fetchAllRaw()).filter((rec) => canRead(entity, rec, user, service));
      const sorted = sortRecords(visible, sort);
      return typeof limit === "number" ? sorted.slice(0, limit) : sorted;
    },

    async filter(query = {}, optsOrSort = {}, maybeLimit) {
      const { sort, limit } = parseOpts(optsOrSort, maybeLimit);
      const matched = (await fetchAllRaw()).filter(
        (rec) => canRead(entity, rec, user, service) && matchesQuery(rec, query),
      );
      const sorted = sortRecords(matched, sort);
      return typeof limit === "number" ? sorted.slice(0, limit) : sorted;
    },

    async get(id) {
      const rec = await fetchByIdRaw(id);
      if (!rec || !canRead(entity, rec, user, service)) throw notFoundError();
      return rec;
    },

    async create(payload = {}) {
      if (!service && !user) {
        throw Object.assign(new Error("Unauthorized"), { status: 401 });
      }
      const requestedId =
        typeof payload.id === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(payload.id) ? payload.id : null;
      const canUseRequestedId = requestedId ? !(await fetchByIdRaw(requestedId)) : false;
      const now = new Date().toISOString();
      const row = {
        id: canUseRequestedId ? requestedId : crypto.randomUUID(),
        created_by_id: user?.id ?? null,
        visibility: payload.visibility === "team" ? "team" : "private",
        data: stripReserved(payload),
        created_date: now,
        updated_date: now,
      };
      return saveRaw(row);
    },

    async bulkCreate(items = []) {
      const created = [];
      for (const item of items) {
        created.push(await this.create(item));
      }
      return created;
    },

    async update(id, patch = {}) {
      const rec = await fetchByIdRaw(id);
      if (!rec || !canWrite(entity, rec, user, service)) throw notFoundError();
      const nextData = { ...stripReserved(rec), ...stripReserved(patch) };
      const visibility = patch.visibility === "team" || patch.visibility === "private" ? patch.visibility : rec.visibility;
      const row = {
        id: rec.id,
        created_by_id: rec.created_by_id,
        visibility,
        data: nextData,
        created_date: rec.created_date,
        updated_date: new Date().toISOString(),
      };
      return saveRaw(row);
    },

    async updateMany(query = {}, updateSpec = {}) {
      const candidates = (await fetchAllRaw()).filter(
        (rec) => canWrite(entity, rec, user, service) && matchesQuery(rec, query),
      );
      const setPatch = updateSpec?.$set && typeof updateSpec.$set === "object" ? updateSpec.$set : null;
      const unsetSpec = updateSpec?.$unset && typeof updateSpec.$unset === "object" ? updateSpec.$unset : null;
      const plainPatch = !setPatch && !unsetSpec ? updateSpec : null;

      let updated = 0;
      for (const rec of candidates) {
        const nextData = { ...stripReserved(rec) };
        let nextVis = rec.visibility;
        const patchSource = setPatch ?? plainPatch;
        if (patchSource) {
          Object.assign(nextData, stripReserved(patchSource));
          if (patchSource.visibility === "team" || patchSource.visibility === "private") {
            nextVis = patchSource.visibility;
          }
        }
        if (unsetSpec) {
          for (const key of Object.keys(unsetSpec)) delete nextData[key];
        }
        await saveRaw({
          id: rec.id,
          created_by_id: rec.created_by_id,
          visibility: nextVis,
          data: nextData,
          created_date: rec.created_date,
          updated_date: new Date().toISOString(),
        });
        updated += 1;
      }
      return { updated, has_more: false };
    },

    async delete(id) {
      const rec = await fetchByIdRaw(id);
      if (!rec || !canWrite(entity, rec, user, service)) throw notFoundError();
      await deleteByIdRaw(id);
      return { ok: true };
    },

    async deleteMany(query = {}) {
      const candidates = (await fetchAllRaw()).filter(
        (rec) => canWrite(entity, rec, user, service) && matchesQuery(rec, query),
      );
      for (const rec of candidates) {
        await deleteByIdRaw(rec.id);
      }
      return { deleted: candidates.length };
    },
  };
}

function createEntityProxy(user, service) {
  const cache = new Map();
  return new Proxy(
    {},
    {
      get(_target, prop) {
        const name = String(prop);
        if (!cache.has(name)) cache.set(name, createEntityRepo(name, user, service));
        return cache.get(name);
      },
    },
  );
}

export function syncMemoryKeys(userId, keyMap = {}) {
  if (getStorageBackend() !== "memory" || !userId || !keyMap || typeof keyMap !== "object") return;
  const store = getMemoryStore().records;
  if (!store.has("ProviderKey")) store.set("ProviderKey", new Map());
  const bucket = store.get("ProviderKey");

  const existingByProvider = new Map();
  for (const row of bucket.values()) {
    if (row.created_by_id === userId && row.data?.provider) {
      existingByProvider.set(row.data.provider, row);
    }
  }

  for (const [provider, entry] of Object.entries(keyMap)) {
    if (!entry?.api_key) continue;
    const existing = existingByProvider.get(provider);
    if (existing) {
      if (existing.data?.api_key !== entry.api_key) {
        existing.data.api_key = entry.api_key;
        existing.data.last_four = entry.last_four ?? entry.api_key.slice(-4);
        existing.updated_date = entry.updated_date ?? new Date().toISOString();
      }
      continue;
    }
    const now = entry.updated_date ?? new Date().toISOString();
    const id = crypto.randomUUID();
    bucket.set(id, {
      id,
      created_by_id: userId,
      visibility: "private",
      data: {
        provider,
        api_key: entry.api_key,
        last_four: entry.last_four ?? entry.api_key.slice(-4),
      },
      created_date: now,
      updated_date: now,
    });
  }
}

export function createDataClient(user = null) {
  return {
    auth: {
      me: async () => user ?? null,
    },
    entities: createEntityProxy(user, false),
    asServiceRole: {
      entities: createEntityProxy(user, true),
    },
  };
}
