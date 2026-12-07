import type { RetrievedChunk } from "@/lib/types";
import { detectIntent } from "./intents";
import { seededRange, sleep } from "./provider";
import { tokenize } from "./retrieval";

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function truncate(value: string, max = 240): string {
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 80 ? lastSpace : max).trimEnd()}…`;
}

function scoreSentence(sentence: string, queryTokens: Set<string>): number {
  const words = tokenize(sentence);
  if (words.length === 0) return 0;

  let hits = 0;
  for (const word of words) {
    if (queryTokens.has(word)) hits += 1;
  }

  if (hits === 0) return 0;
  return hits / Math.sqrt(Math.max(words.length, 6));
}

export interface MockAnswer {
  answer: string;
  usedSources: RetrievedChunk[];
}

interface Candidate {
  text: string;
  citation: number;
  score: number;
  sourceIndex: number;
  sentenceIndex: number;
  hinted: boolean;
}

/**
 * Extractive answer composition. Every bullet is a real sentence from a real
 * chunk, which keeps citations honest and makes the mock mode easy to audit.
 */
export function composeMockAnswer(
  question: string,
  sources: RetrievedChunk[],
  documentCount: number,
  chunkCount: number,
): MockAnswer {
  const trimmed = question.trim();

  if (sources.length === 0) {
    return {
      answer:
        chunkCount === 0
          ? "There are no documents indexed yet. Add a PDF or paste some text, then ask again."
          : `I couldn't find anything about “${truncate(trimmed, 90)}” in the indexed material. Try a more specific term — for example “termination notice”, “refund approval”, “P1 response time” or “root cause”.`,
      usedSources: [],
    };
  }

  const queryTokens = new Set(tokenize(trimmed));
  const intent = detectIntent(trimmed);
  const intentTokens = new Set(intent ? intent.tokens.flatMap((token) => tokenize(token)) : []);
  const topScore = Math.max(...sources.map((source) => source.score));
  const candidates: Candidate[] = [];

  sources.forEach((source, sourceIndex) => {
    // Ignore passages that are far behind the best match; they add noise.
    if (sourceIndex > 0 && source.score < topScore * 0.4) return;

    const hinted =
      intent?.headingHints.some((hint) => source.heading.toLowerCase().includes(hint)) ?? false;
    const sentences = splitSentences(source.content);

    sentences.forEach((sentence, sentenceIndex) => {
      if (sentence.length < 40) return;
      // Boilerplate about the document itself never answers a question.
      if (/^this (document|postmortem|page|runbook|section|policy|memo|proposal) (is|was)\b/i.test(sentence)) {
        return;
      }

      const sentenceTokens = tokenize(sentence);
      const queryHits = sentenceTokens.filter((token) => queryTokens.has(token)).length;
      const intentHits = sentenceTokens.filter((token) => intentTokens.has(token)).length;

      if (queryHits === 0 && intentHits === 0) return;
      if (queryHits + intentHits < 2 && !hinted) return;
      // Off-intent sources need to match the question itself, not just a
      // shared word such as "invoice" in an unrelated postmortem.
      if (intent && !hinted && queryHits < 2) return;

      const base = scoreSentence(sentence, queryTokens);
      if (base === 0 && intentHits === 0) return;

      const candidateScore =
        base * 1.5 +
        Math.min(intentHits, 4) * 0.2 +
        Math.min(source.score / 25, 0.8) +
        (hinted ? 0.45 : 0) +
        (sentenceIndex === 0 ? 0.06 : 0);

      candidates.push({
        text: truncate(sentence),
        citation: sourceIndex + 1,
        score: candidateScore,
        sourceIndex,
        sentenceIndex,
        hinted,
      });
    });
  });

  if (candidates.length === 0) {
    return {
      answer: `The closest passage is from “${sources[0].documentTitle}”, but it only partially matches the question. Open the source below to check it directly.`,
      usedSources: sources.slice(0, 1),
    };
  }

  candidates.sort((a, b) => b.score - a.score);

  // If the on-topic section has enough to say, stay there rather than padding
  // the answer with a stray sentence from a neighbouring document.
  const pool =
    candidates.filter((candidate) => candidate.hinted).length >= 2
      ? candidates.filter((candidate) => candidate.hinted)
      : candidates;

  const selected: Candidate[] = [];
  const seen = new Set<string>();

  for (const candidate of pool) {
    const fingerprint = candidate.text.toLowerCase().replace(/\W+/g, " ").slice(0, 140);
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    selected.push(candidate);
    if (selected.length === 3) break;
  }

  // Read in document order once the best sentences are chosen.
  selected.sort(
    (a, b) => a.sourceIndex - b.sourceIndex || a.sentenceIndex - b.sentenceIndex,
  );

  const lead = intent?.lead ?? "According to the indexed documents:";
  const weak = topScore < 2;
  const caveat = weak
    ? "I found only a partial match, so check the passage before relying on it.\n\n"
    : "";

  const body = selected.map((candidate) => `- ${candidate.text} [${candidate.citation}]`).join("\n");

  const used = Array.from(new Set(selected.map((candidate) => candidate.citation)))
    .map((citation) => sources[citation - 1])
    .filter(Boolean);

  return {
    answer: `${caveat}${lead}\n\n${body}`,
    usedSources: used,
  };
}

export function mockLatency(question: string): number {
  return Math.round(seededRange(question, 420, 700));
}

export async function mockDelay(question: string): Promise<number> {
  const latency = mockLatency(question);
  await sleep(latency);
  return latency;
}

export function buildLivePrompt(
  question: string,
  sources: RetrievedChunk[],
  documentCount: number,
): { system: string; user: string } {
  const passages = sources
    .map(
      (source, index) =>
        `[${index + 1}] ${source.documentTitle} — ${source.heading}\n${source.content}`,
    )
    .join("\n\n");

  return {
    system:
      "You answer questions about business documents for Mcallister Studio. Use only the numbered passages provided. Cite every factual claim with the passage number in square brackets, for example [1]. If the passages do not contain the answer, say so plainly and do not invent details. Write 2–4 short sentences or bullets, under 120 words. Do not mention being an AI model.",
    user: `There are ${documentCount} documents in the library and ${sources.length} retrieved passages for this question.\n\nPassages:\n${passages}\n\nQuestion: ${question}`,
  };
}
