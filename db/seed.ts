import type Database from "better-sqlite3";
import { randomBytes, scryptSync } from "node:crypto";
import { SEED_DOCUMENTS } from "./corpus";
import { seedPhaseTwo } from "./seed-phase-two";
import { SEED_TICKETS } from "./tickets-seed";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.now();

const iso = (ms: number) => new Date(ms).toISOString();
const hoursAgo = (h: number) => iso(now - h * HOUR);
const hoursAhead = (h: number) => iso(now + h * HOUR);
const daysAgo = (d: number) => iso(now - d * DAY);
const daysAhead = (d: number) => iso(now + d * DAY);

function hashPassword(value: string, salt: string): string {
  return scryptSync(value, salt, 64).toString("hex");
}

const DEMO_PASSWORD = "demo1234";

interface MilestoneSeed {
  title: string;
  detail: string;
  status: "done" | "active" | "upcoming";
  amountCents: number;
  dueDate: string;
}

interface ProjectSeed {
  id: number;
  clientId: number;
  name: string;
  summary: string;
  status: "active" | "completed" | "paused";
  budgetCents: number;
  startDate: string;
  targetDate: string;
  milestones: MilestoneSeed[];
}

interface InvoiceSeed {
  number: string;
  clientId: number;
  projectId: number | null;
  status: "draft" | "sent" | "paid";
  issuedAt: string;
  dueAt: string;
  paidAt: string | null;
  memo: string;
  lines: { description: string; quantity: number; unitCents: number }[];
}

interface ActivitySeed {
  clientId: number;
  projectId: number | null;
  actor: string;
  kind: "milestone" | "invoice" | "note" | "deploy" | "file" | "comment";
  body: string;
  createdAt: string;
}

interface QuoteSeed {
  number: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  issueAt: string;
  validUntil: string;
  taxRate: number;
  discountKind: "none" | "fixed" | "percent";
  discountValue: number;
  notes: string;
  status: "draft" | "sent" | "accepted";
  items: { description: string; quantity: number; unitCents: number }[];
}

export function seedDatabase(db: Database.Database): void {
  const insertClient = db.prepare(
    `INSERT INTO clients (id, name, contact_name, contact_email, contact_role, industry, location, since)
     VALUES (@id, @name, @contactName, @contactEmail, @contactRole, @industry, @location, @since)`,
  );

  const insertUser = db.prepare(
    `INSERT INTO users (id, email, name, role, client_id, password_salt, password_hash)
     VALUES (@id, @email, @name, @role, @clientId, @salt, @hash)`,
  );

  const insertProject = db.prepare(
    `INSERT INTO projects (id, client_id, name, summary, status, budget_cents, start_date, target_date)
     VALUES (@id, @clientId, @name, @summary, @status, @budgetCents, @startDate, @targetDate)`,
  );

  const insertMilestone = db.prepare(
    `INSERT INTO milestones (project_id, title, detail, status, amount_cents, due_date, position)
     VALUES (@projectId, @title, @detail, @status, @amountCents, @dueDate, @position)`,
  );

  const insertInvoice = db.prepare(
    `INSERT INTO invoices (client_id, project_id, number, status, subtotal_cents, tax_cents, total_cents,
       issued_at, due_at, paid_at, memo)
     VALUES (@clientId, @projectId, @number, @status, @subtotalCents, 0, @totalCents,
       @issuedAt, @dueAt, @paidAt, @memo)`,
  );

  const insertInvoiceLine = db.prepare(
    `INSERT INTO invoice_lines (invoice_id, description, quantity, unit_cents, position)
     VALUES (@invoiceId, @description, @quantity, @unitCents, @position)`,
  );

  const insertActivity = db.prepare(
    `INSERT INTO activity (client_id, project_id, actor, kind, body, created_at)
     VALUES (@clientId, @projectId, @actor, @kind, @body, @createdAt)`,
  );

  const insertDocument = db.prepare(
    `INSERT INTO documents (id, title, kind, source, pages, word_count, created_at, owner_client_id)
     VALUES (@id, @title, @kind, 'seed', @pages, @wordCount, @createdAt, @clientId)`,
  );

  const insertChunk = db.prepare(
    `INSERT INTO chunks (document_id, ordinal, heading, content)
     VALUES (@documentId, @ordinal, @heading, @content)`,
  );

  const insertTicket = db.prepare(
    `INSERT INTO tickets (reference, subject, body, customer_name, customer_email, company, channel,
       status, category, priority, sentiment, confidence, rationale, draft_reply, ai_state, assignee,
       sla_minutes, sla_due_at, created_at, updated_at, resolved_at)
     VALUES (@reference, @subject, @body, @customerName, @customerEmail, @company, @channel,
       @status, @category, @priority, @sentiment, @confidence, @rationale, @draft, @aiState, @assignee,
       @slaMinutes, @slaDueAt, @createdAt, @updatedAt, @resolvedAt)`,
  );

  const insertTicketMessage = db.prepare(
    `INSERT INTO ticket_messages (ticket_id, author, body, created_at)
     VALUES (@ticketId, @author, @body, @createdAt)`,
  );

  const insertOutbox = db.prepare(
    `INSERT INTO outbox (ticket_id, to_email, subject, body, sent_at)
     VALUES (@ticketId, @toEmail, @subject, @body, @sentAt)`,
  );

  const insertQuote = db.prepare(
    `INSERT INTO quotes (id, number, client_name, client_company, client_email, client_address,
       issue_date, valid_until, tax_rate, discount_kind, discount_value, notes, status,
       subtotal_cents, discount_cents, tax_cents, total_cents, created_at)
     VALUES (@id, @number, @clientName, @clientCompany, @clientEmail, @clientAddress,
       @issueDate, @validUntil, @taxRate, @discountKind, @discountValue, @notes, @status,
       @subtotalCents, @discountCents, @taxCents, @totalCents, @createdAt)`,
  );

  const insertQuoteItem = db.prepare(
    `INSERT INTO quote_items (quote_id, description, quantity, unit_cents, position)
     VALUES (@quoteId, @description, @quantity, @unitCents, @position)`,
  );

  // ---------------------------------------------------------------- clients
  const clients = [
    {
      id: 1,
      name: "Meridian Labs Inc.",
      contactName: "Dana Whitfield",
      contactEmail: "dana.whitfield@meridianlabs.example",
      contactRole: "VP Operations",
      industry: "Digital health",
      location: "Boston, MA",
      since: "March 2024",
    },
    {
      id: 2,
      name: "Halcyon Freight Co.",
      contactName: "Marcus Bell",
      contactEmail: "marcus.bell@halcyonfreight.example",
      contactRole: "Chief Operating Officer",
      industry: "Freight & logistics",
      location: "Rotterdam, NL",
      since: "September 2023",
    },
    {
      id: 3,
      name: "Fieldnote Studio",
      contactName: "Priya Raman",
      contactEmail: "priya@fieldnote.example",
      contactRole: "Founder",
      industry: "Design studio",
      location: "Austin, TX",
      since: "January 2025",
    },
    {
      id: 4,
      name: "Brightwell Goods",
      contactName: "Elena Marsh",
      contactEmail: "elena@brightwellgoods.example",
      contactRole: "Operations Lead",
      industry: "DTC retail",
      location: "Portland, OR",
      since: "November 2024",
    },
    {
      id: 5,
      name: "Northwind Supply",
      contactName: "Tomás Ferreira",
      contactEmail: "tomas@northwindsupply.example",
      contactRole: "IT Manager",
      industry: "Industrial supply",
      location: "Lisbon, PT",
      since: "June 2025",
    },
  ];

  for (const client of clients) insertClient.run(client);

  // ------------------------------------------------------------------ users
  const danaSalt = randomBytes(16).toString("hex");
  const joshuaSalt = randomBytes(16).toString("hex");

  insertUser.run({
    id: 1,
    email: "dana.whitfield@meridianlabs.example",
    name: "Dana Whitfield",
    role: "client",
    clientId: 1,
    salt: danaSalt,
    hash: hashPassword(DEMO_PASSWORD, danaSalt),
  });

  insertUser.run({
    id: 2,
    email: "mcallisterjjj1@gmail.com",
    name: "Joshua Mcallister",
    role: "admin",
    clientId: null,
    salt: joshuaSalt,
    hash: hashPassword(DEMO_PASSWORD, joshuaSalt),
  });

  // --------------------------------------------------------------- projects
  const projects: ProjectSeed[] = [
    {
      id: 1,
      clientId: 1,
      name: "Client portal & billing sync",
      summary:
        "A private account area for Meridian's vendor invoices, project milestones and support history, with a two-way sync into their ledger.",
      status: "active",
      budgetCents: 3_400_000,
      startDate: daysAgo(122),
      targetDate: daysAhead(38),
      milestones: [
        {
          title: "Discovery & data model",
          detail: "Interviewed AP and operations, mapped the invoice lifecycle, agreed the schema.",
          status: "done",
          amountCents: 400_000,
          dueDate: daysAgo(112),
        },
        {
          title: "Auth, roles & audit log",
          detail: "Client and studio roles, signed sessions, and an append-only activity record.",
          status: "done",
          amountCents: 600_000,
          dueDate: daysAgo(74),
        },
        {
          title: "Billing sync (Stripe → ledger)",
          detail: "Idempotent invoice sync with retry queue and reconciliation report.",
          status: "active",
          amountCents: 900_000,
          dueDate: daysAhead(9),
        },
        {
          title: "Client reporting",
          detail: "Milestone billing view, invoice aging, and month-end export for AP.",
          status: "upcoming",
          amountCents: 900_000,
          dueDate: daysAhead(28),
        },
        {
          title: "Handover & documentation",
          detail: "Runbook, seed scripts, recorded walkthrough for the Meridian team.",
          status: "upcoming",
          amountCents: 600_000,
          dueDate: daysAhead(38),
        },
      ],
    },
    {
      id: 2,
      clientId: 1,
      name: "Support triage automation",
      summary:
        "Classification and drafting for Meridian's support queue, with an evaluation harness and a human review step before anything is sent.",
      status: "active",
      budgetCents: 1_850_000,
      startDate: daysAgo(64),
      targetDate: daysAhead(21),
      milestones: [
        {
          title: "Ticket ingestion & dedupe",
          detail: "Email and in-app form intake, reference numbers, duplicate detection.",
          status: "done",
          amountCents: 350_000,
          dueDate: daysAgo(52),
        },
        {
          title: "Classifier evaluation",
          detail: "180 historical tickets labelled; category and priority agreement measured against human triage.",
          status: "done",
          amountCents: 300_000,
          dueDate: daysAgo(31),
        },
        {
          title: "Agent console",
          detail: "Queue, filters, live SLA clocks, editable drafts and a mock outbox.",
          status: "active",
          amountCents: 600_000,
          dueDate: daysAhead(11),
        },
        {
          title: "Rollout & training",
          detail: "Two support sessions, macro library, and the first month of review.",
          status: "upcoming",
          amountCents: 600_000,
          dueDate: daysAhead(21),
        },
      ],
    },
    {
      id: 3,
      clientId: 1,
      name: "Warehouse data migration",
      summary:
        "Moved 1.2M legacy order records into the new warehouse schema with a validated cutover and a legacy read-only window.",
      status: "completed",
      budgetCents: 4_200_000,
      startDate: daysAgo(302),
      targetDate: daysAgo(41),
      milestones: [
        {
          title: "Source audit",
          detail: "Catalogued 14 legacy tables, 38 integrity issues and the three sources of truth.",
          status: "done",
          amountCents: 600_000,
          dueDate: daysAgo(280),
        },
        {
          title: "Pipeline build",
          detail: "Resumable ETL with checksums and a dry-run mode for each batch.",
          status: "done",
          amountCents: 1_800_000,
          dueDate: daysAgo(150),
        },
        {
          title: "Validation & cutover",
          detail: "Parallel run for two weeks, row-level reconciliation, zero-downtime switch.",
          status: "done",
          amountCents: 1_200_000,
          dueDate: daysAgo(62),
        },
        {
          title: "Decommission legacy",
          detail: "Read-only archive, credentials revoked, 90-day retention agreed.",
          status: "done",
          amountCents: 600_000,
          dueDate: daysAgo(41),
        },
      ],
    },
    {
      id: 4,
      clientId: 2,
      name: "Freight quote builder",
      summary:
        "Replaces Halcyon's spreadsheet quoting with a rate-card driven builder and branded PDF quotes that sales can send themselves.",
      status: "active",
      budgetCents: 2_600_000,
      startDate: daysAgo(46),
      targetDate: daysAhead(52),
      milestones: [
        {
          title: "Rate card model",
          detail: "Modelled lane, weight band and surcharge rules from 18 months of quotes.",
          status: "done",
          amountCents: 500_000,
          dueDate: daysAgo(28),
        },
        {
          title: "Quote UI",
          detail: "Line items, accessorials, live margin and approval threshold for quotes over €10,000.",
          status: "active",
          amountCents: 900_000,
          dueDate: daysAhead(20),
        },
        {
          title: "PDF & approvals",
          detail: "Branded PDF, internal approval step, and a sent/accepted audit trail.",
          status: "upcoming",
          amountCents: 700_000,
          dueDate: daysAhead(40),
        },
        {
          title: "Rollout",
          detail: "Migrate 60 open quotes and train the Rotterdam sales desk.",
          status: "upcoming",
          amountCents: 500_000,
          dueDate: daysAhead(52),
        },
      ],
    },
    {
      id: 5,
      clientId: 3,
      name: "Docs Q&A assistant",
      summary:
        "A cited question-answering layer over Fieldnote's 40-document policy library, embedded in their client intranet.",
      status: "active",
      budgetCents: 1_400_000,
      startDate: daysAgo(31),
      targetDate: daysAhead(45),
      milestones: [
        {
          title: "Corpus audit",
          detail: "Deduplicated and re-chunked the policy library; removed 11 superseded documents.",
          status: "done",
          amountCents: 250_000,
          dueDate: daysAgo(14),
        },
        {
          title: "Retrieval evaluation",
          detail: "130 real questions, recall@4 measured, citation accuracy reviewed by the studio lead.",
          status: "active",
          amountCents: 550_000,
          dueDate: daysAhead(18),
        },
        {
          title: "Chat UI",
          detail: "Cited answers, passage inspector and feedback capture.",
          status: "upcoming",
          amountCents: 400_000,
          dueDate: daysAhead(35),
        },
        {
          title: "Launch",
          detail: "Intranet embed, analytics, and two training sessions.",
          status: "upcoming",
          amountCents: 200_000,
          dueDate: daysAhead(45),
        },
      ],
    },
  ];

  for (const project of projects) {
    insertProject.run({
      id: project.id,
      clientId: project.clientId,
      name: project.name,
      summary: project.summary,
      status: project.status,
      budgetCents: project.budgetCents,
      startDate: project.startDate,
      targetDate: project.targetDate,
    });

    project.milestones.forEach((milestone, index) => {
      insertMilestone.run({
        projectId: project.id,
        title: milestone.title,
        detail: milestone.detail,
        status: milestone.status,
        amountCents: milestone.amountCents,
        dueDate: milestone.dueDate,
        position: index,
      });
    });
  }

  // --------------------------------------------------------------- invoices
  const invoices: InvoiceSeed[] = [
    {
      number: "INV-2036",
      clientId: 1,
      projectId: 2,
      status: "sent",
      issuedAt: daysAgo(47),
      dueAt: daysAgo(17),
      paidAt: null,
      memo: "Support triage discovery and change request CR-014 (SSO mapping).",
      lines: [
        { description: "Support triage — discovery & queue mapping", quantity: 1, unitCents: 350_000 },
        { description: "Change request CR-014: SSO group mapping", quantity: 1, unitCents: 140_000 },
      ],
    },
    {
      number: "INV-2039",
      clientId: 4,
      projectId: null,
      status: "paid",
      issuedAt: daysAgo(70),
      dueAt: daysAgo(40),
      paidAt: daysAgo(44),
      memo: "Reorder rules workshop and initial inventory audit.",
      lines: [
        { description: "Reorder rules workshop (2 days)", quantity: 2, unitCents: 90_000 },
      ],
    },
    {
      number: "INV-2041",
      clientId: 1,
      projectId: 1,
      status: "paid",
      issuedAt: daysAgo(84),
      dueAt: daysAgo(54),
      paidAt: daysAgo(58),
      memo: "Portal milestones 1 and 2: discovery, data model, auth and audit log.",
      lines: [
        { description: "Discovery & data model — milestone 1", quantity: 1, unitCents: 400_000 },
        { description: "Auth, roles & audit log — milestone 2", quantity: 1, unitCents: 600_000 },
      ],
    },
    {
      number: "INV-2044",
      clientId: 2,
      projectId: 4,
      status: "paid",
      issuedAt: daysAgo(58),
      dueAt: daysAgo(28),
      paidAt: daysAgo(31),
      memo: "Discovery, workflow mapping and rate card interviews.",
      lines: [
        { description: "Workflow mapping and rate card interviews", quantity: 1, unitCents: 420_000 },
      ],
    },
    {
      number: "INV-2047",
      clientId: 4,
      projectId: null,
      status: "sent",
      issuedAt: daysAgo(38),
      dueAt: daysAgo(8),
      paidAt: null,
      memo: "Inventory audit sprint across two warehouses.",
      lines: [
        { description: "Inventory audit sprint (4 days)", quantity: 4, unitCents: 80_000 },
      ],
    },
    {
      number: "INV-2048",
      clientId: 1,
      projectId: 2,
      status: "paid",
      issuedAt: daysAgo(42),
      dueAt: daysAgo(12),
      paidAt: daysAgo(18),
      memo: "Triage ingestion, classifier evaluation, and the October support retainer.",
      lines: [
        { description: "Ticket ingestion & classifier evaluation", quantity: 1, unitCents: 650_000 },
        { description: "Support retainer — October 2026", quantity: 1, unitCents: 120_000 },
      ],
    },
    {
      number: "INV-2050",
      clientId: 3,
      projectId: 5,
      status: "paid",
      issuedAt: daysAgo(35),
      dueAt: daysAgo(5),
      paidAt: daysAgo(7),
      memo: "Corpus audit and retrieval evaluation baseline.",
      lines: [
        { description: "Corpus audit & re-chunking", quantity: 1, unitCents: 250_000 },
        { description: "Retrieval evaluation — baseline", quantity: 1, unitCents: 300_000 },
      ],
    },
    {
      number: "INV-2052",
      clientId: 5,
      projectId: null,
      status: "draft",
      issuedAt: daysAgo(1),
      dueAt: daysAhead(30),
      paidAt: null,
      memo: "API console scoping — pending final approval of the statement of work.",
      lines: [
        { description: "API console scoping workshop", quantity: 1, unitCents: 240_000 },
      ],
    },
    {
      number: "INV-2055",
      clientId: 1,
      projectId: 1,
      status: "sent",
      issuedAt: daysAgo(11),
      dueAt: daysAhead(19),
      paidAt: null,
      memo: "Billing sync milestone and November hosting.",
      lines: [
        { description: "Billing sync — milestone 3 (partial)", quantity: 1, unitCents: 900_000 },
        { description: "Hosting & observability — November 2026", quantity: 1, unitCents: 45_000 },
      ],
    },
    {
      number: "INV-2057",
      clientId: 3,
      projectId: 5,
      status: "sent",
      issuedAt: daysAgo(6),
      dueAt: daysAhead(24),
      paidAt: null,
      memo: "Retrieval evaluation milestone.",
      lines: [
        { description: "Corpus audit — second tranche", quantity: 1, unitCents: 250_000 },
      ],
    },
    {
      number: "INV-2059",
      clientId: 2,
      projectId: 4,
      status: "sent",
      issuedAt: daysAgo(9),
      dueAt: daysAhead(21),
      paidAt: null,
      memo: "Rate card model and integration design workshop.",
      lines: [
        { description: "Rate card model — milestone 1", quantity: 1, unitCents: 500_000 },
        { description: "Integration design workshop", quantity: 1, unitCents: 180_000 },
      ],
    },
    {
      number: "INV-2061",
      clientId: 1,
      projectId: 1,
      status: "draft",
      issuedAt: daysAgo(2),
      dueAt: daysAhead(28),
      paidAt: null,
      memo: "Reporting module sprint 1 — held until milestone 3 is accepted.",
      lines: [
        { description: "Reporting module — sprint 1", quantity: 1, unitCents: 450_000 },
        { description: "Warehouse sunset planning session", quantity: 1, unitCents: 150_000 },
      ],
    },
    {
      number: "INV-2031",
      clientId: 2,
      projectId: null,
      status: "sent",
      issuedAt: daysAgo(52),
      dueAt: daysAgo(22),
      paidAt: null,
      memo: "Driver status prototype — proof of concept.",
      lines: [
        { description: "Driver status prototype", quantity: 1, unitCents: 360_000 },
      ],
    },
  ];

  for (const invoice of invoices) {
    const subtotal = invoice.lines.reduce(
      (sum, line) => sum + Math.round(line.quantity * line.unitCents),
      0,
    );

    const result = insertInvoice.run({
      clientId: invoice.clientId,
      projectId: invoice.projectId,
      number: invoice.number,
      status: invoice.status,
      subtotalCents: subtotal,
      totalCents: subtotal,
      issuedAt: invoice.issuedAt,
      dueAt: invoice.dueAt,
      paidAt: invoice.paidAt,
      memo: invoice.memo,
    });

    invoice.lines.forEach((line, index) => {
      insertInvoiceLine.run({
        invoiceId: Number(result.lastInsertRowid),
        description: line.description,
        quantity: line.quantity,
        unitCents: line.unitCents,
        position: index,
      });
    });
  }

  // --------------------------------------------------------------- activity
  const activity: ActivitySeed[] = [
    {
      clientId: 1,
      projectId: 1,
      actor: "Joshua Mcallister",
      kind: "milestone",
      body: "Moved “Billing sync (Stripe → ledger)” into build after the reconciliation call with Dana. Retry queue is the first piece.",
      createdAt: hoursAgo(0.4),
    },
    {
      clientId: 1,
      projectId: 1,
      actor: "Dana Whitfield",
      kind: "invoice",
      body: "Approved invoice INV-2055 for payment — $9,450.00 scheduled for the 18th.",
      createdAt: hoursAgo(2),
    },
    {
      clientId: 2,
      projectId: 4,
      actor: "Marcus Bell",
      kind: "comment",
      body: "Requested an extra approval step for quotes above €10,000. Agreed to model it as a second sign-off in the quote workflow.",
      createdAt: daysAgo(3),
    },
    {
      clientId: 1,
      projectId: 1,
      actor: "Joshua Mcallister",
      kind: "deploy",
      body: "Deployed portal 1.14.0 to production: invoice PDF fixes, faster project queries, and a resend action for failed receipts.",
      createdAt: hoursAgo(20),
    },
    {
      clientId: 3,
      projectId: 5,
      actor: "Priya Raman",
      kind: "file",
      body: "Uploaded 12 back-catalogue documents for the Q&A corpus — mostly pricing policies and old project charters.",
      createdAt: daysAgo(5),
    },
    {
      clientId: 1,
      projectId: 1,
      actor: "Joshua Mcallister",
      kind: "note",
      body: "Billing sync: three reconciliation edge cases remain — partial refunds, multi-currency, and credit notes. Handling them this sprint.",
      createdAt: daysAgo(1.5),
    },
    {
      clientId: 1,
      projectId: 1,
      actor: "System",
      kind: "invoice",
      body: "Invoice INV-2055 sent to dana.whitfield@meridianlabs.example · due 19 December.",
      createdAt: daysAgo(2.5),
    },
    {
      clientId: 4,
      projectId: null,
      actor: "Elena Marsh",
      kind: "note",
      body: "Wants reorder suggestions to account for a second warehouse location. Added to the scoping list for the reorder tool.",
      createdAt: daysAgo(8),
    },
    {
      clientId: 1,
      projectId: 1,
      actor: "Joshua Mcallister",
      kind: "milestone",
      body: "Completed “Auth, roles & audit log” — 2 of 5 portal milestones done, 29% of contract value billed.",
      createdAt: daysAgo(6),
    },
    {
      clientId: 1,
      projectId: 2,
      actor: "System",
      kind: "invoice",
      body: "INV-2048 paid: $7,700.00 settled by ACH.",
      createdAt: daysAgo(9),
    },
    {
      clientId: 5,
      projectId: null,
      actor: "System",
      kind: "note",
      body: "Support ticket SUP-1037 escalated: SSO tenant migration locked out the Northwind ops team.",
      createdAt: daysAgo(11),
    },
    {
      clientId: 1,
      projectId: 2,
      actor: "Dana Whitfield",
      kind: "comment",
      body: "Asked whether the triage console can show the model’s reasoning inline. Logged for rollout planning.",
      createdAt: daysAgo(12),
    },
    {
      clientId: 1,
      projectId: 2,
      actor: "Joshua Mcallister",
      kind: "note",
      body: "Classifier evaluation finished: 92% category agreement across 180 historical tickets, 86% priority agreement. Full report in the shared drive.",
      createdAt: daysAgo(16),
    },
    {
      clientId: 1,
      projectId: 1,
      actor: "Dana Whitfield",
      kind: "file",
      body: "Shared “Q4 vendor list.xlsx” with the billing project.",
      createdAt: daysAgo(4),
    },
  ];

  for (const entry of activity) insertActivity.run(entry);

  // -------------------------------------------------------------- documents
  SEED_DOCUMENTS.forEach((document, index) => {
    const wordCount = document.chunks.reduce(
      (sum, chunk) => sum + chunk.content.split(/\s+/).length,
      0,
    );

    insertDocument.run({
      id: index + 1,
      title: document.title,
      kind: document.kind,
      pages: document.pages,
      wordCount,
      createdAt: daysAgo(document.createdDaysAgo),
      clientId: document.clientId,
    });

    document.chunks.forEach((chunk, ordinal) => {
      insertChunk.run({
        documentId: index + 1,
        ordinal,
        heading: chunk.heading,
        content: chunk.content,
      });
    });
  });

  // ---------------------------------------------------------------- tickets
  for (const ticket of SEED_TICKETS) {
    const createdAt = hoursAgo(ticket.createdHoursAgo);
    const slaDueAt = iso(now - ticket.createdHoursAgo * HOUR + ticket.slaMinutes * 60_000);
    const threadTimes = (ticket.thread ?? []).map((message) => now - message.hoursAgo * HOUR);
    const resolvedAt =
      ticket.resolvedHoursAgo !== undefined ? hoursAgo(ticket.resolvedHoursAgo) : null;
    const updatedMs = Math.max(
      now - ticket.createdHoursAgo * HOUR,
      ...threadTimes,
      resolvedAt ? new Date(resolvedAt).getTime() : 0,
    );

    const result = insertTicket.run({
      reference: ticket.reference,
      subject: ticket.subject,
      body: ticket.body,
      customerName: ticket.customerName,
      customerEmail: ticket.customerEmail,
      company: ticket.company,
      channel: ticket.channel,
      status: ticket.status,
      category: ticket.category,
      priority: ticket.priority,
      sentiment: ticket.sentiment,
      confidence: ticket.confidence,
      rationale: ticket.rationale,
      draft: ticket.draft,
      aiState: ticket.aiState,
      assignee: ticket.assignee,
      slaMinutes: ticket.slaMinutes,
      slaDueAt,
      createdAt,
      updatedAt: iso(updatedMs),
      resolvedAt,
    });

    const ticketId = Number(result.lastInsertRowid);

    for (const message of ticket.thread ?? []) {
      insertTicketMessage.run({
        ticketId,
        author: message.author,
        body: message.body,
        createdAt: hoursAgo(message.hoursAgo),
      });

      if (message.author === "agent") {
        insertOutbox.run({
          ticketId,
          toEmail: ticket.customerEmail,
          subject: `Re: ${ticket.subject}`,
          body: message.body,
          sentAt: hoursAgo(message.hoursAgo),
        });
      }
    }
  }

  // ----------------------------------------------------------------- quotes
  const quotes: QuoteSeed[] = [
    {
      number: "Q-2026-012",
      clientName: "Priya Raman",
      clientCompany: "Fieldnote Studio",
      clientEmail: "priya@fieldnote.example",
      clientAddress: "2400 E Cesar Chavez St\nAustin, TX 78702",
      issueAt: daysAgo(21),
      validUntil: daysAhead(9),
      taxRate: 8.25,
      discountKind: "none",
      discountValue: 0,
      notes:
        "Cabling routed above the ceiling void where accessible. Excludes patching and painting. Work scheduled outside studio hours at no extra charge. 50% deposit on acceptance, balance on completion.",
      status: "accepted",
      items: [
        { description: "Cat6A cabling, 26 drops", quantity: 26, unitCents: 9_500 },
        { description: "Patch panel, termination and labelling", quantity: 1, unitCents: 34_000 },
        { description: "Network cabinet installation", quantity: 1, unitCents: 42_000 },
      ],
    },
    {
      number: "Q-2026-013",
      clientName: "Elena Marsh",
      clientCompany: "Brightwell Goods",
      clientEmail: "elena@brightwellgoods.example",
      clientAddress: "1180 SE Water Ave\nPortland, OR 97214",
      issueAt: daysAgo(9),
      validUntil: daysAhead(21),
      taxRate: 0,
      discountKind: "fixed",
      discountValue: 250,
      notes:
        "Delivery to the loading bay on SE Water Ave. Assembly includes anchoring to the concrete slab. Lead time three weeks from acceptance. Quote valid for 30 days.",
      status: "sent",
      items: [
        { description: "Steel shelving, 24-bay unit", quantity: 12, unitCents: 21_000 },
        { description: "Delivery and assembly", quantity: 1, unitCents: 48_000 },
        { description: "Site survey and layout plan", quantity: 1, unitCents: 18_000 },
      ],
    },
    {
      number: "Q-2026-014",
      clientName: "Marcus Bell",
      clientCompany: "Halcyon Freight Co.",
      clientEmail: "marcus.bell@halcyonfreight.example",
      clientAddress: "Waalhaven Z.z. 21\n3089 JH Rotterdam, NL",
      issueAt: daysAgo(3),
      validUntil: daysAhead(27),
      taxRate: 21,
      discountKind: "percent",
      discountValue: 5,
      notes:
        "Works include making good around fixtures and disposing of packaging. Site access 07:00–15:00 weekdays. Excludes weekend working and any asbestos survey. Valid 30 days; 50% deposit on acceptance.",
      status: "draft",
      items: [
        { description: "150W LED high-bay fixtures, supplied and installed", quantity: 6, unitCents: 18_500 },
        { description: "Galvanised conduit and cable runs (per metre)", quantity: 48, unitCents: 4_200 },
        { description: "Electrician labour — 2 electricians × 3 days", quantity: 6, unitCents: 56_000 },
        { description: "Permit application and final inspection", quantity: 1, unitCents: 65_000 },
      ],
    },
  ];

  quotes.forEach((quote, index) => {
    const subtotal = quote.items.reduce(
      (sum, item) => sum + Math.round(item.quantity * item.unitCents),
      0,
    );
    const discountCents =
      quote.discountKind === "percent"
        ? Math.round((subtotal * quote.discountValue) / 100)
        : quote.discountKind === "fixed"
          ? Math.round(quote.discountValue * 100)
          : 0;
    const taxable = subtotal - discountCents;
    const taxCents = Math.round((taxable * quote.taxRate) / 100);
    const totalCents = taxable + taxCents;

    insertQuote.run({
      id: index + 1,
      number: quote.number,
      clientName: quote.clientName,
      clientCompany: quote.clientCompany,
      clientEmail: quote.clientEmail,
      clientAddress: quote.clientAddress,
      issueDate: quote.issueAt,
      validUntil: quote.validUntil,
      taxRate: quote.taxRate,
      discountKind: quote.discountKind,
      discountValue: quote.discountValue,
      notes: quote.notes,
      status: quote.status,
      subtotalCents: subtotal,
      discountCents,
      taxCents,
      totalCents,
      createdAt: quote.issueAt,
    });

    quote.items.forEach((item, position) => {
      insertQuoteItem.run({
        quoteId: index + 1,
        description: item.description,
        quantity: item.quantity,
        unitCents: item.unitCents,
        position,
      });
    });
  });

  seedPhaseTwo(db);
}
