import { getDb } from "@/db/db";
import type {
  OutboxEntry,
  Ticket,
  TicketCategory,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  TriageStats,
} from "@/lib/types";

const TICKET_SELECT = `
  SELECT t.id, t.reference, t.subject, t.body, t.customer_name AS customerName,
         t.customer_email AS customerEmail, t.company, t.channel, t.status,
         t.category, t.priority, t.sentiment, t.confidence, t.rationale,
         t.draft_reply AS draftReply, t.ai_state AS aiState, t.assignee,
         t.sla_minutes AS slaMinutes, t.sla_due_at AS slaDueAt,
         t.created_at AS createdAt, t.updated_at AS updatedAt, t.resolved_at AS resolvedAt,
         (SELECT COUNT(*) FROM ticket_messages m WHERE m.ticket_id = t.id) AS replyCount
    FROM tickets t`;

export function getTickets(): Ticket[] {
  return getDb()
    .prepare(`${TICKET_SELECT} ORDER BY t.created_at DESC`)
    .all() as Ticket[];
}

export function getTicketById(id: number): Ticket | null {
  const row = getDb().prepare(`${TICKET_SELECT} WHERE t.id = ?`).get(id) as Ticket | undefined;
  return row ?? null;
}

export function getTicketThread(ticketId: number): TicketMessage[] {
  return getDb()
    .prepare(
      `SELECT id, author, body, created_at AS createdAt
         FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`,
    )
    .all(ticketId) as TicketMessage[];
}

export function getThreadsByTicket(): Record<number, TicketMessage[]> {
  const rows = getDb()
    .prepare(
      `SELECT id, ticket_id AS ticketId, author, body, created_at AS createdAt
         FROM ticket_messages ORDER BY created_at ASC`,
    )
    .all() as Array<TicketMessage & { ticketId: number }>;

  const threads: Record<number, TicketMessage[]> = {};

  for (const row of rows) {
    const { ticketId, ...message } = row;
    threads[ticketId] = [...(threads[ticketId] ?? []), message];
  }

  return threads;
}

export function getOutbox(): OutboxEntry[] {
  return getDb()
    .prepare(
      `SELECT o.id, o.ticket_id AS ticketId, t.reference, o.to_email AS toEmail,
              o.subject, o.body, o.sent_at AS sentAt, t.company
         FROM outbox o
         JOIN tickets t ON t.id = o.ticket_id
        ORDER BY o.sent_at DESC`,
    )
    .all() as OutboxEntry[];
}

export function getTriageStats(): TriageStats {
  const now = new Date().toISOString();
  const row = getDb()
    .prepare(
      `SELECT
         SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open,
         SUM(CASE WHEN status <> 'resolved' AND priority = 'urgent' THEN 1 ELSE 0 END) AS urgent,
         SUM(CASE WHEN status = 'open' AND sla_due_at < ? THEN 1 ELSE 0 END) AS breached,
         SUM(CASE WHEN ai_state = 'pending' THEN 1 ELSE 0 END) AS pendingAi,
         SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved
       FROM tickets`,
    )
    .get(now) as TriageStats;

  return {
    open: row.open ?? 0,
    urgent: row.urgent ?? 0,
    breached: row.breached ?? 0,
    pendingAi: row.pendingAi ?? 0,
    resolved: row.resolved ?? 0,
  };
}

export interface TriageResult {
  category: TicketCategory;
  priority: TicketPriority;
  confidence: number;
  rationale: string;
  draftReply: string;
}

export function saveTriageResult(ticketId: number, result: TriageResult): void {
  getDb()
    .prepare(
      `UPDATE tickets
          SET category = ?, priority = ?, confidence = ?, rationale = ?, draft_reply = ?,
              ai_state = 'ready', updated_at = ?
        WHERE id = ?`,
    )
    .run(
      result.category,
      result.priority,
      result.confidence,
      result.rationale,
      result.draftReply,
      new Date().toISOString(),
      ticketId,
    );
}

export function updateDraft(ticketId: number, draftReply: string): void {
  getDb()
    .prepare(`UPDATE tickets SET draft_reply = ?, updated_at = ? WHERE id = ?`)
    .run(draftReply, new Date().toISOString(), ticketId);
}

export function sendTicketReply(
  ticketId: number,
  body: string,
): { ok: boolean; error?: string } {
  const db = getDb();
  const ticket = db
    .prepare(
      `SELECT id, customer_email AS customerEmail, subject FROM tickets WHERE id = ?`,
    )
    .get(ticketId) as { id: number; customerEmail: string; subject: string } | undefined;

  if (!ticket) return { ok: false, error: "Ticket not found." };

  const clean = body.trim();
  if (clean.length < 20) {
    return { ok: false, error: "Write a little more before sending (at least 20 characters)." };
  }

  const now = new Date().toISOString();

  const send = db.transaction(() => {
    db.prepare(
      `INSERT INTO ticket_messages (ticket_id, author, body, created_at)
       VALUES (?, 'agent', ?, ?)`,
    ).run(ticketId, clean, now);

    db.prepare(
      `INSERT INTO outbox (ticket_id, to_email, subject, body, sent_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(ticketId, ticket.customerEmail, `Re: ${ticket.subject}`, clean, now);

    db.prepare(
      `UPDATE tickets SET status = 'pending', updated_at = ?, resolved_at = NULL WHERE id = ?`,
    ).run(now, ticketId);
  });

  send();
  return { ok: true };
}

export function setTicketStatus(
  ticketId: number,
  status: TicketStatus,
): { ok: boolean; error?: string } {
  const db = getDb();
  const now = new Date().toISOString();
  const resolvedAt = status === "resolved" ? now : null;

  const result = db
    .prepare(`UPDATE tickets SET status = ?, resolved_at = ?, updated_at = ? WHERE id = ?`)
    .run(status, resolvedAt, now, ticketId);

  if (result.changes === 0) return { ok: false, error: "Ticket not found." };
  return { ok: true };
}

export function assignTickets(
  ticketIds: number[],
  assignee: string | null,
): { ok: boolean; updated: number } {
  if (ticketIds.length === 0) return { ok: true, updated: 0 };

  const db = getDb();
  const now = new Date().toISOString();
  const statement = db.prepare(
    `UPDATE tickets SET assignee = ?, updated_at = ? WHERE id = ?`,
  );

  const run = db.transaction(() => {
    let updated = 0;
    for (const id of ticketIds) {
      updated += statement.run(assignee, now, id).changes;
    }
    return updated;
  });

  return { ok: true, updated: run() };
}

export function bulkSetStatus(
  ticketIds: number[],
  status: TicketStatus,
): { ok: boolean; updated: number } {
  if (ticketIds.length === 0) return { ok: true, updated: 0 };

  const db = getDb();
  const now = new Date().toISOString();
  const resolvedAt = status === "resolved" ? now : null;
  const statement = db.prepare(
    `UPDATE tickets SET status = ?, resolved_at = ?, updated_at = ? WHERE id = ?`,
  );

  const run = db.transaction(() => {
    let updated = 0;
    for (const id of ticketIds) {
      updated += statement.run(status, resolvedAt, now, id).changes;
    }
    return updated;
  });

  return { ok: true, updated: run() };
}
