import { getDb } from "@/db/db";
import type { PoOutboxEntry, PurchaseOrder, PurchaseOrderLine, StockItem } from "@/lib/types";

interface StockRow extends Omit<StockItem, "daysCover"> {}

export function getStockItems(): StockItem[] {
  const rows = getDb()
    .prepare(
      `SELECT id, sku, name, category, supplier, supplier_email AS supplierEmail, unit,
              on_hand AS onHand, reorder_point AS reorderPoint, reorder_qty AS reorderQty,
              unit_cost_cents AS unitCostCents, lead_days AS leadDays, usage_30d AS usage30d
         FROM stock_items ORDER BY (on_hand * 1.0 / MAX(reorder_point, 1)) ASC, name ASC`,
    )
    .all() as StockRow[];

  return rows.map((row) => ({
    ...row,
    daysCover: row.usage30d > 0 ? Math.round((row.onHand / (row.usage30d / 30)) * 10) / 10 : null,
  }));
}

export function getReorderSuggestions(): StockItem[] {
  return getStockItems().filter((item) => item.onHand <= item.reorderPoint);
}

export function getPurchaseOrderLines(poId: number): PurchaseOrderLine[] {
  return getDb()
    .prepare(
      `SELECT id, item_id AS itemId, sku, name, quantity, unit_cost_cents AS unitCostCents
         FROM purchase_order_lines WHERE po_id = ? ORDER BY id ASC`,
    )
    .all(poId) as PurchaseOrderLine[];
}

export function getPurchaseOrders(limit = 10): PurchaseOrder[] {
  const rows = getDb()
    .prepare(
      `SELECT id, number, supplier, status, created_at AS createdAt, sent_at AS sentAt,
              total_cents AS totalCents, notes
         FROM purchase_orders ORDER BY created_at DESC, id DESC LIMIT ?`,
    )
    .all(limit) as Array<Omit<PurchaseOrder, "lines">>;

  return rows.map((row) => ({ ...row, lines: getPurchaseOrderLines(row.id) }));
}

export function getPoOutbox(): PoOutboxEntry[] {
  return getDb()
    .prepare(
      `SELECT o.id, o.po_id AS poId, p.number, p.supplier, o.to_email AS toEmail,
              o.subject, p.total_cents AS totalCents, o.sent_at AS sentAt
         FROM po_outbox o JOIN purchase_orders p ON p.id = o.po_id
        ORDER BY o.sent_at DESC`,
    )
    .all() as PoOutboxEntry[];
}

function nextPoNumber(): string {
  const year = new Date().getUTCFullYear();
  const prefix = `PO-${year}-`;
  const rows = getDb()
    .prepare(`SELECT number FROM purchase_orders WHERE number LIKE ?`)
    .all(`${prefix}%`) as Array<{ number: string }>;

  const highest = rows.reduce((max, row) => {
    const suffix = Number.parseInt(row.number.slice(prefix.length), 10);
    return Number.isFinite(suffix) ? Math.max(max, suffix) : max;
  }, 0);

  return `${prefix}${String(highest + 1).padStart(3, "0")}`;
}

export interface CreatePoInput {
  supplier: string;
  notes: string;
  lines: Array<{ itemId: number; quantity: number }>;
}

export type CreatePoResult =
  | { ok: true; order: PurchaseOrder }
  | { ok: false; errors: Record<string, string> };

export function createPurchaseOrder(input: CreatePoInput): CreatePoResult {
  const errors: Record<string, string> = {};
  const db = getDb();
  const supplier = input.supplier.trim();
  const notes = input.notes.trim().slice(0, 500);

  if (!supplier) errors.supplier = "Choose a supplier.";
  if (input.lines.length === 0) errors.lines = "There is nothing to order.";
  if (input.lines.length > 30) errors.lines = "Split this into fewer than 30 lines.";

  const items = db
    .prepare(
      `SELECT id, sku, name, supplier, supplier_email AS supplierEmail, unit_cost_cents AS unitCostCents
         FROM stock_items`,
    )
    .all() as Array<{
    id: number;
    sku: string;
    name: string;
    supplier: string;
    supplierEmail: string;
    unitCostCents: number;
  }>;

  const resolved = input.lines.map((line) => {
    const item = items.find((candidate) => candidate.id === Number(line.itemId));
    const quantity = Math.round(Number(line.quantity));

    if (!item) errors.lines = "One of the stock items no longer exists.";
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 10_000) {
      errors.lines = "Every quantity must be between 1 and 10,000.";
    }
    if (item && item.supplier !== supplier) {
      errors.lines = "Each line must belong to the selected supplier.";
    }

    return { item, quantity };
  });

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const supplierEmail = resolved[0]?.item?.supplierEmail;
  if (!supplierEmail) return { ok: false, errors: { supplier: "That supplier has no email." } };

  const validLines = resolved.filter(
    (line): line is { item: (typeof items)[number]; quantity: number } => Boolean(line.item),
  );
  const total = validLines.reduce(
    (sum, line) => sum + line.quantity * line.item.unitCostCents,
    0,
  );
  const now = new Date().toISOString();
  const number = nextPoNumber();

  const write = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO purchase_orders (number, supplier, status, created_at, sent_at, total_cents, notes)
         VALUES (?, ?, 'sent', ?, ?, ?, ?)`,
      )
      .run(number, supplier, now, now, total, notes);

    const poId = Number(result.lastInsertRowid);
    const insertLine = db.prepare(
      `INSERT INTO purchase_order_lines (po_id, item_id, sku, name, quantity, unit_cost_cents)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );

    validLines.forEach((line) =>
      insertLine.run(
        poId,
        line.item.id,
        line.item.sku,
        line.item.name,
        line.quantity,
        line.item.unitCostCents,
      ),
    );

    db.prepare(
      `INSERT INTO po_outbox (po_id, to_email, subject, body, sent_at) VALUES (?, ?, ?, ?, ?)`,
    ).run(
      poId,
      supplierEmail,
      `Purchase order ${number}`,
      `Hi ${supplier},\n\nPlease supply the items on ${number}. Delivery to Northline Electric, 2140 SE Division St, Portland OR. Total ${(total / 100).toFixed(2)} USD.\n\nThanks,\nJoshua Mcallister`,
      now,
    );

    return poId;
  });

  const poId = write();
  const order = getPurchaseOrders(20).find((candidate) => candidate.id === poId);
  if (!order) return { ok: false, errors: { form: "The purchase order could not be read back." } };
  return { ok: true, order };
}
