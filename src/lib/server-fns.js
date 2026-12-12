import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { normalizeModels, PROVIDERS, resolveModel } from "@/lib/models";

const PROVIDER_IDS = Object.keys(PROVIDERS);

const asList = (result) => (Array.isArray(result) ? result : (result?.items ?? []));

export const listKeyStatus = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const keys = asList(await context.getBase44().entities.ProviderKey.list({ limit: 50 }));
    return keys.map((key) => ({
      provider: key.provider,
      last_four: key.last_four ?? "",
      updated_date: key.updated_date,
    }));
  });

export const saveKey = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ provider: z.enum(PROVIDER_IDS), api_key: z.string().trim().min(12).max(400) }))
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
    return { ok: true };
  });

export const deleteKey = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ provider: z.enum(PROVIDER_IDS) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const existing = await base44.entities.ProviderKey.filter({ provider: data.provider });
    if (existing.length) await base44.entities.ProviderKey.delete(existing[0].id);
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
    return { thread, messages };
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
  .validator(z.object({ thread_id: z.string(), message_id: z.string() }))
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
    await base44.entities.SharedAnswer.create({
      slug,
      question,
      answer: answer.content,
      sources: answer.sources ?? [],
      follow_ups: answer.follow_ups ?? [],
      model_name: resolveModel(normalizeModels(catalog?.models ?? []), answer.model_id).name,
    });
    return { slug };
  });

export const listModels = createServerFn({ method: "GET" }).handler(async ({ context }) => {
  const record = asList(
    await context.getBase44().entities.ModelCatalog.list({ limit: 1 }).catch(() => []),
  )[0];
  return {
    models: normalizeModels(record?.models ?? []),
    synced_at: record?.synced_at ?? null,
    note: record?.note ?? null,
  };
});

export const getShared = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(4).max(40) }))
  .handler(async ({ data, context }) => {
    const matches = asList(
      await context.getBase44().entities.SharedAnswer.filter({ slug: data.slug }, { limit: 1 }),
    );
    return matches[0] ?? null;
  });

const FOCUS_IDS = ["web", "academic", "writing", "deep", "swarm"];

const AgentInput = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(240).optional(),
  instructions: z.string().trim().min(10).max(8000),
  model_id: z.string().optional(),
  focus_mode: z.enum(FOCUS_IDS).optional(),
  super_agent: z.boolean().optional(),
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