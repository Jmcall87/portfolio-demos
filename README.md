# Portfolio Demos — Joshua Mcallister

Ten working product demos for AI integration, backend/API and internal-tool work, built as a
freelance portfolio. Every demo has real SQLite state, real forms, server-side validation and a
deliberate empty state. Nothing is a static mock-up, and the whole app runs with no API key.

**Repository:** [github.com/Jmcall87/portfolio-demos](https://github.com/Jmcall87/portfolio-demos)

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · better-sqlite3 ·
recharts · lucide-react · unpdf.

---

## Run it locally

Requires Node.js 20+ (tested on Node 24) and npm.

```bash
git clone https://github.com/Jmcall87/portfolio-demos.git
cd portfolio-demos
npm install
npm run dev
```

Open <http://localhost:3000>. On the first request the app creates and seeds
`db/portfolio.db` automatically — there is no migration or external database to configure.
The generated database is ignored by git and never committed.

To force a clean seed before starting:

```bash
npm run db:reset   # deletes the local database; it is rebuilt on the next request
npm run dev
```

Production build:

```bash
npm run build
npm start
```

Useful checks:

```bash
npm run typecheck   # tsc --noEmit
npm run build
```

### Optional environment

Copy `.env.example` to `.env` only if you want to override something. Nothing is required.

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Enables the live OpenAI-compatible provider for document Q&A and triage. Unset → deterministic mock. |
| `OPENAI_BASE_URL` | Defaults to `https://api.openai.com/v1`. |
| `OPENAI_MODEL` | Defaults to `gpt-4o-mini`. |
| `SESSION_SECRET` | Signs the demo session cookie. A development fallback is used if unset. |
| `DATABASE_PATH` | Overrides the SQLite file location. |

Every AI call is server-side in `app/api/**`. The key never reaches the browser. If a live call
fails, the route falls back to the deterministic mock and says so in the UI.

### Demo login

The client portal is the only demo with a sign-in. The login screen also has one-click account
buttons.

| Role | Email | Password |
| --- | --- | --- |
| Client — Meridian Labs | `dana.whitfield@meridianlabs.example` | `demo1234` |
| Studio admin — all clients | `mcallisterjjj1@gmail.com` | `demo1234` |

---

## The ten demos

| # | Demo | Track | Commercial problem it solves |
| --- | --- | --- | --- |
| 01 | **Client Portal** · `/demos/client-portal` | Backend | Clients chase project status in email threads; one private account area replaces the Friday update call. |
| 02 | **Document Q&A** · `/demos/doc-qa` | AI | Policy answers are buried in long PDFs; cited retrieval makes them self-serve and checkable. |
| 03 | **Triage Inbox** · `/demos/triage-inbox` | AI | Support teams break first-response promises as volume spikes; triage removes the blank-page tax. |
| 04 | **Quote Builder** · `/demos/quote-builder` | Ops | Trades quotes take forty minutes in spreadsheets; a correct, branded quote goes out in five. |
| 05 | **Meeting Digest** · `/demos/meeting-digest` | AI | Action items die in call notes; structured extraction gives every commitment an owner and a date. |
| 06 | **Invoice Extractor** · `/demos/invoice-extractor` | AI | Finance re-keys hundreds of supplier invoices; confidence-scored extraction keeps people on the exceptions. |
| 07 | **Webhook Inspector** · `/demos/webhook-inspector` | Backend | Third-party webhooks fail silently; a durable inspector turns “it didn’t fire” into a stored request and a retry. |
| 08 | **API Console** · `/demos/api-console` | Backend | Teams ship APIs without usable developer tooling; a console makes the contract, errors and timing visible. |
| 09 | **Sync Engine** · `/demos/sync-engine` | Backend | Storefront and accounting exports drift quietly; a visible reconciliation queue keeps both systems honest. |
| 10 | **Reorder Ops** · `/demos/reorder-ops` | Ops | Stockouts and dead stock share one blind spot; a single view shows what to reorder, from whom, and by when. |

All ten are live. They deep-link from the gallery and the sidebar, run against the same seeded
SQLite database, and remain usable at a 390px viewport.

---

## Screenshots

Captured from the production build at 1440×900, one per demo. Click a shot to open the full PNG.

| Demo | Screenshot |
| --- | --- |
| **01 · Client Portal** | <a href="public/screenshots/client-portal.png"><img src="public/screenshots/client-portal.png" width="420" alt="Client Portal dashboard with milestones, invoices and activity"></a> |
| **02 · Document Q&A** | <a href="public/screenshots/doc-qa.png"><img src="public/screenshots/doc-qa.png" width="420" alt="Document Q&A library and cited answer workspace"></a> |
| **03 · Triage Inbox** | <a href="public/screenshots/triage-inbox.png"><img src="public/screenshots/triage-inbox.png" width="420" alt="Support triage queue with priorities and SLA clocks"></a> |
| **04 · Quote Builder** | <a href="public/screenshots/quote-builder.png"><img src="public/screenshots/quote-builder.png" width="420" alt="Quote builder with line items and a print-ready paper preview"></a> |
| **05 · Meeting Digest** | <a href="public/screenshots/meeting-digest.png"><img src="public/screenshots/meeting-digest.png" width="420" alt="Meeting digest with decisions, risks and action items"></a> |
| **06 · Invoice Extractor** | <a href="public/screenshots/invoice-extractor.png"><img src="public/screenshots/invoice-extractor.png" width="420" alt="Invoice extraction review with per-field confidence scores"></a> |
| **07 · Webhook Inspector** | <a href="public/screenshots/webhook-inspector.png"><img src="public/screenshots/webhook-inspector.png" width="420" alt="Webhook inspector with stored events, HMAC check and replay"></a> |
| **08 · API Console** | <a href="public/screenshots/api-console.png"><img src="public/screenshots/api-console.png" width="420" alt="API console showing a real orders request and JSON response"></a> |
| **09 · Sync Engine** | <a href="public/screenshots/sync-engine.png"><img src="public/screenshots/sync-engine.png" width="420" alt="Sync engine reconciliation queue with price and stock drift"></a> |
| **10 · Reorder Ops** | <a href="public/screenshots/reorder-ops.png"><img src="public/screenshots/reorder-ops.png" width="420" alt="Reorder operations with suggested purchase order and days of cover"></a> |

---

## What is where

```text
app/
  page.tsx                     gallery — filterable, all ten demos
  demos/
    client-portal/             login, dashboard, admin view, server actions
    doc-qa/                    library, ingestion, cited chat workspace
    triage-inbox/              queue, filters, bulk actions, detail + outbox
    quote-builder/             builder form, paper preview, saved quotes
    meeting-digest/            transcript intake, digest review, saved calls
    invoice-extractor/         PDF/paste intake, confidence review, spend totals
    webhook-inspector/         event list, payload detail, signature check, replay
    api-console/               endpoint picker, JSON body, response, request log
    sync-engine/               matching run, resolution queue, decision log
    reorder-ops/               stock cover, suggested PO, mock outbox
    [slug]/                    plan fallback for any future catalog entry
  api/
    demos/doc-qa/ask           cited answer route (mock or live provider)
    demos/doc-qa/documents     PDF upload / paste ingestion
    demos/triage               classification + draft route
    demos/invoice-extractor    invoice text extraction route
    demos/meeting-digest       extractive digest route
    demos/webhook-inspector    capture endpoint + replay
    v1/orders                  real REST resource (GET/POST/PATCH)
components/                    app shell, UI primitives, charts
db/
  db.ts                        single-file schema, lazy connection, auto-seed
  seed.ts                      clients, projects, milestones, invoices, tickets, quotes
  seed-phase-two.ts            invoices, sync systems, stock, orders, webhooks, meetings
  corpus.ts                    realistic document corpus for doc Q&A
  tickets-seed.ts              twelve support conversations, threads and drafts
  meetings-seed.ts             two realistic call transcripts
  queries/                     typed read/write helpers per domain
lib/
  ai/                          provider, retrieval, answer composition, triage rules
  invoice-parse.ts             deterministic invoice field extraction + confidence
  meeting-digest.ts            extractive decisions, actions, risks and recap
  sync-match.ts                storefront/accounting matching rules
  webhook.ts                   HMAC signing and verification
  auth.ts                      HMAC-signed cookie sessions + scrypt password check
  demos.ts                     catalogue metadata
  format.ts, quote-math.ts     shared formatting and totals
```

### Data model

SQLite (WAL), one file, rebuilt when `SCHEMA_VERSION` in `db/db.ts` changes. Tables:
`clients`, `users`, `projects`, `milestones`, `invoices`, `invoice_lines`, `activity`,
`documents`, `chunks`, `tickets`, `ticket_messages`, `outbox`, `quotes`, `quote_items`,
`invoice_extractions`, `invoice_extraction_lines`, `sync_shop_records`,
`sync_accounting_records`, `sync_runs`, `sync_pairs`, `sync_decisions`, `stock_items`,
`purchase_orders`, `purchase_order_lines`, `po_outbox`, `api_orders`, `api_order_items`,
`api_request_log`, `webhook_events`, `meeting_digests`. Money is stored as integer cents.
Invoice “overdue” is derived from the due date, not stored, so it stays true after seeding.

Seed dates are relative to the moment the database is first created, so SLA clocks, overdue
invoices and activity feeds look live on a fresh start.

---

## What is mocked or intentionally limited

This is a portfolio demo, not a production service. The limitations are deliberate and visible:

- **No live email or SMS.** “Send reply” writes to a local `outbox` table. “Send purchase order”
  writes to a mock `po_outbox`. Nothing leaves the app.
- **AI is deterministic by default.** Without a key, document answers are extractive sentences
  from retrieved chunks with numbered citations, and triage uses hand-written classification,
  priority and draft rules. With `OPENAI_API_KEY`, those two demos can call a live provider and
  fall back to the mock on failure.
- **Invoice extraction and meeting digests never call a model.** They are local deterministic
  parsers. Invoice fields carry confidence scores and warnings; digest action items are only
  emitted for explicit commitments with a named owner, and each keeps its source sentence.
  A wrong extraction should look wrong, not fluent.
- **Demo-grade authentication.** Sessions are HMAC-signed cookies with a 12-hour expiry and a
  development fallback secret. There is no registration, password reset, 2FA or per-account
  permission model beyond the client/admin split. Do not reuse this auth in production.
- **No payment processor.** Marking an invoice paid updates SQLite and the activity log.
- **No OCR.** Text-based PDFs are parsed with `unpdf`; scanned image-only invoices are rejected
  and the UI asks for pasted text.
- **PDF export is the browser print stylesheet.** There is no server-side PDF renderer.
- **No external connectors.** Sync records, stock usage and webhook traffic are seeded or
  same-origin. Webhook replay is a local copy, not a delivery to an outside system.
- **The webhook signing secret is printed in the UI on purpose.** The API console has no
  authentication or rate limiting; it demonstrates the resource contract, not a public API.
- **SQLite is local to the process.** Fine for a single-user demo; a hosted deployment would
  need a managed database and object storage.
- **Retrieval is keyword + IDF**, with heading and phrase boosts, not embeddings. Scores are
  shown so the ranking can be inspected.
- Client domains use `.example` so nothing can be emailed by accident. The issuing business
  (“Northline Electric”) and all client data are fictional.

---

## Design notes

- Near-black canvas (`#0b0b0d`), warm off-white text (`#f2ece1`), one brass accent (`#d7a55f`).
- Fraunces (serif display) for headings, Inter for UI. Thin 1px borders, 2–3px radii, no
  gradients, no purple, no emoji.
- Every async surface has a loading state; every list has an empty state written for the domain.
- Keyboard: all controls are buttons/links/inputs, focus rings are visible, the quote form focuses
  the first invalid field after a failed save, and the chat composer sends on Enter with
  Shift+Enter for a newline.
- Responsive down to 360px: the sidebar becomes a full-screen menu, queue detail becomes a
  full-screen drawer, quote form and paper preview stack. Wide data tables scroll horizontally
  inside their panels rather than expanding the page.

---

## Checks

- `npx tsc --noEmit` — passes.
- `npm run build` — passes.
- All ten demo routes and the gallery were exercised against a seeded database at desktop and
  390px widths with no horizontal page overflow. The screenshots above come from the production
  build.
- Write paths exercised in the browser: login, invoice extraction and save, API GET, sync
  resolution, purchase-order send, and webhook replay.
