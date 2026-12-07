import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { seedDatabase } from "./seed";

/**
 * Schema version. Bump this whenever the schema changes: the database is
 * rebuilt and re-seeded on the next request. Safe for a demo app; a real
 * product would use forward-only migrations.
 */
const SCHEMA_VERSION = 5;

const DEFAULT_DB_PATH = path.join(process.cwd(), "db", "portfolio.db");

declare global {
  // eslint-disable-next-line no-var
  var __portfolioDb: Database.Database | undefined;
}

const SCHEMA = `
CREATE TABLE clients (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_role TEXT NOT NULL,
  industry TEXT NOT NULL,
  location TEXT NOT NULL,
  since TEXT NOT NULL
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('client','admin')),
  client_id INTEGER REFERENCES clients(id),
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL
);

CREATE TABLE projects (
  id INTEGER PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id),
  name TEXT NOT NULL,
  summary TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','completed','paused')),
  budget_cents INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  target_date TEXT NOT NULL
);

CREATE TABLE milestones (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('done','active','upcoming')),
  amount_cents INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE invoices (
  id INTEGER PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id),
  project_id INTEGER REFERENCES projects(id),
  number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('draft','sent','paid')),
  subtotal_cents INTEGER NOT NULL,
  tax_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  issued_at TEXT NOT NULL,
  due_at TEXT NOT NULL,
  paid_at TEXT,
  memo TEXT NOT NULL
);

CREATE TABLE invoice_lines (
  id INTEGER PRIMARY KEY,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id),
  description TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_cents INTEGER NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE activity (
  id INTEGER PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id),
  project_id INTEGER REFERENCES projects(id),
  actor TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('milestone','invoice','note','deploy','file','comment')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE documents (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('seed','upload','paste')),
  pages INTEGER NOT NULL,
  word_count INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  owner_client_id INTEGER REFERENCES clients(id)
);

CREATE TABLE chunks (
  id INTEGER PRIMARY KEY,
  document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL,
  heading TEXT NOT NULL,
  content TEXT NOT NULL
);

CREATE TABLE tickets (
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  company TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email','chat','form')),
  status TEXT NOT NULL CHECK (status IN ('open','pending','resolved')),
  category TEXT,
  priority TEXT CHECK (priority IN ('urgent','high','normal','low')),
  sentiment TEXT NOT NULL,
  confidence REAL,
  rationale TEXT,
  draft_reply TEXT,
  ai_state TEXT NOT NULL CHECK (ai_state IN ('pending','ready')),
  assignee TEXT,
  sla_minutes INTEGER NOT NULL,
  sla_due_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE TABLE ticket_messages (
  id INTEGER PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author TEXT NOT NULL CHECK (author IN ('customer','agent')),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE outbox (
  id INTEGER PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  sent_at TEXT NOT NULL
);

CREATE TABLE quotes (
  id INTEGER PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  client_name TEXT NOT NULL,
  client_company TEXT NOT NULL,
  client_email TEXT NOT NULL,
  client_address TEXT NOT NULL,
  issue_date TEXT NOT NULL,
  valid_until TEXT NOT NULL,
  tax_rate REAL NOT NULL,
  discount_kind TEXT NOT NULL CHECK (discount_kind IN ('none','fixed','percent')),
  discount_value REAL NOT NULL,
  notes TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','sent','accepted')),
  subtotal_cents INTEGER NOT NULL,
  discount_cents INTEGER NOT NULL,
  tax_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE quote_items (
  id INTEGER PRIMARY KEY,
  quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_cents INTEGER NOT NULL,
  position INTEGER NOT NULL
);

CREATE INDEX idx_milestones_project ON milestones(project_id, position);
CREATE INDEX idx_invoices_client ON invoices(client_id, issued_at);
CREATE INDEX idx_invoice_lines_invoice ON invoice_lines(invoice_id, position);
CREATE INDEX idx_activity_client ON activity(client_id, created_at);
CREATE INDEX idx_chunks_document ON chunks(document_id, ordinal);
CREATE INDEX idx_tickets_status ON tickets(status, created_at);
CREATE INDEX idx_ticket_messages_ticket ON ticket_messages(ticket_id, created_at);
CREATE INDEX idx_quote_items_quote ON quote_items(quote_id, position);

-- Phase two ---------------------------------------------------------------

CREATE TABLE invoice_extractions (
  id INTEGER PRIMARY KEY,
  supplier TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  invoice_date TEXT,
  due_date TEXT,
  currency TEXT NOT NULL DEFAULT 'USD',
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  tax_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  confidence_json TEXT NOT NULL DEFAULT '{}',
  source TEXT NOT NULL CHECK (source IN ('upload','paste','seed')),
  created_at TEXT NOT NULL
);

CREATE TABLE invoice_extraction_lines (
  id INTEGER PRIMARY KEY,
  extraction_id INTEGER NOT NULL REFERENCES invoice_extractions(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity REAL NOT NULL,
  unit_cents INTEGER NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE sync_shop_records (
  id INTEGER PRIMARY KEY,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sync_accounting_records (
  id INTEGER PRIMARY KEY,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sync_runs (
  id INTEGER PRIMARY KEY,
  started_at TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  total INTEGER NOT NULL,
  matched INTEGER NOT NULL,
  mismatched INTEGER NOT NULL
);

CREATE TABLE sync_pairs (
  id INTEGER PRIMARY KEY,
  run_id INTEGER NOT NULL REFERENCES sync_runs(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  shop_price_cents INTEGER,
  accounting_price_cents INTEGER,
  shop_qty INTEGER,
  accounting_qty INTEGER,
  status TEXT NOT NULL CHECK (status IN ('matched','price_drift','quantity_drift','missing_shop','missing_accounting','duplicate')),
  detail TEXT NOT NULL,
  resolution TEXT CHECK (resolution IN ('shop','accounting','ignored')),
  resolved_at TEXT,
  note TEXT
);

CREATE TABLE sync_decisions (
  id INTEGER PRIMARY KEY,
  run_id INTEGER NOT NULL REFERENCES sync_runs(id),
  pair_id INTEGER NOT NULL REFERENCES sync_pairs(id),
  sku TEXT NOT NULL,
  action TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE stock_items (
  id INTEGER PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  supplier TEXT NOT NULL,
  supplier_email TEXT NOT NULL,
  unit TEXT NOT NULL,
  on_hand INTEGER NOT NULL,
  reorder_point INTEGER NOT NULL,
  reorder_qty INTEGER NOT NULL,
  unit_cost_cents INTEGER NOT NULL,
  lead_days INTEGER NOT NULL,
  usage_30d INTEGER NOT NULL
);

CREATE TABLE purchase_orders (
  id INTEGER PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  supplier TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','sent')),
  created_at TEXT NOT NULL,
  sent_at TEXT,
  total_cents INTEGER NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE purchase_order_lines (
  id INTEGER PRIMARY KEY,
  po_id INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  item_id INTEGER REFERENCES stock_items(id),
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_cost_cents INTEGER NOT NULL
);

CREATE TABLE po_outbox (
  id INTEGER PRIMARY KEY,
  po_id INTEGER NOT NULL REFERENCES purchase_orders(id),
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  sent_at TEXT NOT NULL
);

CREATE TABLE api_orders (
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  customer TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','paid','shipped','cancelled')),
  total_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE api_order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES api_orders(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_cents INTEGER NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE api_request_log (
  id INTEGER PRIMARY KEY,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  status INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  request_body TEXT NOT NULL DEFAULT '',
  response_body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE webhook_events (
  id INTEGER PRIMARY KEY,
  event_id TEXT NOT NULL,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  headers_json TEXT NOT NULL,
  body TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  signature TEXT NOT NULL,
  signature_valid INTEGER,
  received_at TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('seed','endpoint','replay')),
  replay_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE meeting_digests (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  meeting_date TEXT NOT NULL,
  attendees_json TEXT NOT NULL,
  transcript TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('seed','paste','upload')),
  summary TEXT NOT NULL,
  decisions_json TEXT NOT NULL,
  actions_json TEXT NOT NULL,
  risks_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_extraction_lines_extraction ON invoice_extraction_lines(extraction_id, position);
CREATE INDEX idx_sync_pairs_run ON sync_pairs(run_id, status);
CREATE INDEX idx_sync_decisions_run ON sync_decisions(run_id, created_at);
CREATE INDEX idx_po_lines_po ON purchase_order_lines(po_id, id);
CREATE INDEX idx_api_order_items_order ON api_order_items(order_id, position);
CREATE INDEX idx_api_request_log_created ON api_request_log(created_at);
CREATE INDEX idx_webhook_events_received ON webhook_events(received_at);
`;

function dropAll(db: Database.Database) {
  const tables = [
    "meeting_digests",
    "webhook_events",
    "api_request_log",
    "api_order_items",
    "api_orders",
    "po_outbox",
    "purchase_order_lines",
    "purchase_orders",
    "stock_items",
    "sync_decisions",
    "sync_pairs",
    "sync_runs",
    "sync_accounting_records",
    "sync_shop_records",
    "invoice_extraction_lines",
    "invoice_extractions",
    "quote_items",
    "quotes",
    "outbox",
    "ticket_messages",
    "tickets",
    "chunks",
    "documents",
    "activity",
    "invoice_lines",
    "invoices",
    "milestones",
    "projects",
    "users",
    "clients",
  ];

  for (const table of tables) {
    db.exec(`DROP TABLE IF EXISTS ${table}`);
  }
}

function initialise(db: Database.Database) {
  const current = db.pragma("user_version", { simple: true }) as number;
  if (current === SCHEMA_VERSION) return;

  db.pragma("foreign_keys = OFF");
  const rebuild = db.transaction(() => {
    dropAll(db);
    db.exec(SCHEMA);
    seedDatabase(db);
    db.pragma(`user_version = ${SCHEMA_VERSION}`);
  });

  try {
    rebuild();
  } finally {
    db.pragma("foreign_keys = ON");
  }
}

/**
 * Lazily opens and seeds the SQLite file. No side effects at import time, so
 * `next build` can type-check routes without touching the database.
 */
export function getDb(): Database.Database {
  if (globalThis.__portfolioDb) return globalThis.__portfolioDb;

  const dbPath = process.env.DATABASE_PATH
    ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
    : DEFAULT_DB_PATH;

  mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.pragma("foreign_keys = ON");
  initialise(db);

  globalThis.__portfolioDb = db;
  return db;
}
