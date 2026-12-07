import type { ChunkRow, RetrievedChunk } from "@/lib/types";
import { detectIntent } from "./intents";

const STOPWORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "your", "with", "that", "this", "from",
  "have", "has", "had", "was", "were", "what", "when", "where", "which", "who", "why", "how",
  "does", "did", "can", "could", "would", "should", "will", "shall", "may", "might", "must",
  "our", "their", "its", "his", "her", "them", "they", "there", "here", "into", "onto", "over",
  "under", "about", "after", "before", "during", "per", "any", "all", "each", "also", "than",
  "then", "such", "only", "more", "most", "some", "been", "being", "other", "same", "both",
  "documents", "document", "say", "says", "said", "tell", "explain", "please", "according",
  "long", "much", "many", "need", "needed", "require", "requires", "required",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9$%.\-\s]/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/^[.%$]+|[.%$]+$/g, ""))
    // Keep short identifiers such as p1, sso, 500, q3 — they carry a lot of signal.
    .filter((token) => (token.length > 2 || /\d/.test(token)) && !STOPWORDS.has(token))
    .map((token) => (token.length > 4 && token.endsWith("s") && !token.endsWith("ss") ? token.slice(0, -1) : token))
    .filter(Boolean);
}

function termFrequency(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

/**
 * Deterministic keyword retrieval with IDF weighting, heading boosts and a
 * phrase bonus. It is intentionally simple and inspectable — the demo is about
 * citations and the UI contract, not about pretending to run an embedding model.
 */
export function retrieve(
  question: string,
  chunks: ChunkRow[],
  options?: { limit?: number; documentId?: number | null },
): RetrievedChunk[] {
  const limit = options?.limit ?? 4;
  const pool = options?.documentId
    ? chunks.filter((chunk) => chunk.documentId === options.documentId)
    : chunks;

  const queryTokens = Array.from(new Set(tokenize(question)));
  if (queryTokens.length === 0 || pool.length === 0) return [];

  const intent = detectIntent(question);
  const expansionTokens = intent
    ? Array.from(new Set(intent.tokens.flatMap((token) => tokenize(token)))).filter(
        (token) => !queryTokens.includes(token),
      )
    : [];

  const documentFrequency = new Map<string, number>();
  const allTerms = intent
    ? Array.from(new Set([...queryTokens, ...expansionTokens]))
    : queryTokens;
  const chunkTerms = pool.map((chunk) => termFrequency(tokenize(`${chunk.heading} ${chunk.content}`)));

  for (const queryToken of allTerms) {
    let frequency = 0;
    for (const terms of chunkTerms) {
      if (terms.has(queryToken)) frequency += 1;
    }
    documentFrequency.set(queryToken, frequency);
  }

  const phrase = question.toLowerCase().replace(/\s+/g, " ").trim();
  const scored: RetrievedChunk[] = [];

  pool.forEach((chunk, index) => {
    const terms = chunkTerms[index];
    const headingTerms = new Set(tokenize(chunk.heading));
    const headingLower = chunk.heading.toLowerCase();
    const contentLower = chunk.content.toLowerCase();
    let score = 0;
    let matchedTerms = 0;

    for (const token of queryTokens) {
      const tf = terms.get(token) ?? 0;
      if (tf === 0) continue;
      matchedTerms += 1;
      const df = documentFrequency.get(token) ?? 0;
      const idf = Math.log(1 + pool.length / (1 + df));
      score += idf * Math.min(tf, 3);
      if (headingTerms.has(token)) score += idf * 1.8;
    }

    // Reward chunks that answer more of the question, not just one repeated word.
    const coverage = matchedTerms / queryTokens.length;
    score *= 1 + 2 * coverage;

    // Related terms for the question's intent add a smaller, secondary signal.
    for (const token of expansionTokens) {
      const tf = terms.get(token) ?? 0;
      if (tf === 0) continue;
      const df = documentFrequency.get(token) ?? 0;
      const idf = Math.log(1 + pool.length / (1 + df));
      score += idf * Math.min(tf, 2) * 0.65;
    }

    if (intent?.headingHints.some((hint) => headingLower.includes(hint))) {
      score += 3.2;
    }

    if (phrase.length > 10 && contentLower.includes(phrase)) score += 2.2;

    // A section can still be the right one without repeating the question's
    // words ("Root cause" for "why did the outage happen?").
    if (score <= 0) return;

    const lengthPenalty = Math.log(1 + Math.max(chunk.content.split(/\s+/).length, 1) / 70);
    const normalised = score / lengthPenalty;

    scored.push({ ...chunk, score: Math.round(normalised * 1000) / 1000 });
  });

  const ranked = scored.sort((a, b) => b.score - a.score);

  // A section that names the question's intent ("Root cause", "Fees and
  // payment") is worth reading first even when it repeats fewer query words.
  if (intent) {
    // Hints are ordered most specific first ("root cause" before "summary").
    for (const hint of intent.headingHints) {
      const hintedIndex = ranked.findIndex((chunk) =>
        chunk.heading.toLowerCase().includes(hint),
      );
      if (hintedIndex > 0) {
        const [hinted] = ranked.splice(hintedIndex, 1);
        ranked.unshift(hinted);
        break;
      }
      if (hintedIndex === 0) break;
    }
  }

  return ranked.slice(0, limit);
}
