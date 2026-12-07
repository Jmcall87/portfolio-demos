import { getDb } from "@/db/db";
import type { ChunkRow, DocumentSummary } from "@/lib/types";

interface DocumentRow {
  id: number;
  title: string;
  kind: string;
  source: "seed" | "upload" | "paste";
  pages: number;
  wordCount: number;
  createdAt: string;
  chunkCount: number;
}

export function getDocuments(): DocumentSummary[] {
  return getDb()
    .prepare(
      `SELECT d.id, d.title, d.kind, d.source, d.pages, d.word_count AS wordCount,
              d.created_at AS createdAt,
              (SELECT COUNT(*) FROM chunks c WHERE c.document_id = d.id) AS chunkCount
         FROM documents d
        ORDER BY d.created_at DESC, d.id DESC`,
    )
    .all() as DocumentSummary[];
}

export function getAllChunks(): ChunkRow[] {
  return getDb()
    .prepare(
      `SELECT c.id, c.document_id AS documentId, d.title AS documentTitle,
              d.kind AS documentKind, c.ordinal, c.heading, c.content
         FROM chunks c
         JOIN documents d ON d.id = c.document_id`,
    )
    .all() as ChunkRow[];
}

export function getChunksForDocument(documentId: number): ChunkRow[] {
  return getDb()
    .prepare(
      `SELECT c.id, c.document_id AS documentId, d.title AS documentTitle,
              d.kind AS documentKind, c.ordinal, c.heading, c.content
         FROM chunks c
         JOIN documents d ON d.id = c.document_id
        WHERE c.document_id = ?
        ORDER BY c.ordinal ASC`,
    )
    .all(documentId) as ChunkRow[];
}

export interface NewDocumentInput {
  title: string;
  kind: string;
  source: "upload" | "paste";
  pages: number;
  chunks: Array<{ heading: string; content: string }>;
}

export function createDocument(input: NewDocumentInput): DocumentSummary {
  const db = getDb();
  const wordCount = input.chunks.reduce(
    (sum, chunk) => sum + chunk.content.split(/\s+/).filter(Boolean).length,
    0,
  );
  const createdAt = new Date().toISOString();

  const insert = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO documents (title, kind, source, pages, word_count, created_at, owner_client_id)
         VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      )
      .run(input.title, input.kind, input.source, input.pages, wordCount, createdAt);

    const documentId = Number(result.lastInsertRowid);
    const chunkStatement = db.prepare(
      `INSERT INTO chunks (document_id, ordinal, heading, content) VALUES (?, ?, ?, ?)`,
    );

    input.chunks.forEach((chunk, ordinal) => {
      chunkStatement.run(documentId, ordinal, chunk.heading, chunk.content);
    });

    return documentId;
  });

  const documentId = insert();

  return {
    id: documentId,
    title: input.title,
    kind: input.kind,
    source: input.source,
    pages: input.pages,
    wordCount,
    createdAt,
    chunkCount: input.chunks.length,
  };
}

export function getCorpusStats(): { documentCount: number; chunkCount: number; wordCount: number } {
  const row = getDb()
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM documents) AS documentCount,
         (SELECT COUNT(*) FROM chunks) AS chunkCount,
         (SELECT COALESCE(SUM(word_count), 0) FROM documents) AS wordCount`,
    )
    .get() as { documentCount: number; chunkCount: number; wordCount: number };

  return row;
}
