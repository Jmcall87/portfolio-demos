import { getDb } from "@/db/db";
import { formatCurrency } from "@/lib/format";
import type {
  ActivityEntry,
  AdminClientRow,
  AdminOverview,
  AgingBucket,
  ClientProfile,
  InvoiceSummary,
  InvoiceWithLines,
  Milestone,
  MonthlyBilled,
  ProjectSummary,
} from "@/lib/types";

interface UserRow {
  id: number;
  email: string;
  name: string;
  role: "client" | "admin";
  clientId: number | null;
  passwordSalt: string;
  passwordHash: string;
}

export interface AdminInvoiceRow extends InvoiceSummary {
  clientId: number;
}

const ACTIVE_PROJECT_SQL = `CASE status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END`;

export function getUserByEmail(email: string): UserRow | null {
  const row = getDb()
    .prepare(
      `SELECT id, email, name, role, client_id AS clientId,
              password_salt AS passwordSalt, password_hash AS passwordHash
         FROM users
        WHERE email = ?`,
    )
    .get(email.trim().toLowerCase()) as UserRow | undefined;

  return row ?? null;
}

export function getClientById(clientId: number): ClientProfile | null {
  const row = getDb()
    .prepare(
      `SELECT id, name, contact_name AS contactName, contact_email AS contactEmail,
              contact_role AS contactRole, industry, location, since
         FROM clients WHERE id = ?`,
    )
    .get(clientId) as ClientProfile | undefined;

  return row ?? null;
}

export function getClients(): ClientProfile[] {
  return getDb()
    .prepare(
      `SELECT id, name, contact_name AS contactName, contact_email AS contactEmail,
              contact_role AS contactRole, industry, location, since
         FROM clients ORDER BY name ASC`,
    )
    .all() as ClientProfile[];
}

export function getClientByEmail(email: string): ClientProfile | null {
  const row = getDb()
    .prepare(
      `SELECT id, name, contact_name AS contactName, contact_email AS contactEmail,
              contact_role AS contactRole, industry, location, since
         FROM clients WHERE contact_email = ?`,
    )
    .get(email.trim().toLowerCase()) as ClientProfile | undefined;

  return row ?? null;
}

export function getProjectsForClient(clientId: number): ProjectSummary[] {
  const db = getDb();
  const projects = db
    .prepare(
      `SELECT id, name, summary, status, budget_cents AS budgetCents,
              start_date AS startDate, target_date AS targetDate
         FROM projects
        WHERE client_id = ?
        ORDER BY ${ACTIVE_PROJECT_SQL}, target_date ASC`,
    )
    .all(clientId) as Array<Omit<ProjectSummary, "milestones">>;

  const milestoneStatement = db.prepare(
    `SELECT id, title, detail, status, amount_cents AS amountCents, due_date AS dueDate
       FROM milestones WHERE project_id = ? ORDER BY position ASC`,
  );

  return projects.map((project) => ({
    ...project,
    milestones: milestoneStatement.all(project.id) as Milestone[],
  }));
}

function invoiceLines(invoiceId: number) {
  return getDb()
    .prepare(
      `SELECT id, description, quantity, unit_cents AS unitCents
         FROM invoice_lines WHERE invoice_id = ? ORDER BY position ASC`,
    )
    .all(invoiceId) as InvoiceWithLines["lines"];
}

const INVOICE_SELECT = `
  SELECT i.id, i.status, i.subtotal_cents AS subtotalCents, i.total_cents AS totalCents,
         i.number, i.issued_at AS issuedAt, i.due_at AS dueAt, i.paid_at AS paidAt, i.memo,
         i.client_id AS clientId, p.name AS projectName, c.name AS clientName
    FROM invoices i
    JOIN clients c ON c.id = i.client_id
    LEFT JOIN projects p ON p.id = i.project_id`;

export function getInvoicesForClient(clientId: number): InvoiceWithLines[] {
  const rows = getDb()
    .prepare(`${INVOICE_SELECT} WHERE i.client_id = ? ORDER BY i.issued_at DESC`)
    .all(clientId) as InvoiceWithLines[];

  return rows.map((row) => ({ ...row, lines: invoiceLines(row.id) }));
}

export function getAllInvoices(): AdminInvoiceRow[] {
  return getDb()
    .prepare(`${INVOICE_SELECT} ORDER BY i.issued_at DESC`)
    .all() as AdminInvoiceRow[];
}

export function getActivityForClient(clientId: number, limit = 15): ActivityEntry[] {
  return getDb()
    .prepare(
      `SELECT a.id, a.actor, a.kind, a.body, a.created_at AS createdAt, p.name AS projectName
         FROM activity a
         LEFT JOIN projects p ON p.id = a.project_id
        WHERE a.client_id = ?
        ORDER BY a.created_at DESC
        LIMIT ?`,
    )
    .all(clientId, limit) as ActivityEntry[];
}

export function markInvoicePaid(invoiceId: number, actor: string): { ok: boolean; error?: string } {
  const db = getDb();
  const invoice = db
    .prepare(
      `SELECT id, number, status, total_cents AS totalCents, client_id AS clientId,
              project_id AS projectId
         FROM invoices WHERE id = ?`,
    )
    .get(invoiceId) as
    | {
        id: number;
        number: string;
        status: string;
        totalCents: number;
        clientId: number;
        projectId: number | null;
      }
    | undefined;

  if (!invoice) return { ok: false, error: "Invoice not found." };
  if (invoice.status === "paid") return { ok: true };

  const paidAt = new Date().toISOString();
  const update = db.transaction(() => {
    db.prepare(`UPDATE invoices SET status = 'paid', paid_at = ? WHERE id = ?`).run(
      paidAt,
      invoiceId,
    );

    db.prepare(
      `INSERT INTO activity (client_id, project_id, actor, kind, body, created_at)
       VALUES (?, ?, ?, 'invoice', ?, ?)`,
    ).run(
      invoice.clientId,
      invoice.projectId,
      actor,
      `Marked ${invoice.number} paid — ${formatCurrency(invoice.totalCents)} recorded against the ledger.`,
      paidAt,
    );
  });

  update();
  return { ok: true };
}

export function getAdminOverview(): AdminOverview {
  const db = getDb();
  const now = Date.now();

  const clients = db
    .prepare(
      `SELECT id, name, contact_name AS contactName, contact_email AS contactEmail,
              industry, location, since FROM clients ORDER BY name ASC`,
    )
    .all() as Array<Omit<AdminClientRow, "activeProjects" | "outstandingCents" | "overdueCents" | "lifetimeCents">>;

  const projectCounts = db
    .prepare(
      `SELECT client_id AS clientId, COUNT(*) AS count
         FROM projects WHERE status = 'active' GROUP BY client_id`,
    )
    .all() as Array<{ clientId: number; count: number }>;

  const invoices = getAllInvoices();

  const clientRows: AdminClientRow[] = clients
    .map((client) => {
      const clientInvoices = invoices.filter((invoice) => invoice.clientId === client.id);
      const outstanding = clientInvoices
        .filter((invoice) => invoice.status === "sent")
        .reduce((sum, invoice) => sum + invoice.totalCents, 0);
      const overdue = clientInvoices
        .filter(
          (invoice) =>
            invoice.status === "sent" && new Date(invoice.dueAt).getTime() < now,
        )
        .reduce((sum, invoice) => sum + invoice.totalCents, 0);
      const lifetime = clientInvoices
        .filter((invoice) => invoice.status === "paid")
        .reduce((sum, invoice) => sum + invoice.totalCents, 0);

      return {
        ...client,
        activeProjects: projectCounts.find((row) => row.clientId === client.id)?.count ?? 0,
        outstandingCents: outstanding,
        overdueCents: overdue,
        lifetimeCents: lifetime,
      };
    })
    .sort((a, b) => b.outstandingCents - a.outstandingCents);

  const sent = invoices.filter((invoice) => invoice.status === "sent");

  const aging: AgingBucket[] = [
    { label: "Current", amountCents: 0, count: 0 },
    { label: "1–30 days", amountCents: 0, count: 0 },
    { label: "31–60 days", amountCents: 0, count: 0 },
    { label: "61+ days", amountCents: 0, count: 0 },
  ];

  for (const invoice of sent) {
    const daysLate = Math.floor((now - new Date(invoice.dueAt).getTime()) / 86_400_000);
    const index = daysLate <= 0 ? 0 : daysLate <= 30 ? 1 : daysLate <= 60 ? 2 : 3;
    aging[index].amountCents += invoice.totalCents;
    aging[index].count += 1;
  }

  const monthFormatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  });
  const current = new Date();
  const monthly: MonthlyBilled[] = [];
  const monthIndex = new Map<string, number>();

  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - offset, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    monthIndex.set(key, monthly.length);
    monthly.push({ month: monthFormatter.format(date), billedCents: 0 });
  }

  for (const invoice of invoices) {
    if (invoice.status === "draft") continue;
    const date = new Date(invoice.issuedAt);
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const index = monthIndex.get(key);
    if (index !== undefined) monthly[index].billedCents += invoice.totalCents;
  }

  const totals = {
    outstandingCents: sent.reduce((sum, invoice) => sum + invoice.totalCents, 0),
    overdueCents: sent
      .filter((invoice) => new Date(invoice.dueAt).getTime() < now)
      .reduce((sum, invoice) => sum + invoice.totalCents, 0),
    draftCents: invoices
      .filter((invoice) => invoice.status === "draft")
      .reduce((sum, invoice) => sum + invoice.totalCents, 0),
    paid90dCents: invoices
      .filter(
        (invoice) =>
          invoice.status === "paid" &&
          invoice.paidAt !== null &&
          now - new Date(invoice.paidAt).getTime() < 90 * 86_400_000,
      )
      .reduce((sum, invoice) => sum + invoice.totalCents, 0),
    activeProjects: projectCounts.reduce((sum, row) => sum + row.count, 0),
    clientCount: clients.length,
  };

  return {
    totals,
    clients: clientRows,
    invoices,
    aging,
    monthly,
  };
}
