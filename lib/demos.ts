export type Track = "AI" | "Backend" | "Ops";

export interface Demo {
  slug: string;
  index: number;
  title: string;
  track: Track;
  built: boolean;
  pitch: string;
  problem: string;
  tags: string[];
  stack: string[];
  highlights: string[];
  scope: string;
}

export const TRACKS: Track[] = ["AI", "Backend", "Ops"];

export const DEMOS: Demo[] = [
  {
    slug: "client-portal",
    index: 1,
    title: "Client Portal",
    track: "Backend",
    built: true,
    pitch:
      "A client-facing account area with live milestones, invoice states and one shared activity log.",
    problem:
      "Status lives in email threads and Friday slide decks. A portal ends the “where are we?” round trip and gives retainer clients a reason to trust the invoice.",
    tags: ["Cookie sessions", "SQLite", "Server actions", "Invoicing"],
    stack: ["Next.js App Router", "better-sqlite3", "Server actions"],
    highlights: [
      "Signed cookie sessions with separate client and studio-admin roles",
      "Projects with ordered milestones, progress and per-stage value",
      "Invoices with paid, sent and overdue states plus line-item detail",
      "Admin view toggle: portfolio-wide aging, revenue and a mark-paid action",
    ],
    scope: "4 screens · authentication · admin mode",
  },
  {
    slug: "doc-qa",
    index: 2,
    title: "Document Q&A",
    track: "AI",
    built: true,
    pitch:
      "Upload contracts or runbooks, ask in plain English, and get an answer that cites the exact passage it used.",
    problem:
      "The answer is usually buried in a 40-page PDF nobody re-reads. Cited retrieval makes policy usable by an account manager — and checkable by their lawyer.",
    tags: ["PDF ingestion", "Chunking", "Retrieval", "Citations"],
    stack: ["Next.js route handlers", "SQLite retrieval", "OpenAI-compatible"],
    highlights: [
      "PDF text extraction plus paste-in ingestion with automatic chunking",
      "Deterministic mock retrieval and answers when no API key is present",
      "Inline numbered citations with a passage inspector and relevance scores",
      "Per-document scoping, suggested questions and staged indexing feedback",
    ],
    scope: "3-panel workspace · file ingestion · cited chat",
  },
  {
    slug: "triage-inbox",
    index: 3,
    title: "Triage Inbox",
    track: "AI",
    built: true,
    pitch:
      "A support queue where every ticket arrives classified, prioritised and drafted, with SLA clocks the team can see.",
    problem:
      "Small support teams break their first-response promise the moment volume spikes. Triage removes the blank-page tax without handing judgement to a model.",
    tags: ["Classification", "Draft replies", "SLA timers", "Bulk actions"],
    stack: ["Next.js route handlers", "SQLite", "Server actions"],
    highlights: [
      "Twelve seeded conversations with realistic customers and history",
      "AI category, priority, confidence and a rationale per ticket",
      "Editable drafted reply, mock outbox and thread history",
      "Live SLA countdowns, filters, bulk assign, resolve and re-triage",
    ],
    scope: "Queue + detail + outbox · 12 seeded tickets",
  },
  {
    slug: "quote-builder",
    index: 4,
    title: "Quote Builder",
    track: "Ops",
    built: true,
    pitch:
      "Line-item quoting for a trades business: live totals, tax and discounts, saved quotes and a print-ready PDF.",
    problem:
      "Quotes built in spreadsheets take forty minutes and arrive off-brand. This gets a correct, consistent quote out in five — and keeps every revision.",
    tags: ["Forms & validation", "Live totals", "Print stylesheet", "SQLite"],
    stack: ["Next.js App Router", "React state", "Server actions", "Print CSS"],
    highlights: [
      "Editable line items with quantity, unit price and running totals",
      "Percentage or fixed discounts, tax rate and deposit-free totals",
      "Server-side revalidation, numbered quotes and a saved-quote history",
      "A4 print stylesheet that turns the live preview into a clean PDF",
    ],
    scope: "Builder + paper preview + saved quotes",
  },
  {
    slug: "meeting-digest",
    index: 5,
    title: "Meeting Digest",
    track: "AI",
    built: true,
    pitch:
      "Turns a call transcript into decisions, action items with owners and due dates, risks and a follow-up recap.",
    problem:
      "Action items die in call notes. Structured extraction makes every commitment traceable to a person and a date instead of a memory.",
    tags: ["Transcripts", "Structured output", "Extractive AI", "Action items"],
    stack: ["Next.js route handlers", "Deterministic extraction", "SQLite"],
    highlights: [
      "Paste a transcript or upload a .txt/.vtt file, then review the digest",
      "Decisions, risks and action items with owners and due dates pulled from the text",
      "A deterministic extractive mock that never invents a commitment",
      "Saved digests with the original transcript kept alongside",
    ],
    scope: "Transcript intake · digest review · saved history",
  },
  {
    slug: "invoice-extractor",
    index: 6,
    title: "Invoice Extractor",
    track: "AI",
    built: true,
    pitch:
      "Supplier PDFs in, structured line items out, with a confidence score, a correction step and spend totals by supplier.",
    problem:
      "Finance teams re-key hundreds of supplier invoices a month. Confidence-scored extraction with review removes most of that work without hiding mistakes.",
    tags: ["PDF parsing", "Confidence scores", "Human-in-the-loop", "Spend totals"],
    stack: ["unpdf", "Deterministic field extraction", "Server actions", "SQLite"],
    highlights: [
      "Upload a text-based invoice PDF or paste the invoice body",
      "Per-field confidence, visible warnings and an editable review form",
      "Save corrected extractions with their line items to SQLite",
      "Spend by supplier and month, with recent extraction history",
    ],
    scope: "Intake · field review · saved invoices · spend chart",
  },
  {
    slug: "webhook-inspector",
    index: 7,
    title: "Webhook Inspector",
    track: "Backend",
    built: true,
    pitch:
      "A capture endpoint, durable event log, pretty JSON view and HMAC signature checker with one-click replay.",
    problem:
      "Third-party webhooks fail silently. A durable inspector turns “it just didn’t fire” into a stored request, a response body and a retry button.",
    tags: ["Webhooks", "Replay", "HMAC verification", "JSON inspector"],
    stack: ["Route handlers", "HMAC-SHA256", "SQLite", "Server actions"],
    highlights: [
      "A real receiving endpoint that stores method, headers, body and size",
      "Signature verification against a seeded signing secret, with pass/fail detail",
      "Pretty-printed JSON and header inspection for every event",
      "Replay an event and keep a replay count alongside the original",
    ],
    scope: "Capture endpoint · event log · signature check · replay",
  },
  {
    slug: "api-console",
    index: 8,
    title: "API Console",
    track: "Backend",
    built: true,
    pitch:
      "A small real REST API for orders plus a browser console that sends requests and shows status, timing and the stored history.",
    problem:
      "Teams ship API keys without giving customers a way to rotate them or understand why they are getting 429s.",
    tags: ["REST API", "Validation", "Request history", "Developer UX"],
    stack: ["Next.js route handlers", "JSON validation", "SQLite", "Request logging"],
    highlights: [
      "GET and POST /api/v1/orders plus GET and PATCH /api/v1/orders/:id",
      "Server-side validation with useful 400/404 responses, never client-only checks",
      "Editable JSON body, endpoint picker and status/timing/response panel",
      "Every request logged with its status and response for the history table",
    ],
    scope: "REST resource · console · request log",
  },
  {
    slug: "sync-engine",
    index: 9,
    title: "Sync Engine",
    track: "Backend",
    built: true,
    pitch:
      "Reconciles a seeded storefront against an accounting export, flags price and quantity drift, missing records and duplicates, and logs every resolution.",
    problem:
      "Manual exports drift quietly. A visible reconciliation queue keeps two systems honest without a nightly CSV ritual.",
    tags: ["Reconciliation", "Conflict rules", "Audit log", "Run history"],
    stack: ["Matching rules", "Server actions", "SQLite", "Run snapshots"],
    highlights: [
      "Two seeded systems with realistic SKU-level differences",
      "A matching run that pairs records and flags drift, gaps and duplicates",
      "Per-record resolution with accept-shop, accept-accounting or ignore, written to a decision log",
      "Run history with matched, mismatched and resolved counts",
    ],
    scope: "Matching run · resolution queue · decision audit",
  },
  {
    slug: "reorder-ops",
    index: 10,
    title: "Reorder Ops",
    track: "Ops",
    built: true,
    pitch:
      "Stock levels, reorder points and days of cover, with a suggested purchase order you can edit and send to a mock outbox.",
    problem:
      "Stockouts and dead inventory come from the same blind spot: no shared view of what to reorder, from whom, and by when.",
    tags: ["Inventory", "Days of cover", "Purchase orders", "Supplier lead times"],
    stack: ["better-sqlite3", "Server actions", "Editable PO draft"],
    highlights: [
      "Ten seeded SKUs with reorder points, lead times and recent usage",
      "Below-threshold suggestions with editable order quantities",
      "Days-of-cover estimates derived from the last 30 days of usage",
      "Send a purchase order to a mock outbox and keep the PO history",
    ],
    scope: "Stock view · suggested PO · outbox history",
  },
];

export const BUILT_DEMOS = DEMOS.filter((demo) => demo.built);

export function getDemo(slug: string): Demo | undefined {
  return DEMOS.find((demo) => demo.slug === slug);
}

export function demosByTrack(track: Track): Demo[] {
  return DEMOS.filter((demo) => demo.track === track);
}
