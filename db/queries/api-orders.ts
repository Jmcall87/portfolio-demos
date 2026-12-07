import { getDb } from "@/db/db";
import type { ApiOrder, ApiOrderItem, ApiOrderStatus, ApiRequestLog } from "@/lib/types";

const ORDER_SELECT = `
  SELECT id, reference, customer, email, status, total_cents AS totalCents, currency,
         created_at AS createdAt, updated_at AS updatedAt
    FROM api_orders`;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STATUSES: ApiOrderStatus[] = ["pending", "paid", "shipped", "cancelled"];

function getItems(orderId: number): ApiOrderItem[] {
  return getDb()
    .prepare(
      `SELECT id, sku, description, quantity, unit_cents AS unitCents
         FROM api_order_items WHERE order_id = ? ORDER BY position ASC`,
    )
    .all(orderId) as ApiOrderItem[];
}

export function listOrders(options?: { status?: string; limit?: number }): ApiOrder[] {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 50);
  const status = options?.status;
  const db = getDb();

  const rows = status && STATUSES.includes(status as ApiOrderStatus)
    ? (db
        .prepare(`${ORDER_SELECT} WHERE status = ? ORDER BY created_at DESC LIMIT ?`)
        .all(status, limit) as Array<Omit<ApiOrder, "items">>)
    : (db
        .prepare(`${ORDER_SELECT} ORDER BY created_at DESC LIMIT ?`)
        .all(limit) as Array<Omit<ApiOrder, "items">>);

  return rows.map((row) => ({ ...row, items: getItems(row.id) }));
}

export function getApiOrder(id: number): ApiOrder | null {
  const row = getDb().prepare(`${ORDER_SELECT} WHERE id = ?`).get(id) as
    | Omit<ApiOrder, "items">
    | undefined;
  if (!row) return null;
  return { ...row, items: getItems(row.id) };
}

function nextReference(): string {
  const rows = getDb().prepare(`SELECT reference FROM api_orders`).all() as Array<{
    reference: string;
  }>;
  const highest = rows.reduce((max, row) => {
    const value = Number.parseInt(row.reference.replace(/\D/g, ""), 10);
    return Number.isFinite(value) ? Math.max(max, value) : max;
  }, 1045);
  return `ORD-${highest + 1}`;
}

export interface CreateOrderInput {
  customer: string;
  email: string;
  status?: ApiOrderStatus;
  items: Array<{ sku: string; description: string; quantity: number; unitCents: number }>;
}

export type OrderResult =
  | { ok: true; order: ApiOrder }
  | { ok: false; errors: Record<string, string> };

export function createApiOrder(input: CreateOrderInput): OrderResult {
  const errors: Record<string, string> = {};
  const customer = String(input.customer ?? "").trim();
  const email = String(input.email ?? "").trim();
  const status = input.status ?? "pending";

  if (customer.length < 2) errors.customer = "Customer name must be at least 2 characters.";
  if (!EMAIL.test(email)) errors.email = "A valid email address is required.";
  if (!STATUSES.includes(status)) errors.status = "Status must be pending, paid, shipped or cancelled.";

  const items = (Array.isArray(input.items) ? input.items : []).map((item) => ({
    sku: String(item.sku ?? "").trim().slice(0, 40),
    description: String(item.description ?? "").trim().slice(0, 120),
    quantity: Math.round(Number(item.quantity)),
    unitCents: Math.round(Number(item.unitCents)),
  }));

  if (items.length === 0) errors.items = "At least one line item is required.";
  if (items.length > 20) errors.items = "Keep the order to 20 line items or fewer.";

  items.forEach((item, index) => {
    if (!item.sku) errors[`items.${index}.sku`] = "SKU is required.";
    if (item.description.length < 2) errors[`items.${index}.description`] = "Description is required.";
    if (!(item.quantity > 0) || item.quantity > 9999) {
      errors[`items.${index}.quantity`] = "Quantity must be between 1 and 9,999.";
    }
    if (!(item.unitCents >= 0) || item.unitCents > 100_000_000) {
      errors[`items.${index}.unitCents`] = "Unit price must be a positive amount in cents.";
    }
  });

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const total = items.reduce((sum, item) => sum + item.quantity * item.unitCents, 0);
  const now = new Date().toISOString();
  const reference = nextReference();
  const db = getDb();

  const write = db.transaction(() => {
    const result = db.prepare(
      `INSERT INTO api_orders (reference, customer, email, status, total_cents, currency, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'USD', ?, ?)`,
    ).run(reference, customer, email, status, total, now, now);

    const orderId = Number(result.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO api_order_items (order_id, sku, description, quantity, unit_cents, position)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    items.forEach((item, position) =>
      insertItem.run(orderId, item.sku, item.description, item.quantity, item.unitCents, position),
    );

    return orderId;
  });

  const order = getApiOrder(write());
  if (!order) return { ok: false, errors: { form: "The order could not be read back." } };
  return { ok: true, order };
}

export interface UpdateOrderInput {
  status?: ApiOrderStatus;
  customer?: string;
  email?: string;
}

export function updateApiOrder(id: number, input: UpdateOrderInput): OrderResult {
  const existing = getApiOrder(id);
  if (!existing) return { ok: false, errors: { form: "Order not found." } };

  const errors: Record<string, string> = {};
  const next = {
    status: input.status ?? existing.status,
    customer: input.customer !== undefined ? input.customer.trim() : existing.customer,
    email: input.email !== undefined ? input.email.trim() : existing.email,
  };

  if (!STATUSES.includes(next.status)) errors.status = "Unknown status.";
  if (next.customer.length < 2) errors.customer = "Customer name must be at least 2 characters.";
  if (!EMAIL.test(next.email)) errors.email = "A valid email address is required.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  getDb()
    .prepare(
      `UPDATE api_orders SET status = ?, customer = ?, email = ?, updated_at = ? WHERE id = ?`,
    )
    .run(next.status, next.customer, next.email, new Date().toISOString(), id);

  const order = getApiOrder(id);
  if (!order) return { ok: false, errors: { form: "The order could not be read back." } };
  return { ok: true, order };
}

export function logApiRequest(entry: {
  method: string;
  path: string;
  status: number;
  durationMs: number;
  requestBody: string;
  responseBody: string;
}): void {
  getDb()
    .prepare(
      `INSERT INTO api_request_log (method, path, status, duration_ms, request_body, response_body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      entry.method,
      entry.path,
      entry.status,
      entry.durationMs,
      entry.requestBody.slice(0, 12_000),
      entry.responseBody.slice(0, 12_000),
      new Date().toISOString(),
    );
}

export function getApiRequestLogs(limit = 10): ApiRequestLog[] {
  return getDb()
    .prepare(
      `SELECT id, method, path, status, duration_ms AS durationMs, request_body AS requestBody,
              response_body AS responseBody, created_at AS createdAt
         FROM api_request_log ORDER BY created_at DESC, id DESC LIMIT ?`,
    )
    .all(limit) as ApiRequestLog[];
}

export function getApiOrderStats(): {
  orders: number;
  revenueCents: number;
  pending: number;
  items: number;
} {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_cents ELSE 0 END), 0) AS revenueCents,
              SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
              (SELECT COUNT(*) FROM api_order_items) AS items
         FROM api_orders`,
    )
    .get() as { orders: number; revenueCents: number; pending: number; items: number };

  return { ...row, pending: row.pending ?? 0 };
}
