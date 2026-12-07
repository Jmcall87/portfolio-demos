import { getDb } from "@/db/db";
import type { WebhookEvent } from "@/lib/types";
import { verifySignature } from "@/lib/webhook";

interface EventRow {
  id: number;
  eventId: string;
  method: string;
  path: string;
  headersJson: string;
  body: string;
  contentType: string;
  sizeBytes: number;
  signature: string;
  signatureValid: number | null;
  receivedAt: string;
  source: "seed" | "endpoint" | "replay";
  replayCount: number;
}

const SELECT = `
  SELECT id, event_id AS eventId, method, path, headers_json AS headersJson, body,
         content_type AS contentType, size_bytes AS sizeBytes, signature,
         signature_valid AS signatureValid, received_at AS receivedAt, source,
         replay_count AS replayCount
    FROM webhook_events`;

function mapRow(row: EventRow): WebhookEvent {
  let headers: Record<string, string> = {};

  try {
    headers = JSON.parse(row.headersJson) as Record<string, string>;
  } catch {
    headers = {};
  }

  return {
    ...row,
    headers,
    signatureValid: row.signatureValid === null ? null : Boolean(row.signatureValid),
  };
}

export function getWebhookEvents(limit = 40): WebhookEvent[] {
  const rows = getDb()
    .prepare(`${SELECT} ORDER BY received_at DESC, id DESC LIMIT ?`)
    .all(limit) as EventRow[];
  return rows.map(mapRow);
}

export function getWebhookEvent(id: number): WebhookEvent | null {
  const row = getDb().prepare(`${SELECT} WHERE id = ?`).get(id) as EventRow | undefined;
  return row ? mapRow(row) : null;
}

export function getWebhookStats(): { total: number; invalid: number; replayed: number } {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN signature_valid = 0 THEN 1 ELSE 0 END) AS invalid,
              SUM(replay_count) AS replayed
         FROM webhook_events`,
    )
    .get() as { total: number; invalid: number; replayed: number };

  return { total: row.total ?? 0, invalid: row.invalid ?? 0, replayed: row.replayed ?? 0 };
}

export type RecordWebhookResult =
  | { ok: true; event: WebhookEvent }
  | { ok: false; status: number; error: string };

export function recordWebhook(input: {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: string;
  signature: string;
}): RecordWebhookResult {
  const body = input.body.trim();
  if (!body) return { ok: false, status: 400, error: "Empty request body." };
  if (Buffer.byteLength(body, "utf8") > 64 * 1024) {
    return { ok: false, status: 413, error: "Payload is larger than 64 KB." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { ok: false, status: 422, error: "Payload is not valid JSON." };
  }

  const object = parsed as Record<string, unknown>;
  const eventId =
    typeof object.id === "string" && object.id.length > 0
      ? object.id.slice(0, 80)
      : `evt_${Date.now().toString(36)}`;

  const contentType = input.headers["content-type"] ?? "application/json";
  const signatureValid = input.signature ? verifySignature(body, input.signature) : null;
  const now = new Date().toISOString();

  const result = getDb()
    .prepare(
      `INSERT INTO webhook_events (event_id, method, path, headers_json, body, content_type,
         size_bytes, signature, signature_valid, received_at, source, replay_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'endpoint', 0)`,
    )
    .run(
      eventId,
      input.method,
      input.path,
      JSON.stringify(input.headers),
      body,
      contentType,
      Buffer.byteLength(body, "utf8"),
      input.signature,
      signatureValid === null ? null : signatureValid ? 1 : 0,
      now,
    );

  const event = getWebhookEvent(Number(result.lastInsertRowid));
  if (!event) return { ok: false, status: 500, error: "Event could not be read back." };
  return { ok: true, event };
}

export function replayWebhook(id: number): { ok: boolean; event?: WebhookEvent; error?: string } {
  const original = getWebhookEvent(id);
  if (!original) return { ok: false, error: "Event not found." };

  const db = getDb();
  const now = new Date().toISOString();
  const nextCount = original.replayCount + 1;

  const write = db.transaction(() => {
    db.prepare(`UPDATE webhook_events SET replay_count = ? WHERE id = ?`).run(nextCount, id);

    const copy = db.prepare(
      `INSERT INTO webhook_events (event_id, method, path, headers_json, body, content_type,
         size_bytes, signature, signature_valid, received_at, source, replay_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'replay', ?)`,
    ).run(
      `${original.eventId}_replay_${nextCount}`,
      original.method,
      original.path,
      JSON.stringify(original.headers),
      original.body,
      original.contentType,
      original.sizeBytes,
      original.signature,
      original.signatureValid === null ? null : original.signatureValid ? 1 : 0,
      now,
      nextCount,
    );

    return Number(copy.lastInsertRowid);
  });

  const event = getWebhookEvent(write());
  if (!event) return { ok: false, error: "Replay could not be stored." };
  return { ok: true, event };
}
