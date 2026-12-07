import { getDb } from "@/db/db";
import { computeQuoteTotals } from "@/lib/quote-math";
import type { DiscountKind, QuoteItem, QuoteRecord, QuoteStatus, QuoteSummary } from "@/lib/types";

export interface QuoteInput {
  id: number | null;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  issueDate: string;
  validUntil: string;
  taxRate: number;
  discountKind: DiscountKind;
  discountValue: number;
  notes: string;
  status: QuoteStatus;
  items: Array<{ description: string; quantity: number; unitCents: number }>;
}

export type SaveQuoteResult =
  | { ok: true; quote: QuoteRecord }
  | { ok: false; errors: Record<string, string> };

const QUOTE_SELECT = `
  SELECT id, number, client_name AS clientName, client_company AS clientCompany,
         client_email AS clientEmail, client_address AS clientAddress,
         issue_date AS issueDate, valid_until AS validUntil, tax_rate AS taxRate,
         discount_kind AS discountKind, discount_value AS discountValue, notes, status,
         subtotal_cents AS subtotalCents, discount_cents AS discountCents,
         tax_cents AS taxCents, total_cents AS totalCents, created_at AS createdAt
    FROM quotes`;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function getQuotes(): QuoteSummary[] {
  return getDb()
    .prepare(`${QUOTE_SELECT} ORDER BY created_at DESC`)
    .all() as QuoteSummary[];
}

export function getQuoteById(id: number): QuoteRecord | null {
  const db = getDb();
  const quote = db.prepare(`${QUOTE_SELECT} WHERE id = ?`).get(id) as QuoteSummary | undefined;
  if (!quote) return null;

  const items = db
    .prepare(
      `SELECT id, description, quantity, unit_cents AS unitCents
         FROM quote_items WHERE quote_id = ? ORDER BY position ASC`,
    )
    .all(id) as QuoteItem[];

  return { ...quote, items };
}

export function nextQuoteNumber(): string {
  const year = new Date().getUTCFullYear();
  const prefix = `Q-${year}-`;

  const rows = getDb()
    .prepare(`SELECT number FROM quotes WHERE number LIKE ?`)
    .all(`${prefix}%`) as Array<{ number: string }>;

  const highest = rows.reduce((max, row) => {
    const suffix = Number.parseInt(row.number.slice(prefix.length), 10);
    return Number.isFinite(suffix) ? Math.max(max, suffix) : max;
  }, 0);

  return `${prefix}${String(highest + 1).padStart(3, "0")}`;
}

function normaliseDate(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function saveQuote(input: QuoteInput): SaveQuoteResult {
  const errors: Record<string, string> = {};

  const clientName = input.clientName.trim();
  const clientCompany = input.clientCompany.trim();
  const clientEmail = input.clientEmail.trim();
  const clientAddress = input.clientAddress.trim();
  const notes = input.notes.trim();
  const issueDate = normaliseDate(input.issueDate);
  const validUntil = normaliseDate(input.validUntil);

  if (!clientName) errors.clientName = "Add the client contact name.";
  if (clientEmail && !EMAIL_PATTERN.test(clientEmail)) {
    errors.clientEmail = "That email address doesn't look right.";
  }
  if (!issueDate) errors.issueDate = "Choose an issue date.";
  if (!validUntil) errors.validUntil = "Choose a validity date.";
  if (issueDate && validUntil && new Date(validUntil) < new Date(issueDate)) {
    errors.validUntil = "The validity date must be after the issue date.";
  }
  if (!Number.isFinite(input.taxRate) || input.taxRate < 0 || input.taxRate > 30) {
    errors.taxRate = "Tax must be between 0 and 30%.";
  }

  const items = input.items.map((item) => ({
    description: item.description.trim(),
    quantity: Number.isFinite(item.quantity) ? item.quantity : 0,
    unitCents: Number.isFinite(item.unitCents) ? Math.round(item.unitCents) : 0,
  }));

  if (items.length === 0) {
    errors.items = "Add at least one line item.";
  }

  items.forEach((item, index) => {
    if (!item.description) errors[`items.${index}.description`] = "Describe the work or part.";
    if (!(item.quantity > 0)) errors[`items.${index}.quantity`] = "Quantity must be above zero.";
    if (item.unitCents < 0) errors[`items.${index}.unitPrice`] = "Unit price cannot be negative.";
  });

  if (items.some((item) => item.quantity > 9999 || item.unitCents > 100_000_000)) {
    errors.items = "One of the quantities or prices is unrealistically large.";
  }

  const discountValue = Number.isFinite(input.discountValue) ? input.discountValue : 0;
  if (input.discountKind === "percent" && (discountValue < 0 || discountValue > 100)) {
    errors.discountValue = "Discount must be between 0 and 100%.";
  }
  if (input.discountKind === "fixed" && discountValue < 0) {
    errors.discountValue = "Discount cannot be negative.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const totals = computeQuoteTotals(items, input.taxRate, input.discountKind, discountValue);

  if (input.discountKind === "fixed" && totals.discountCents >= totals.subtotalCents && totals.subtotalCents > 0) {
    return { ok: false, errors: { discountValue: "The discount cannot exceed the subtotal." } };
  }

  const db = getDb();
  const now = new Date().toISOString();
  let quoteId = input.id;

  const write = db.transaction(() => {
    if (quoteId) {
      const existing = db
        .prepare(`SELECT id, number FROM quotes WHERE id = ?`)
        .get(quoteId) as { id: number; number: string } | undefined;

      if (!existing) throw new Error("Quote not found.");

      db.prepare(
        `UPDATE quotes SET client_name = ?, client_company = ?, client_email = ?, client_address = ?,
                issue_date = ?, valid_until = ?, tax_rate = ?, discount_kind = ?, discount_value = ?,
                notes = ?, status = ?, subtotal_cents = ?, discount_cents = ?, tax_cents = ?, total_cents = ?
          WHERE id = ?`,
      ).run(
        clientName,
        clientCompany,
        clientEmail,
        clientAddress,
        issueDate,
        validUntil,
        input.taxRate,
        input.discountKind,
        discountValue,
        notes,
        input.status,
        totals.subtotalCents,
        totals.discountCents,
        totals.taxCents,
        totals.totalCents,
        quoteId,
      );

      db.prepare(`DELETE FROM quote_items WHERE quote_id = ?`).run(quoteId);
    } else {
      const number = nextQuoteNumber();
      const result = db.prepare(
        `INSERT INTO quotes (number, client_name, client_company, client_email, client_address,
           issue_date, valid_until, tax_rate, discount_kind, discount_value, notes, status,
           subtotal_cents, discount_cents, tax_cents, total_cents, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        number,
        clientName,
        clientCompany,
        clientEmail,
        clientAddress,
        issueDate,
        validUntil,
        input.taxRate,
        input.discountKind,
        discountValue,
        notes,
        input.status,
        totals.subtotalCents,
        totals.discountCents,
        totals.taxCents,
        totals.totalCents,
        now,
      );

      quoteId = Number(result.lastInsertRowid);
    }

    const insertItem = db.prepare(
      `INSERT INTO quote_items (quote_id, description, quantity, unit_cents, position)
       VALUES (?, ?, ?, ?, ?)`,
    );

    items.forEach((item, position) => {
      insertItem.run(quoteId, item.description, item.quantity, item.unitCents, position);
    });
  });

  write();

  const saved = getQuoteById(quoteId as number);
  if (!saved) return { ok: false, errors: { form: "The quote could not be saved." } };
  return { ok: true, quote: saved };
}
