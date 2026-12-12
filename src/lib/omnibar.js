/** Command-surface parsing: @agent, #project, /skill and a pasted URL. */

export const DESTINATIONS = [
  { to: "/", label: "New chat", hint: "Ask a fresh question" },
  { to: "/agents", label: "Agents", hint: "Instructions, model and research mode" },
  { to: "/skills", label: "Skills", hint: "Reusable instruction bundles" },
  { to: "/projects", label: "Projects", hint: "Group chats, documents and memory" },
  { to: "/team", label: "Team", hint: "Shared agents, skills, keys and projects" },
  { to: "/memory", label: "Memory", hint: "Facts injected into every prompt" },
  { to: "/arena", label: "Arena", hint: "Two models, one prompt, your vote" },
  { to: "/usage", label: "Usage", hint: "Spend per day and per model" },
  { to: "/settings", label: "API keys & settings", hint: "Keys, budget, workspace mode" },
  { to: "/roadmap", label: "Roadmap", hint: "What shipped and what is next" },
];

export const slugify = (name = "") =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export function parseCommand(raw = "") {
  const tokens = String(raw).trim().split(/\s+/).filter(Boolean);
  const picked = { agent: null, project: null, skill: null };
  const rest = [];

  for (const token of tokens) {
    const head = token[0];
    const value = token.slice(1).toLowerCase();
    if (head === "@") picked.agent = value;
    else if (head === "#") picked.project = value;
    else if (head === "/") picked.skill = value;
    else rest.push(token);
  }

  const query = rest.join(" ").trim();
  return { ...picked, query, url: (query.match(/https?:\/\/\S+/i) ?? [])[0] ?? null };
}

const trim = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const matching = (list, term) =>
  list.filter((item) => !term || slugify(item.name).includes(term)).slice(0, 5);

export function buildItems({ parsed, agents = [], projects = [], skills = [] }) {
  const items = [];

  if (parsed.query) {
    items.push({
      kind: "ask",
      label: `Ask “${trim(parsed.query, 64)}”`,
      hint: parsed.url ? "Read this page with your models" : "Send this as a new question",
    });
  }

  if (parsed.agent !== null) {
    for (const agent of matching(agents, parsed.agent)) {
      items.push({
        kind: "agent",
        label: agent.name,
        hint: agent.description || "Agent",
        token: `@${slugify(agent.name)}`,
      });
    }
  }

  if (parsed.project !== null) {
    for (const project of matching(projects, parsed.project)) {
      items.push({
        kind: "project",
        label: project.name,
        hint: project.description || "Project",
        token: `#${slugify(project.name)}`,
      });
    }
  }

  if (parsed.skill !== null) {
    for (const skill of matching(skills, parsed.skill)) {
      items.push({
        kind: "skill",
        label: skill.name,
        hint: skill.description || "Skill",
        token: `/${slugify(skill.name)}`,
      });
    }
  }

  const term = parsed.query.toLowerCase();
  for (const destination of DESTINATIONS) {
    if (!term || destination.label.toLowerCase().includes(term)) {
      items.push({ kind: "page", to: destination.to, label: destination.label, hint: destination.hint });
    }
  }

  return items;
}

export function resolvePicks(parsed, { agents = [], projects = [], skills = [] } = {}) {
  const find = (list, term) => {
    if (term === null || term === "") return null;
    return (
      list.find((item) => slugify(item.name) === term) ??
      list.find((item) => slugify(item.name).startsWith(term)) ??
      null
    );
  };
  return {
    agent: find(agents, parsed.agent),
    project: find(projects, parsed.project),
    skill: find(skills, parsed.skill),
  };
}