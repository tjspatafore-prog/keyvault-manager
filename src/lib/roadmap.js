export const STATUSES = [
  { id: "planned", label: "Planned" },
  { id: "building", label: "Building" },
  { id: "shipped", label: "Shipped" },
];

export const DECISIONS = [
  {
    title: "Useful, private, capable",
    body: "Every phase has to earn its place on all three: it must improve an ordinary day, keep the data boundary visible, and leave the powerful path reachable instead of hidden.",
  },
  {
    title: "Hybrid by workspace",
    body: "Each workspace is explicitly local-only or synced. The choice is made once, shown at the top of the workspace, and never changed silently.",
  },
  {
    title: "Small shippable phases",
    body: "Nothing enters a phase unless it can ship on its own with acceptance criteria, a rollback, and no dependency on a later phase to be useful.",
  },
];

export const STORAGE_MODES = [
  {
    name: "Local-only workspace",
    body: "Chats, files and memory live in the browser. Nothing leaves the device except the prompt you send to the model. No sync, no other devices, gone if browser data is cleared.",
  },
  {
    name: "Synced workspace",
    body: "The same workspace is stored in your account, encrypted with a key derived from your passphrase before it leaves the browser. Losing the passphrase loses the data, and a new device needs the passphrase to enrol.",
  },
  {
    name: "Provider keys (unchanged for now)",
    body: "Keys stay where they are today: in your own key records, used server-side per request and never sent to the browser. Moving keys to device-only storage is a decision inside Phase 1, not a side effect of it.",
  },
];

export const STAGES = [
  {
    slug: "foundation",
    name: "Foundation & guardrails",
    tagline: "Trust rails before any new surface",
    window: "Phase 1",
    effort: "~2 weeks",
    scope: [
      "Two-minute setup: one key, a live test-and-latency check, and a starter pack by role",
      "Cost estimate shown before Deep Research, Swarm and agent runs, with a hard per-run and daily budget",
      "Workspace storage mode chosen at creation and visible everywhere it matters",
      "Calm home: advanced modes collapsed behind one toggle instead of laid out on arrival",
    ],
    acceptance: [
      "A new user reaches their first real answer in under two minutes without reading docs",
      "A heavy run cannot start past the budget, and the estimate is within 2× of the final cost",
      "Every workspace states whether it is local-only or synced, and that cannot change without confirmation",
    ],
    risks: [
      "Estimates depend on the price catalog staying current",
      "Budget enforcement must be server-side accounting, not a client-side check",
    ],
    storage: "Local-only vs synced must exist before projects, memory or RAG store anything.",
  },
  {
    slug: "brain",
    name: "Cost tracker, router, OpenRouter",
    tagline: "The fastest daily win for a BYOK user",
    window: "Phase 2",
    effort: "~2 weeks",
    scope: [
      "Tokens and estimated dollars on every answer, rolled up per day and per model",
      "Smart router that picks the cheapest model that can hold the task, with the reason shown",
      "OpenRouter as a provider: one key, one hundred models, no new adapter per vendor",
      "Failover when a provider rate-limits or rejects a key, with the switch logged",
    ],
    acceptance: [
      "Every answer displays input/output tokens and an estimated cost",
      "Daily totals reconcile with provider dashboards within about five percent",
      "A routed answer explains why that model was chosen and can be overridden per thread",
    ],
    risks: [
      "Streaming usage fields differ per provider and are sometimes absent",
      "OpenRouter model IDs drift and need the weekly catalog refresh",
    ],
    storage: "Cost history is small and belongs with the workspace, synced or local, matching that workspace.",
  },
  {
    slug: "context",
    name: "Projects, knowledge base, memory",
    tagline: "Make every chat and agent smarter than yesterday",
    window: "Phase 3",
    effort: "~3 weeks",
    scope: [
      "Projects that group chats, files and deliverables under one working context",
      "Knowledge base retrieval over project files with citations back to the source chunk",
      "Editable persistent memory: facts you can read, correct and delete, injected into every prompt",
      "Encrypted sync built on the Phase 1 storage decision, including export and recovery",
    ],
    acceptance: [
      "A project answer cites the exact uploaded document it used",
      "Every memory entry is visible, editable and deletable by its owner",
      "A local-only project sends nothing but the prompt to a provider, provably in the request log",
      "An export of a workspace can be re-imported without loss",
    ],
    risks: [
      "Embedding cost and chunk quality decide whether RAG feels magic or useless",
      "Conflict handling when two devices edit the same synced workspace",
      "Passphrase recovery has no safe server-side shortcut and must be explained up front",
    ],
    storage: "The first phase where local-only and synced diverge for real; both paths ship together.",
  },
  {
    slug: "action",
    name: "MCP tools, skills, agent checkpoints",
    tagline: "From answering to doing, without losing the thread",
    window: "Phase 4",
    effort: "~3 weeks",
    scope: [
      "MCP connector for remote tool servers, brokered through the server so browser limits do not apply",
      "Skills manager: reusable instruction bundles an agent can load on demand",
      "Durable checkpoints that persist every agent step so a run survives a refresh",
      "Approve-each-tool-call review with an audit trail of what was called and what came back",
    ],
    acceptance: [
      "A tool call cannot run until it is approved, and every call is visible afterwards",
      "An agent run paused by a closed tab resumes at the same step",
      "A step can be rewound and re-run with different instructions without losing the earlier branch",
    ],
    risks: [
      "Remote MCP transports and auth need a proxy with its own secrets model",
      "Checkpoints can grow large and need pruning rules",
    ],
    storage: "Tool audit logs and checkpoints follow the workspace mode; a local-only workspace keeps them on device.",
  },
  {
    slug: "experience",
    name: "Omnibar, arena, branching, exports",
    tagline: "The flagship chat experience",
    window: "Phase 5",
    effort: "~3 weeks",
    scope: [
      "One command surface that understands @agent, /skill, #project and a pasted URL",
      "Side-by-side model arena with the same prompt, then a vote and a saved winner",
      "Conversation branching from any message, so a wrong turn never costs the thread",
      "Export studio: slide deck, DOCX, XLSX, and read-only share links with expiry or a password",
    ],
    acceptance: [
      "Every destination in the app is reachable from the command surface",
      "A branch preserves its parent thread and can be compared side by side",
      "A deliverable exports to three formats and a share link can be revoked",
    ],
    risks: [
      "Document export fidelity is a long tail of formatting work",
      "Branching changes the thread data model and needs a migration",
    ],
    storage: "Arena votes and branches are workspace data like any other thread.",
  },
  {
    slug: "studios",
    name: "Asset graph and data studios",
    tagline: "No siloed tabs, every output reusable",
    window: "Phase 6",
    effort: "~4 weeks",
    scope: [
      "Every output becomes an asset: research report, deck, chart, table, image, SQL result",
      "Any studio can reference any asset or prior chat through @mentions",
      "Image studio with iterations saved back to the project",
      "Python data interpreter running in the browser, plus SQLite over saved tables",
    ],
    acceptance: [
      "A research report can be turned into a deck, a dashboard or a knowledge-base entry in one click",
      "A Python cell reads an uploaded CSV, charts it, and saves the chart as an asset",
      "An asset is findable from any studio and shows what it was made from",
    ],
    risks: [
      "Pyodide startup and bundle size on first use",
      "Browser SQLite persistence limits without a local bridge",
      "The asset graph can sprawl without a strict object model",
    ],
    storage: "Assets are large; local-only keeps them in the browser, synced stores encrypted blobs with a size cap.",
  },
  {
    slug: "reach",
    name: "Importers, redaction, monitors, channels",
    tagline: "Meet users where they already work",
    window: "Phase 7",
    effort: "~4 weeks",
    scope: [
      "Import a ChatGPT or Claude export and keep the history, instructions and memories",
      "Redaction shield that masks emails, keys and client names before a prompt leaves, then restores them locally",
      "Background monitors on a schedule with a notification and a saved report",
      "Messaging channels so an agent answers from a phone, plus semantic search over everything saved",
    ],
    acceptance: [
      "An imported conversation opens with its original messages intact",
      "A redacted prompt shows placeholders in the outgoing request and the answer arrives unmasked",
      "A monitor fires on schedule and leaves a readable report in its project",
    ],
    risks: [
      "Redaction false positives can damage an answer and need an easy override",
      "Channel bots add their own auth, rate limits and privacy surface",
      "Desktop bridge needs signing and distribution work outside the browser",
    ],
    storage: "Imported history obeys the workspace mode; channels need a synced workspace to reach a phone.",
  },
  {
    slug: "teams",
    name: "Teams and self-hosting",
    tagline: "Only after the single-user product earns it",
    window: "Phase 8",
    effort: "Later",
    scope: [
      "Shared agents, skills and knowledge bases with per-seat or team key policies",
      "Role-scoped access to shared resources without changing personal workspace behaviour",
      "One-click self-hosting for buyers who need to own the whole stack",
    ],
    acceptance: [
      "A personal workspace behaves identically whether or not teams are enabled",
      "A team key is never readable by a member who only has usage rights",
      "A self-hosted instance passes the same smoke tests as the hosted one",
    ],
    risks: [
      "Shared keys turn a personal tool into a billing and permissions product",
      "Self-hosting multiplies the support surface",
    ],
    storage: "Shared workspaces must be synced; local-only stays a personal-workspace feature.",
  },
];

export const ALREADY_LIVE = [
  "Multi-provider BYOK chat with your own keys",
  "Web and academic search with cited answers",
  "Deep research and multi-model swarm",
  "File, image and PDF attachments read natively by the model",
  "Custom agents with instructions, model and research mode",
  "Autonomous agent tasks that save a finished deliverable",
];