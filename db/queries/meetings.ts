import { getDb } from "@/db/db";
import { buildDigest } from "@/lib/meeting-digest";
import type { DigestAction, MeetingDigest } from "@/lib/types";

interface MeetingRow {
  id: number;
  title: string;
  meetingDate: string;
  attendeesJson: string;
  transcript: string;
  source: "seed" | "paste" | "upload";
  summary: string;
  decisionsJson: string;
  actionsJson: string;
  risksJson: string;
  createdAt: string;
}

const SELECT = `
  SELECT id, title, meeting_date AS meetingDate, attendees_json AS attendeesJson, transcript,
         source, summary, decisions_json AS decisionsJson, actions_json AS actionsJson,
         risks_json AS risksJson, created_at AS createdAt
    FROM meeting_digests`;

function parseArray<T>(value: string): T[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function mapRow(row: MeetingRow): MeetingDigest {
  return {
    id: row.id,
    title: row.title,
    meetingDate: row.meetingDate,
    attendees: parseArray<string>(row.attendeesJson),
    transcript: row.transcript,
    source: row.source,
    summary: row.summary,
    decisions: parseArray<string>(row.decisionsJson),
    actions: parseArray<DigestAction>(row.actionsJson),
    risks: parseArray<string>(row.risksJson),
    createdAt: row.createdAt,
  };
}

export function getMeetingDigests(limit = 12): MeetingDigest[] {
  const rows = getDb()
    .prepare(`${SELECT} ORDER BY meeting_date DESC, id DESC LIMIT ?`)
    .all(limit) as MeetingRow[];
  return rows.map(mapRow);
}

export function getMeetingDigest(id: number): MeetingDigest | null {
  const row = getDb().prepare(`${SELECT} WHERE id = ?`).get(id) as MeetingRow | undefined;
  return row ? mapRow(row) : null;
}

export type SaveDigestResult =
  | { ok: true; digest: MeetingDigest }
  | { ok: false; errors: Record<string, string> };

export function saveMeetingDigest(input: {
  title: string;
  meetingDate: string;
  transcript: string;
  source: "paste" | "upload";
}): SaveDigestResult {
  const errors: Record<string, string> = {};
  const title = input.title.trim().slice(0, 120);
  const transcript = input.transcript.trim();

  if (title.length < 2) errors.title = "Give the meeting a title.";
  if (transcript.length < 200) {
    errors.transcript = "Paste at least a few paragraphs of transcript (200 characters).";
  }
  if (transcript.length > 60_000) errors.transcript = "Keep the transcript under 60,000 characters.";

  let meetingDate = input.meetingDate;
  if (!meetingDate) meetingDate = new Date().toISOString().slice(0, 10);
  if (Number.isNaN(new Date(`${meetingDate}T12:00:00Z`).getTime())) {
    errors.meetingDate = "Choose a valid meeting date.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const digest = buildDigest(transcript);
  const db = getDb();
  const createdAt = new Date().toISOString();

  const result = db.prepare(
    `INSERT INTO meeting_digests (title, meeting_date, attendees_json, transcript, source, summary,
       decisions_json, actions_json, risks_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    title,
    `${meetingDate}T12:00:00.000Z`,
    JSON.stringify(digest.attendees),
    transcript,
    input.source,
    digest.summary,
    JSON.stringify(digest.decisions),
    JSON.stringify(digest.actions),
    JSON.stringify(digest.risks),
    createdAt,
  );

  const saved = getMeetingDigest(Number(result.lastInsertRowid));
  if (!saved) return { ok: false, errors: { form: "The digest could not be saved." } };
  return { ok: true, digest: saved };
}

export function getMeetingStats(): { meetings: number; actions: number; openRisks: number } {
  const rows = getDb().prepare(`SELECT actions_json AS actions, risks_json AS risks FROM meeting_digests`).all() as Array<{
    actions: string;
    risks: string;
  }>;

  return {
    meetings: rows.length,
    actions: rows.reduce((sum, row) => sum + parseArray<DigestAction>(row.actions).length, 0),
    openRisks: rows.reduce((sum, row) => sum + parseArray<string>(row.risks).length, 0),
  };
}
