import { getDb } from "@/db/db";
import { matchRecords } from "@/lib/sync-match";
import type { SyncDecision, SyncPair, SyncResolution, SyncRun } from "@/lib/types";

const RUN_SELECT = `
  SELECT r.id, r.started_at AS startedAt, r.duration_ms AS durationMs, r.total, r.matched,
         r.mismatched,
         (SELECT COUNT(*) FROM sync_pairs p WHERE p.run_id = r.id AND p.resolution IS NOT NULL) AS resolved
    FROM sync_runs r`;

export function getSyncRuns(limit = 8): SyncRun[] {
  return getDb()
    .prepare(`${RUN_SELECT} ORDER BY r.started_at DESC, r.id DESC LIMIT ?`)
    .all(limit) as SyncRun[];
}

export function getLatestSyncRun(): SyncRun | null {
  return getSyncRuns(1)[0] ?? null;
}

export function getSyncPairs(runId: number): SyncPair[] {
  return getDb()
    .prepare(
      `SELECT id, run_id AS runId, sku, name, shop_price_cents AS shopPriceCents,
              accounting_price_cents AS accountingPriceCents, shop_qty AS shopQty,
              accounting_qty AS accountingQty, status, detail, resolution,
              resolved_at AS resolvedAt, note
         FROM sync_pairs WHERE run_id = ?
        ORDER BY CASE status WHEN 'matched' THEN 1 ELSE 0 END, sku ASC`,
    )
    .all(runId) as SyncPair[];
}

export function getSyncDecisions(runId: number): SyncDecision[] {
  return getDb()
    .prepare(
      `SELECT id, run_id AS runId, sku, action, note, created_at AS createdAt
         FROM sync_decisions WHERE run_id = ? ORDER BY created_at DESC, id DESC`,
    )
    .all(runId) as SyncDecision[];
}

export function getSystemCounts(): { shop: number; accounting: number } {
  const db = getDb();
  const shop = db.prepare(`SELECT COUNT(*) AS count FROM sync_shop_records`).get() as {
    count: number;
  };
  const accounting = db
    .prepare(`SELECT COUNT(*) AS count FROM sync_accounting_records`)
    .get() as { count: number };

  return { shop: shop.count, accounting: accounting.count };
}

export function runMatching(): SyncRun {
  const db = getDb();
  const shop = db
    .prepare(
      `SELECT sku, name, price_cents AS priceCents, qty FROM sync_shop_records ORDER BY sku`,
    )
    .all() as Array<{ sku: string; name: string; priceCents: number; qty: number }>;
  const accounting = db
    .prepare(
      `SELECT sku, name, price_cents AS priceCents, qty FROM sync_accounting_records ORDER BY sku`,
    )
    .all() as Array<{ sku: string; name: string; priceCents: number; qty: number }>;

  const pairs = matchRecords(shop, accounting);
  const matched = pairs.filter((pair) => pair.status === "matched").length;
  const startedAt = new Date().toISOString();
  const durationMs = 210 + ((pairs.length * 17 + shop.length * 11) % 190);

  const write = db.transaction(() => {
    const runResult = db.prepare(
      `INSERT INTO sync_runs (started_at, duration_ms, total, matched, mismatched)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(startedAt, durationMs, pairs.length, matched, pairs.length - matched);

    const runId = Number(runResult.lastInsertRowid);
    const insertPair = db.prepare(
      `INSERT INTO sync_pairs (run_id, sku, name, shop_price_cents, accounting_price_cents,
         shop_qty, accounting_qty, status, detail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    pairs.forEach((pair) =>
      insertPair.run(
        runId,
        pair.sku,
        pair.name,
        pair.shopPriceCents,
        pair.accountingPriceCents,
        pair.shopQty,
        pair.accountingQty,
        pair.status,
        pair.detail,
      ),
    );

    return runId;
  });

  const runId = write();
  const run = getSyncRuns().find((candidate) => candidate.id === runId);
  if (!run) throw new Error("Run could not be read back.");
  return run;
}

const ACTION_LABEL: Record<SyncResolution, string> = {
  shop: "Accepted storefront value",
  accounting: "Accepted accounting value",
  ignored: "Ignored the difference",
};

export function resolveSyncPair(
  pairId: number,
  resolution: SyncResolution,
  note: string,
): { ok: boolean; error?: string } {
  if (!["shop", "accounting", "ignored"].includes(resolution)) {
    return { ok: false, error: "Unknown resolution." };
  }

  const db = getDb();
  const pair = db
    .prepare(`SELECT id, run_id AS runId, sku, status, resolution FROM sync_pairs WHERE id = ?`)
    .get(pairId) as
    | { id: number; runId: number; sku: string; status: string; resolution: string | null }
    | undefined;

  if (!pair) return { ok: false, error: "That record is not part of a run." };
  if (pair.status === "matched") {
    return { ok: false, error: "Matched records do not need a resolution." };
  }
  if (pair.resolution) return { ok: false, error: "This record is already resolved." };

  const now = new Date().toISOString();
  const cleanNote = note.trim().slice(0, 280);

  const write = db.transaction(() => {
    db.prepare(
      `UPDATE sync_pairs SET resolution = ?, resolved_at = ?, note = ? WHERE id = ?`,
    ).run(resolution, now, cleanNote || null, pairId);

    db.prepare(
      `INSERT INTO sync_decisions (run_id, pair_id, sku, action, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(pair.runId, pairId, pair.sku, ACTION_LABEL[resolution], cleanNote || null, now);
  });

  write();
  return { ok: true };
}
