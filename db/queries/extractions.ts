import { getDb } from "@/db/db";
import type {
  ExtractionConfidence,
  ExtractionLine,
  InvoiceExtraction,
  SupplierMonthTotal,
} from "@/lib/types";

interface ExtractionRow {
  id: number;
  supplier: string;
  invoiceNumber: string;
  invoiceDate: string | null;
  dueDate: string | null;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  confidenceJson: string;
  source: "upload" | "paste" | "seed";
  createdAt: string;
}

const SELECT = `
  SELECT id, supplier, invoice_number AS invoiceNumber, invoice_date AS invoiceDate,
         due_date AS dueDate, currency, subtotal_cents AS subtotalCents,
         tax_cents AS taxCents, total_cents AS totalCents,
         confidence_json AS confidenceJson, source, created_at AS createdAt
    FROM invoice_extractions`;

const DEFAULT_CONFIDENCE: ExtractionConfidence = {
  supplier: 0,
  invoiceNumber: 0,
  invoiceDate: 0,
  dueDate: 0,
  subtotal: 0,
  tax: 0,
  total: 0,
  lines: 0,
};

function parseConfidence(value: string): ExtractionConfidence {
  try {
    return { ...DEFAULT_CONFIDENCE, ...(JSON.parse(value) as Partial<ExtractionConfidence>) };
  } catch {
    return { ...DEFAULT_CONFIDENCE };
  }
}

function withLines(rows: ExtractionRow[]): InvoiceExtraction[] {
  if (rows.length === 0) return [];
  const db = getDb();
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => "?").join(",");
  const lineRows = db
    .prepare(
      `SELECT id, extraction_id AS extractionId, description, quantity, unit_cents AS unitCents
         FROM invoice_extraction_lines WHERE extraction_id IN (${placeholders})
        ORDER BY position ASC`,
    )
    .all(...ids) as Array<ExtractionLine & { extractionId: number }>;

  const byExtraction = new Map<number, ExtractionLine[]>();
  for (const line of lineRows) {
    const { extractionId, ...rest } = line;
    byExtraction.set(extractionId, [...(byExtraction.get(extractionId) ?? []), rest]);
  }

  return rows.map((row) => ({
    ...row,
    confidence: parseConfidence(row.confidenceJson),
    lines: byExtraction.get(row.id) ?? [],
  }));
}

export function getExtractions(limit = 12): InvoiceExtraction[] {
  const rows = getDb()
    .prepare(`${SELECT} ORDER BY invoice_date DESC, id DESC LIMIT ?`)
    .all(limit) as ExtractionRow[];
  return withLines(rows);
}

export function getExtractionById(id: number): InvoiceExtraction | null {
  const row = getDb().prepare(`${SELECT} WHERE id = ?`).get(id) as ExtractionRow | undefined;
  if (!row) return null;
  return withLines([row])[0] ?? null;
}

export function getSupplierMonthTotals(): SupplierMonthTotal[] {
  return getDb()
    .prepare(
      `SELECT supplier, substr(invoice_date, 1, 7) AS month,
              SUM(total_cents) AS totalCents, COUNT(*) AS invoices
         FROM invoice_extractions
        WHERE invoice_date IS NOT NULL
        GROUP BY supplier, month
        ORDER BY month ASC, supplier ASC`,
    )
    .all() as SupplierMonthTotal[];
}

export interface SaveExtractionInput {
  supplier: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  confidence: ExtractionConfidence;
  source: "upload" | "paste";
  lines: Array<{ description: string; quantity: number; unitCents: number }>;
}

export type SaveExtractionResult =
  | { ok: true; extraction: InvoiceExtraction }
  | { ok: false; errors: Record<string, string> };

function normaliseDate(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function saveExtraction(input: SaveExtractionInput): SaveExtractionResult {
  const errors: Record<string, string> = {};
  const supplier = input.supplier.trim();
  const invoiceNumber = input.invoiceNumber.trim();
  const invoiceDate = normaliseDate(input.invoiceDate);
  const dueDate = normaliseDate(input.dueDate);
  const currency = /^[A-Z]{3}$/.test(input.currency) ? input.currency : "USD";

  if (supplier.length < 2) errors.supplier = "Add the supplier name.";
  if (invoiceNumber.length < 2) errors.invoiceNumber = "Add the invoice number.";
  if (!invoiceDate) errors.invoiceDate = "Choose a valid invoice date.";
  if (!dueDate) errors.dueDate = "Choose a valid due date.";
  if (invoiceDate && dueDate && dueDate < invoiceDate) {
    errors.dueDate = "The due date cannot be before the invoice date.";
  }
  if (!Number.isFinite(input.subtotalCents) || input.subtotalCents < 0) {
    errors.subtotalCents = "Subtotal cannot be negative.";
  }
  if (!Number.isFinite(input.taxCents) || input.taxCents < 0) {
    errors.taxCents = "Tax cannot be negative.";
  }
  if (!Number.isFinite(input.totalCents) || input.totalCents <= 0) {
    errors.totalCents = "Total must be above zero.";
  }

  const lines = input.lines.map((line) => ({
    description: line.description.trim(),
    quantity: Number(line.quantity),
    unitCents: Math.round(Number(line.unitCents)),
  }));

  if (lines.length === 0) errors.lines = "Add at least one line item.";
  lines.forEach((line, index) => {
    if (line.description.length < 2) errors[`lines.${index}.description`] = "Describe the item.";
    if (!(line.quantity > 0)) errors[`lines.${index}.quantity`] = "Quantity must be above zero.";
    if (line.unitCents < 0) errors[`lines.${index}.unitCents`] = "Unit price cannot be negative.";
  });

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const db = getDb();
  const now = new Date().toISOString();

  const write = db.transaction(() => {
    const result = db.prepare(
      `INSERT INTO invoice_extractions (supplier, invoice_number, invoice_date, due_date, currency,
         subtotal_cents, tax_cents, total_cents, confidence_json, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      supplier,
      invoiceNumber,
      invoiceDate,
      dueDate,
      currency,
      Math.round(input.subtotalCents),
      Math.round(input.taxCents),
      Math.round(input.totalCents),
      JSON.stringify(input.confidence),
      input.source,
      now,
    );

    const extractionId = Number(result.lastInsertRowid);
    const insertLine = db.prepare(
      `INSERT INTO invoice_extraction_lines (extraction_id, description, quantity, unit_cents, position)
       VALUES (?, ?, ?, ?, ?)`,
    );

    lines.forEach((line, position) =>
      insertLine.run(extractionId, line.description, line.quantity, line.unitCents, position),
    );

    return extractionId;
  });

  const id = write();
  const extraction = getExtractionById(id);
  if (!extraction) return { ok: false, errors: { form: "The invoice could not be saved." } };
  return { ok: true, extraction };
}

export function getExtractionStats(): {
  count: number;
  suppliers: number;
  totalCents: number;
  needsReview: number;
} {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS count, COUNT(DISTINCT supplier) AS suppliers,
              COALESCE(SUM(total_cents), 0) AS totalCents
         FROM invoice_extractions`,
    )
    .get() as { count: number; suppliers: number; totalCents: number };

  const requiresReview = getDb()
    .prepare(`SELECT confidence_json AS json FROM invoice_extractions`)
    .all() as Array<{ json: string }>;

  const needsReview = requiresReview.filter(({ json }) => {
    const confidence = parseConfidence(json);
    return Object.values(confidence).some((value) => value < 0.8);
  }).length;

  return { ...row, needsReview };
}
