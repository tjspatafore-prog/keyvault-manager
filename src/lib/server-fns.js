import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { readCookieKeys, writeCookieKeysHeader } from "@/lib/auth.server";
import { requireUser } from "@/lib/auth-middleware";
import { getStorageBackend } from "@/lib/db.server";
import { getOrRefreshCatalog } from "@/lib/catalog.server";
import { normalizeModels, PROVIDERS, resolveModel, SEARCH_PROVIDERS, VOICE_PROVIDERS } from "@/lib/models";
import { DEFAULT_DAILY_LIMIT, DEFAULT_RUN_LIMIT, loadBudget } from "@/lib/budget";
import { PACKS } from "@/lib/starter-packs";
import { chunkText } from "@/lib/knowledge";
import { scoreOf, snippetOf, termsOf } from "@/lib/find";
import { syncVisibility, teamKeySummary } from "@/lib/team.server";

const ALL_KEY_PROVIDERS = [...Object.keys(PROVIDERS), ...Object.keys(SEARCH_PROVIDERS), ...Object.keys(VOICE_PROVIDERS)];

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

export const listKeyStatus = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    const personal = asList(await base44.entities.ProviderKey.list({ limit: 50 })).map((key) => ({
      provider: key.provider,
      last_four: key.last_four ?? "",
      scope: "personal",
      updated_date: key.updated_date,
    }));

    const covered = new Set(personal.map((key) => key.provider));
    const team = (await teamKeySummary(base44))
      .filter((key) => key.member_access === "usage" && !covered.has(key.provider))
      .map((key) => ({
        provider: key.provider,
        last_four: key.last_four,
        label: key.label,
        scope: "team",
        updated_date: key.updated_date,
      }));

    return [...personal, ...team];
  });

export const listTeamKeys = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => teamKeySummary(context.getBase44()));

export const saveTeamKey = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      provider: z.enum(ALL_KEY_PROVIDERS),
      label: z.string().trim().max(60).optional(),
      api_key: z.string().trim().min(12).max(400),
      member_access: z.enum(["usage", "none"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (context.user.role !== "admin") {
      throw Object.assign(new Error("Only an admin can manage team keys."), { status: 403 });
    }
    const base44 = context.getBase44();
    const patch = {
      provider: data.provider,
      api_key: data.api_key,
      last_four: data.api_key.slice(-4),
      label: data.label ?? "",
      member_access: data.member_access ?? "usage",
    };
    const existing = asList(await base44.entities.TeamKey.filter({ provider: data.provider }, { limit: 1 }))[0];
    if (existing) await base44.entities.TeamKey.update(existing.id, patch);
    else await base44.entities.TeamKey.create(patch);
    return { ok: true };
  });

export const deleteTeamKey = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    if (context.user.role !== "admin") {
      throw Object.assign(new Error("Only an admin can manage team keys."), { status: 403 });
    }
    await context
      .getBase44()
      .entities.TeamKey.delete(data.id)
      .catch((error) => {
        if (error?.status !== 404) throw error;
      });
    return { ok: true };
  });

export const saveKey = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ provider: z.enum(ALL_KEY_PROVIDERS), api_key: z.string().trim().min(12).max(400) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const apiKey = data.api_key.trim();
    const patch = { api_key: apiKey, last_four: apiKey.slice(-4) };
    const existing = await base44.entities.ProviderKey.filter({ provider: data.provider });
    if (existing.length) {
      await base44.entities.ProviderKey.update(existing[0].id, patch);
    } else {
      await base44.entities.ProviderKey.create({ provider: data.provider, ...patch });
    }
    if (getStorageBackend() === "memory") {
      const req = getRequest();
      const nextMap = { ...readCookieKeys(req, context.user.id) };
      nextMap[data.provider] = {
        api_key: apiKey,
        last_four: patch.last_four,
        updated_date: new Date().toISOString(),
      };
      setResponseHeader("Set-Cookie", writeCookieKeysHeader(req, context.user.id, nextMap));
    }
    return { ok: true };
  });

export const deleteKey = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ provider: z.enum(ALL_KEY_PROVIDERS) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const existing = await base44.entities.ProviderKey.filter({ provider: data.provider });
    if (existing.length) await base44.entities.ProviderKey.delete(existing[0].id);
    if (getStorageBackend() === "memory") {
      const req = getRequest();
      const nextMap = { ...readCookieKeys(req, context.user.id) };
      delete nextMap[data.provider];
      setResponseHeader("Set-Cookie", writeCookieKeysHeader(req, context.user.id, nextMap));
    }
    return { ok: true };
  });

export const listThreads = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const threads = asList(
      await context.getBase44().entities.Thread.list({ sort: "-updated_date", limit: 50 }),
    );
    return threads.map((thread) => ({
      id: thread.id,
      title: thread.title,
      preview: thread.preview,
      updated_date: thread.updated_date,
    }));
  });

export const getThread = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const thread = await base44.entities.Thread.get(data.id).catch((error) => {
      if (error?.status === 404) return null;
      throw error;
    });
    if (!thread) return null;
    const messages = asList(
      await base44.entities.Message.filter({ thread_id: data.id }, { sort: "created_date", limit: 200 }),
    );
    const parent = thread.parent_thread_id
      ? await base44.entities.Thread.get(thread.parent_thread_id).catch(() => null)
      : null;
    return { thread, messages, parent_title: parent?.title ?? null };
  });

/** Copies a thread up to one message into a new branch, leaving the parent untouched. */
export const branchThread = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ thread_id: z.string(), message_id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const thread = await base44.entities.Thread.get(data.thread_id);
    const messages = asList(
      await base44.entities.Message.filter(
        { thread_id: data.thread_id },
        { sort: "created_date", limit: 200 },
      ),
    );
    const index = messages.findIndex((message) => message.id === data.message_id);
    if (index === -1) throw new Error("That message is no longer in this thread.");

    const kept = messages.slice(0, index + 1);
    const branch = await base44.entities.Thread.create({
      title: `${thread.title} · branch`.slice(0, 90),
      preview: thread.preview ?? "",
      model_id: thread.model_id,
      focus_mode: thread.focus_mode,
      auto_route: thread.auto_route ?? false,
      message_count: kept.length,
      parent_thread_id: thread.id,
      branch_from_message_id: data.message_id,
      ...(thread.agent_id ? { agent_id: thread.agent_id } : {}),
      ...(thread.project_id ? { project_id: thread.project_id } : {}),
    });

    if (kept.length) {
      await base44.entities.Message.bulkCreate(
        kept.map((message) => ({
          thread_id: branch.id,
          role: message.role,
          content: message.content,
          model_id: message.model_id,
          model_name: message.model_name,
          focus_mode: message.focus_mode,
          sources: message.sources ?? [],
          follow_ups: message.follow_ups ?? [],
          tokens_in: message.tokens_in ?? 0,
          tokens_out: message.tokens_out ?? 0,
          cost: message.cost ?? 0,
        })),
      );
    }

    return { id: branch.id };
  });

export const listArenaVotes = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.ArenaVote.list({ sort: "-created_date", limit: 20 })),
  );

export const saveArenaVote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      prompt: z.string().min(1).max(8000),
      model_a_id: z.string(),
      model_a_name: z.string(),
      answer_a: z.string().max(200000),
      model_b_id: z.string(),
      model_b_name: z.string(),
      answer_b: z.string().max(200000),
      cost_a: z.number().optional(),
      cost_b: z.number().optional(),
      winner: z.enum(["a", "b", "tie"]),
    }),
  )
  .handler(async ({ data, context }) => context.getBase44().entities.ArenaVote.create(data));

/** Rebuilds an imported ChatGPT or Claude history as threads with their messages in order. */
export const importConversations = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      items: z
        .array(
          z.object({
            title: z.string().trim().min(1).max(120),
            messages: z
              .array(
                z.object({
                  role: z.enum(["user", "assistant"]),
                  content: z.string().min(1).max(12000),
                }),
              )
              .min(1)
              .max(200),
          }),
        )
        .min(1)
        .max(20),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    let created = 0;
    let messages = 0;

    for (const item of data.items) {
      const preview =
        item.messages.find((message) => message.role === "assistant")?.content ?? item.messages[0].content;
      const thread = await base44.entities.Thread.create({
        title: item.title.slice(0, 90),
        preview: preview.slice(0, 140),
        message_count: item.messages.length,
        focus_mode: "chat",
      });
      await base44.entities.Message.bulkCreate(
        item.messages.map((message) => ({
          thread_id: thread.id,
          role: message.role,
          content: message.content,
        })),
      );
      created += 1;
      messages += item.messages.length;
    }

    return { created, messages };
  });

export const deleteThread = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await base44.entities.Message.deleteMany({ thread_id: data.id });
    await base44.entities.Thread.delete(data.id).catch((error) => {
      if (error?.status !== 404) throw error;
    });
    return { ok: true };
  });

export const shareAnswer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      thread_id: z.string(),
      message_id: z.string(),
      expires_days: z.number().int().min(0).max(365).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const messages = asList(
      await base44.entities.Message.filter({ thread_id: data.thread_id }, { sort: "created_date", limit: 200 }),
    );
    const index = messages.findIndex((message) => message.id === data.message_id);
    if (index === -1) throw new Error("That answer is no longer available to share.");

    const answer = messages[index];
    const question =
      [...messages.slice(0, index)].reverse().find((message) => message.role === "user")?.content ??
      "Shared answer";

    const slug = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
    const catalog = asList(await base44.entities.ModelCatalog.list({ limit: 1 }))[0];
    // 0 days means the link never expires; anything else sets a hard stop.
    const expiresAt = data.expires_days
      ? new Date(Date.now() + data.expires_days * 86_400_000).toISOString()
      : "";
    await base44.entities.SharedAnswer.create({
      slug,
      question,
      answer: answer.content,
      sources: answer.sources ?? [],
      follow_ups: answer.follow_ups ?? [],
      model_name: resolveModel(normalizeModels(catalog?.models ?? []), answer.model_id).name,
      expires_at: expiresAt,
      revoked: false,
    });
    return { slug, expires_at: expiresAt };
  });

export const listModels = createServerFn({ method: "GET" }).handler(async ({ context }) =>
  getOrRefreshCatalog(context.getBase44().asServiceRole),
);

export const getShared = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(4).max(40) }))
  .handler(async ({ data, context }) => {
    const matches = asList(
      await context.getBase44().entities.SharedAnswer.filter({ slug: data.slug }, { limit: 1 }),
    );
    const record = matches[0] ?? null;
    if (!record || record.revoked) return null;
    if (record.expires_at && new Date(record.expires_at).getTime() < Date.now()) return null;
    return record;
  });

export const listSharedLinks = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(
      await context.getBase44().entities.SharedAnswer.filter(
        { created_by_id: context.user.id },
        { sort: "-created_date", limit: 40 },
      ),
    ).map((link) => ({
      id: link.id,
      slug: link.slug,
      question: link.question,
      created_date: link.created_date,
      expires_at: link.expires_at ?? "",
      revoked: link.revoked ?? false,
    })),
  );

export const revokeSharedLink = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await context.getBase44().entities.SharedAnswer.update(data.id, { revoked: true });
    return { ok: true };
  });

const FOCUS_IDS = ["chat", "web", "academic", "writing", "deep", "swarm"];

const AgentInput = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(240).optional(),
  instructions: z.string().trim().min(10).max(8000),
  model_id: z.string().optional(),
  focus_mode: z.enum(FOCUS_IDS).optional(),
  super_agent: z.boolean().optional(),
  skill_ids: z.array(z.string()).max(12).optional(),
  visibility: z.enum(["private", "team"]).optional(),
});

export const listAgents = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.Agent.list({ sort: "-updated_date", limit: 50 })),
  );

export const getAgent = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) =>
    context
      .getBase44()
      .entities.Agent.get(data.id)
      .catch((error) => {
        if (error?.status === 404) return null;
        throw error;
      }),
  );

export const saveAgent = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(AgentInput.extend({ id: z.string().optional() }))
  .handler(async ({ data: { id, ...patch }, context }) => {
    const base44 = context.getBase44();
    if (id) return base44.entities.Agent.update(id, patch);
    return base44.entities.Agent.create(patch);
  });

export const deleteAgent = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await context
      .getBase44()
      .entities.Agent.delete(data.id)
      .catch((error) => {
        if (error?.status !== 404) throw error;
      });
    return { ok: true };
  });

export const listDeliverables = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ agent_id: z.string() }))
  .handler(async ({ data, context }) =>
    asList(
      await context
        .getBase44()
        .entities.Deliverable.filter({ agent_id: data.agent_id }, { sort: "-created_date", limit: 20 }),
    ),
  );

export const listAllDeliverables = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.Deliverable.list({ sort: "-created_date", limit: 40 })),
  );

const PHASE_STATUSES = ["planned", "building", "shipped"];

export const listRoadmapState = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.RoadmapPhase.list({ limit: 50 })),
  );

export const setPhaseStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ slug: z.string().min(1).max(40), status: z.enum(PHASE_STATUSES) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const existing = asList(await base44.entities.RoadmapPhase.filter({ slug: data.slug }, { limit: 1 }));
    if (existing.length) {
      await base44.entities.RoadmapPhase.update(existing[0].id, { status: data.status });
    } else {
      await base44.entities.RoadmapPhase.create({ slug: data.slug, status: data.status });
    }
    return { ok: true };
  });

// Model-list endpoints: they prove the key works without spending tokens.
const PROVIDER_TESTS = {
  google: { url: (key) => `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, headers: () => ({}) },
  openai: { url: () => "https://api.openai.com/v1/models", headers: (key) => ({ Authorization: `Bearer ${key}` }) },
  anthropic: {
    url: () => "https://api.anthropic.com/v1/models",
    headers: (key) => ({ "x-api-key": key, "anthropic-version": "2023-06-01" }),
  },
  grok: { url: () => "https://api.x.ai/v1/models", headers: (key) => ({ Authorization: `Bearer ${key}` }) },
  kimi: { url: () => "https://api.moonshot.ai/v1/models", headers: (key) => ({ Authorization: `Bearer ${key}` }) },
  qwen: {
    url: () => "https://dashscope-intl.aliyuncs.com/compatible-mode/v1/models",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  openrouter: {
    url: () => "https://openrouter.ai/api/v1/models",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  minimax: {
    url: () => "https://api.minimax.io/v1/models",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
  },
  tavily: {
    method: "POST",
    url: () => "https://api.tavily.com/search",
    headers: () => ({ "Content-Type": "application/json" }),
    body: (key) => JSON.stringify({ api_key: key, query: "test", max_results: 1, search_depth: "basic" }),
  },
  brave: {
    url: () => "https://api.search.brave.com/res/v1/web/search?q=test&count=1",
    headers: (key) => ({ "X-Subscription-Token": key, Accept: "application/json" }),
  },
  deepgram: {
    url: () => "https://api.deepgram.com/v1/projects",
    headers: (key) => ({ Authorization: `Token ${key}` }),
  },
};

export const testProviderKey = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ provider: z.enum(ALL_KEY_PROVIDERS) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const saved = asList(await base44.entities.ProviderKey.filter({ provider: data.provider }, { limit: 1 }))[0];
    if (!saved?.api_key) return { ok: false, message: "No key saved for that provider yet." };

    const target = PROVIDER_TESTS[data.provider];
    const started = Date.now();
    const response = await fetch(target.url(saved.api_key), {
      method: target.method ?? "GET",
      headers: target.headers(saved.api_key),
      ...(target.body ? { body: target.body(saved.api_key) } : {}),
      signal: AbortSignal.timeout(12000),
    }).catch(() => null);
    const latency = Date.now() - started;

    if (!response) return { ok: false, message: "Could not reach the provider. Check your connection and try again." };
    if (response.status === 401 || response.status === 403) {
      return { ok: false, message: "The provider rejected this key. Check it and save it again." };
    }
    if (!response.ok) return { ok: false, message: `The provider answered ${response.status}. Try again shortly.` };

    return { ok: true, latency_ms: latency };
  });

export const getBudgetState = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const budget = await loadBudget(context.getBase44());
    return {
      daily_limit: budget.daily_limit ?? DEFAULT_DAILY_LIMIT,
      run_limit: budget.run_limit ?? DEFAULT_RUN_LIMIT,
      today_spend: budget.today_spend,
      today_runs: budget.today_runs,
    };
  });

export const saveBudget = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      daily_limit: z.number().min(0).max(10000),
      run_limit: z.number().min(0).max(10000),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const existing = asList(await base44.entities.BudgetSetting.list({ limit: 1 }))[0];
    if (existing) await base44.entities.BudgetSetting.update(existing.id, data);
    else await base44.entities.BudgetSetting.create(data);
    return { ok: true };
  });

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => asList(await context.getBase44().entities.WorkspaceSetting.list({ limit: 1 }))[0] ?? null);

export const saveWorkspace = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      storage_mode: z.enum(["local", "synced"]).optional(),
      setup_done: z.boolean().optional(),
      starter_role: z.string().max(30).optional(),
      redaction: z.boolean().optional(),
      redaction_terms: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const existing = asList(await base44.entities.WorkspaceSetting.list({ limit: 1 }))[0];
    if (existing) return base44.entities.WorkspaceSetting.update(existing.id, data);
    return base44.entities.WorkspaceSetting.create(data);
  });

export const applyStarterPack = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ role: z.string().min(1).max(30) }))
  .handler(async ({ data, context }) => {
    const pack = PACKS[data.role];
    if (!pack) throw new Error("That starter pack doesn't exist.");
    const base44 = context.getBase44();
    await base44.entities.Agent.bulkCreate(pack.map((agent) => ({ ...agent })));
    return { created: pack.length };
  });

export const getUsageSummary = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ days: z.number().min(1).max(90).optional() }))
  .handler(async ({ data, context }) => {
    const days = data.days ?? 30;
    const logs = asList(
      await context.getBase44().entities.UsageLog.list({ sort: "-created_date", limit: 500 }),
    );
    const since = new Date(Date.now() - days * 86_400_000).toISOString();
    const recent = logs.filter((log) => (log.created_date ?? "") >= since);

    const byDay = new Map();
    const byModel = new Map();
    const totals = { cost: 0, runs: 0, tokens_in: 0, tokens_out: 0 };

    for (const log of recent) {
      const cost = log.cost ?? 0;
      totals.cost += cost;
      totals.runs += 1;
      totals.tokens_in += log.tokens_in ?? 0;
      totals.tokens_out += log.tokens_out ?? 0;

      const day = (log.created_date ?? "").slice(0, 10);
      const dayRow = byDay.get(day) ?? { date: day, cost: 0, runs: 0 };
      dayRow.cost += cost;
      dayRow.runs += 1;
      byDay.set(day, dayRow);

      const key = log.model_id || "unknown";
      const modelRow = byModel.get(key) ?? { model_id: key, cost: 0, runs: 0, tokens_in: 0, tokens_out: 0 };
      modelRow.cost += cost;
      modelRow.runs += 1;
      modelRow.tokens_in += log.tokens_in ?? 0;
      modelRow.tokens_out += log.tokens_out ?? 0;
      byModel.set(key, modelRow);
    }

    return {
      days,
      totals,
      by_day: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
      by_model: [...byModel.values()].sort((a, b) => b.cost - a.cost),
    };
  });

export const listProjects = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.Project.list({ sort: "-updated_date", limit: 50 })),
  );

const ProjectInput = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400).optional(),
  instructions: z.string().trim().max(4000).optional(),
  visibility: z.enum(["private", "team"]).optional(),
});

export const saveProject = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(ProjectInput.extend({ id: z.string().optional() }))
  .handler(async ({ data: { id, ...patch }, context }) => {
    const base44 = context.getBase44();
    const saved = id
      ? await base44.entities.Project.update(id, patch)
      : await base44.entities.Project.create(patch);

    // Sharing a project shares everything inside it; unsharing takes it back.
    if (patch.visibility) {
      await Promise.all([
        syncVisibility(base44.entities.ProjectFile, { project_id: saved.id }, patch.visibility),
        syncVisibility(base44.entities.KnowledgeChunk, { project_id: saved.id }, patch.visibility),
        syncVisibility(base44.entities.Memory, { project_id: saved.id }, patch.visibility),
      ]);
    }

    return saved;
  });

export const getProject = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const project = await base44.entities.Project.get(data.id).catch((error) => {
      if (error?.status === 404) return null;
      throw error;
    });
    if (!project) return null;

    const [files, memories, threads] = await Promise.all([
      base44.entities.ProjectFile.filter({ project_id: project.id }, { sort: "-created_date", limit: 100 }),
      base44.entities.Memory.filter({ project_id: project.id }, { sort: "-created_date", limit: 100 }),
      base44.entities.Thread.filter({ project_id: project.id }, { sort: "-updated_date", limit: 30 }),
    ]);

    return {
      project,
      files: asList(files),
      memories: asList(memories),
      threads: asList(threads).map((thread) => ({
        id: thread.id,
        title: thread.title,
        updated_date: thread.updated_date,
      })),
    };
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await base44.entities.KnowledgeChunk.deleteMany({ project_id: data.id });
    await base44.entities.ProjectFile.deleteMany({ project_id: data.id });
    await base44.entities.Memory.deleteMany({ project_id: data.id });
    await base44.entities.Thread.updateMany({ project_id: data.id }, { $unset: { project_id: "" } });
    await base44.entities.Project.delete(data.id).catch((error) => {
      if (error?.status !== 404) throw error;
    });
    return { ok: true };
  });

export const addProjectDocument = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: z.string(),
      name: z.string().trim().min(1).max(160),
      text: z.string().min(40).max(200000),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const pieces = chunkText(data.text);
    if (!pieces.length) throw new Error("That document has no readable text.");

    const project = await base44.entities.Project.get(data.project_id);
    const visibility = project?.visibility === "team" ? "team" : "private";

    const file = await base44.entities.ProjectFile.create({
      project_id: data.project_id,
      name: data.name,
      chars: data.text.length,
      chunk_count: pieces.length,
      visibility,
    });
    await base44.entities.KnowledgeChunk.bulkCreate(
      pieces.map((text, seq) => ({
        project_id: data.project_id,
        file_id: file.id,
        file_name: data.name,
        seq,
        text,
        visibility,
      })),
    );
    return { id: file.id, chunks: pieces.length };
  });

export const deleteProjectDocument = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    await base44.entities.KnowledgeChunk.deleteMany({ file_id: data.id });
    await base44.entities.ProjectFile.delete(data.id).catch((error) => {
      if (error?.status !== 404) throw error;
    });
    return { ok: true };
  });

export const listMemory = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.Memory.list({ sort: "-created_date", limit: 200 })),
  );

export const saveMemory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      text: z.string().trim().min(3).max(600),
      project_id: z.string().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    if (data.id) return base44.entities.Memory.update(data.id, { text: data.text });

    let visibility = "private";
    if (data.project_id) {
      const project = await base44.entities.Project.get(data.project_id).catch(() => null);
      visibility = project?.visibility === "team" ? "team" : "private";
    }

    return base44.entities.Memory.create({
      text: data.text,
      visibility,
      ...(data.project_id ? { project_id: data.project_id } : {}),
    });
  });

export const listAssets = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.Asset.list({ sort: "-created_date", limit: 100 })),
  );

export const saveAsset = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      title: z.string().trim().min(1).max(120),
      content: z.string().min(1).max(60000),
      kind: z.enum(["answer", "report", "table", "note"]).optional(),
      source: z.string().max(30).optional(),
      source_id: z.string().max(60).optional(),
      agent_name: z.string().max(80).optional(),
    }),
  )
  .handler(async ({ data, context }) => context.getBase44().entities.Asset.create(data));

export const deleteAsset = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await context
      .getBase44()
      .entities.Asset.delete(data.id)
      .catch((error) => {
        if (error?.status !== 404) throw error;
      });
    return { ok: true };
  });

/** Searches everything saved: threads, messages, deliverables, memories and assets. */
export const searchAll = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ q: z.string().trim().min(2).max(120) }))
  .handler(async ({ data, context }) => {
    const empty = { query: data.q, threads: [], messages: [], deliverables: [], memories: [], assets: [] };
    const terms = termsOf(data.q);
    if (!terms.length) return empty;

    const base44 = context.getBase44();
    const [threadRecords, messageRecords, deliverableRecords, memoryRecords, assetRecords] = await Promise.all([
      base44.entities.Thread.list({ sort: "-updated_date", limit: 100 }),
      base44.entities.Message.list({ sort: "-created_date", limit: 300 }),
      base44.entities.Deliverable.list({ sort: "-created_date", limit: 60 }),
      base44.entities.Memory.list({ sort: "-created_date", limit: 200 }),
      base44.entities.Asset.list({ sort: "-created_date", limit: 100 }),
    ]);

    const threads = asList(threadRecords);
    const titles = new Map(threads.map((thread) => [thread.id, thread.title]));

    const pick = (items, mapper) =>
      items
        .map(mapper)
        .filter((item) => item && item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8)
        .map(({ score: _score, ...rest }) => rest);

    return {
      query: data.q,
      threads: pick(threads, (thread) => {
        const score = scoreOf(thread.title, terms) + scoreOf(thread.preview, terms) * 0.5;
        return {
          id: thread.id,
          title: thread.title,
          snippet: snippetOf(thread.preview || thread.title, data.q),
          score,
        };
      }),
      messages: pick(asList(messageRecords), (message) => ({
        id: message.id,
        thread_id: message.thread_id,
        thread_title: titles.get(message.thread_id) ?? "Conversation",
        role: message.role,
        snippet: snippetOf(message.content, data.q),
        score: scoreOf(message.content, terms),
      })),
      deliverables: pick(asList(deliverableRecords), (item) => ({
        id: item.id,
        agent_id: item.agent_id,
        title: item.title || item.task,
        snippet: snippetOf(item.content, data.q),
        score: scoreOf(`${item.title ?? ""} ${item.task ?? ""}`, terms) + scoreOf(item.content, terms),
      })),
      memories: pick(asList(memoryRecords), (memory) => ({
        id: memory.id,
        snippet: snippetOf(memory.text, data.q),
        score: scoreOf(memory.text, terms),
      })),
      assets: pick(asList(assetRecords), (asset) => ({
        id: asset.id,
        title: asset.title,
        kind: asset.kind ?? "answer",
        snippet: snippetOf(asset.content, data.q),
        score: scoreOf(`${asset.title ?? ""}`, terms) + scoreOf(asset.content, terms),
      })),
    };
  });

export const listSkills = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) =>
    asList(await context.getBase44().entities.Skill.list({ sort: "-updated_date", limit: 50 })),
  );

export const saveSkill = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().trim().min(1).max(60),
      description: z.string().trim().max(240).optional(),
      instructions: z.string().trim().min(20).max(8000),
      visibility: z.enum(["private", "team"]).optional(),
    }),
  )
  .handler(async ({ data: { id, ...patch }, context }) => {
    const base44 = context.getBase44();
    if (id) return base44.entities.Skill.update(id, patch);
    return base44.entities.Skill.create(patch);
  });

export const deleteSkill = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await context
      .getBase44()
      .entities.Skill.delete(data.id)
      .catch((error) => {
        if (error?.status !== 404) throw error;
      });
    return { ok: true };
  });

export const stopDeliverable = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await context.getBase44().entities.Deliverable.update(data.id, { status: "failed" });
    return { ok: true };
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await context
      .getBase44()
      .entities.Memory.delete(data.id)
      .catch((error) => {
        if (error?.status !== 404) throw error;
      });
    return { ok: true };
  });

// ---- Workspace backup: everything a workspace holds, minus provider keys ----

const BACKUP_FIELDS = {
  projects: ["name", "description", "instructions", "visibility"],
  skills: ["name", "description", "instructions", "visibility"],
  agents: [
    "name",
    "description",
    "instructions",
    "model_id",
    "focus_mode",
    "super_agent",
    "skill_ids",
    "visibility",
  ],
  threads: [
    "title",
    "preview",
    "model_id",
    "agent_id",
    "project_id",
    "auto_route",
    "focus_mode",
    "message_count",
    "parent_thread_id",
    "branch_from_message_id",
  ],
  project_files: ["project_id", "name", "chars", "chunk_count", "visibility"],
  messages: [
    "thread_id",
    "role",
    "content",
    "model_id",
    "model_name",
    "focus_mode",
    "sources",
    "follow_ups",
    "tokens_in",
    "tokens_out",
    "cost",
    "routing_reason",
  ],
  knowledge_chunks: ["project_id", "file_id", "file_name", "seq", "text", "visibility"],
  memories: ["text", "project_id", "visibility"],
  assets: ["title", "kind", "content", "source", "source_id", "agent_name"],
  deliverables: ["agent_id", "agent_name", "task", "title", "content", "status", "steps", "sources"],
  arena_votes: [
    "prompt",
    "model_a_id",
    "model_a_name",
    "answer_a",
    "model_b_id",
    "model_b_name",
    "answer_b",
    "cost_a",
    "cost_b",
    "winner",
  ],
  usage_logs: ["model_id", "mode", "label", "tokens_in", "tokens_out", "cost"],
};

const BACKUP_ENTITIES = {
  projects: "Project",
  skills: "Skill",
  agents: "Agent",
  threads: "Thread",
  project_files: "ProjectFile",
  messages: "Message",
  knowledge_chunks: "KnowledgeChunk",
  memories: "Memory",
  assets: "Asset",
  deliverables: "Deliverable",
  arena_votes: "ArenaVote",
  usage_logs: "UsageLog",
};

/** One restorable file of chats, projects, knowledge, memory, agents and votes. */
export const exportWorkspace = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const base44 = context.getBase44();
    const collections = {};

    for (const [key, fields] of Object.entries(BACKUP_FIELDS)) {
      const items = asList(
        await base44.entities[BACKUP_ENTITIES[key]].list({ sort: "created_date", limit: 1000 }),
      );
      collections[key] = items.map((item) => {
        const row = { source_id: item.id };
        for (const field of fields) {
          if (item[field] !== undefined && item[field] !== null) row[field] = item[field];
        }
        return row;
      });
    }

    const total = Object.values(collections).reduce((sum, rows) => sum + rows.length, 0);
    return { app: "byok", version: 1, exported_at: new Date().toISOString(), total, collections };
  });

/** Adds a backup back on top of the current workspace; nothing is deleted. */
export const restoreWorkspace = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      collections: z.record(z.string(), z.array(z.record(z.string(), z.any())).max(2000)),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const source = data.collections ?? {};
    const rowsOf = (key) =>
      (Array.isArray(source[key]) ? source[key] : []).filter((row) => row && typeof row === "object");

    const total = Object.keys(BACKUP_FIELDS).reduce((sum, key) => sum + rowsOf(key).length, 0);
    if (!total) throw new Error("That file has no workspace data in it.");
    if (total > 8000) throw new Error("That backup is too large to restore in one go.");

    const maps = { projects: {}, skills: {}, agents: {}, threads: {}, project_files: {} };
    const counts = {};

    const clean = (key, row, remap = {}) => {
      const payload = {};
      for (const field of BACKUP_FIELDS[key]) {
        const value = row[field];
        if (value === undefined || value === null) continue;
        const mapped = remap[field] ? remap[field](value) : value;
        if (mapped === undefined) continue;
        payload[field] = mapped;
      }
      return payload;
    };

    const createEach = async (key, remap, needs) => {
      let created = 0;
      for (const row of rowsOf(key)) {
        const payload = clean(key, row, remap);
        if (!needs.every((field) => payload[field] !== undefined)) continue;
        try {
          const record = await base44.entities[BACKUP_ENTITIES[key]].create(payload);
          if (row.source_id) maps[key][row.source_id] = record.id;
          created += 1;
        } catch {
          // One unusable row must not stop the rest of the restore.
        }
      }
      counts[key] = created;
    };

    const createBulk = async (key, remap, needs) => {
      const payloads = rowsOf(key)
        .map((row) => clean(key, row, remap))
        .filter((payload) => needs.every((field) => payload[field] !== undefined));
      let created = 0;
      for (let index = 0; index < payloads.length; index += 200) {
        const slice = payloads.slice(index, index + 200);
        try {
          await base44.entities[BACKUP_ENTITIES[key]].bulkCreate(slice);
          created += slice.length;
        } catch {
          // Keep going: the rest of the backup is still worth restoring.
        }
      }
      counts[key] = created;
    };

    await createEach("projects", {}, ["name"]);
    await createEach("skills", {}, ["name", "instructions"]);
    await createEach(
      "agents",
      {
        skill_ids: (value) =>
          Array.isArray(value) ? value.map((id) => maps.skills[id]).filter(Boolean) : [],
      },
      ["name", "instructions"],
    );
    await createEach(
      "threads",
      {
        project_id: (value) => maps.projects[value],
        agent_id: (value) => maps.agents[value],
        parent_thread_id: (value) => maps.threads[value],
        branch_from_message_id: () => undefined,
      },
      ["title"],
    );
    await createEach(
      "project_files",
      { project_id: (value) => maps.projects[value] },
      ["project_id", "name"],
    );
    await createBulk("messages", { thread_id: (value) => maps.threads[value] }, [
      "thread_id",
      "role",
      "content",
    ]);
    await createBulk(
      "knowledge_chunks",
      {
        project_id: (value) => maps.projects[value],
        file_id: (value) => maps.project_files[value],
      },
      ["project_id", "file_id", "text"],
    );
    await createBulk("memories", { project_id: (value) => maps.projects[value] }, ["text"]);
    await createBulk("assets", {}, ["title", "content"]);
    await createBulk("deliverables", { agent_id: (value) => maps.agents[value] }, ["task", "status"]);
    await createBulk("arena_votes", {}, ["prompt", "model_a_id", "model_b_id"]);
    await createBulk("usage_logs", {}, ["cost"]);

    return { counts, total: Object.values(counts).reduce((sum, value) => sum + value, 0) };
  });