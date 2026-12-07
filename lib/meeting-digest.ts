import type { DigestAction, DigestDraft } from "@/lib/types";

interface Utterance {
  speaker: string | null;
  text: string;
}

function splitUtterances(transcript: string): Utterance[] {
  const out: Utterance[] = [];
  let lastSpeaker: string | null = null;

  for (const raw of transcript.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;

    const match = /^([A-Z][A-Za-z .'\-]{1,32}):\s*(.+)$/.exec(line);
    if (match) {
      lastSpeaker = match[1].trim();
      out.push({ speaker: lastSpeaker, text: match[2].trim() });
    } else {
      out.push({ speaker: lastSpeaker, text: line });
    }
  }

  return out;
}

function sentences(value: string): string[] {
  return value
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 12);
}

function cleanTask(value: string): string {
  return value.replace(/\s+/g, " ").replace(/^[—–-]\s*/, "").replace(/[.]$/, "").trim();
}

const DUE_PATTERN =
  /\bby\s+((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day(?:\s+\d{1,2})?|next week|end of (?:the )?(?:next )?(?:week|month)|[A-Z][a-z]+ \d{1,2}(?:,? \d{4})?|\d{4}-\d{2}-\d{2})/i;

const DECISION_PATTERN =
  /\b(decided|agreed|approved|signed off|we're going with|we are going with|settled on|will go with)\b/i;

const RISK_PATTERN =
  /\b(risk|concern|worried|blocker|blocked|dependency|might slip|could slip|at risk|tight timeline|single point of failure)\b/i;

function findDue(sentence: string): string | null {
  const match = DUE_PATTERN.exec(sentence);
  return match ? match[1].trim() : null;
}

/**
 * Extractive digest. An action item is only emitted when an utterance contains
 * an explicit commitment and a named or speaking owner. Nothing is invented;
 * when the transcript is thin, the digest says so.
 */
export function buildDigest(transcript: string): DigestDraft {
  const utterances = splitUtterances(transcript);
  const speakers = Array.from(
    new Set(utterances.map((utterance) => utterance.speaker).filter((speaker): speaker is string => Boolean(speaker))),
  ).slice(0, 8);

  const decisionCandidates: string[] = [];
  const actions: DigestAction[] = [];
  const risks: string[] = [];
  const recapSentences: string[] = [];

  for (const utterance of utterances) {
    for (const sentence of sentences(utterance.text)) {
      if (recapSentences.length < 2 && sentence.length >= 45) recapSentences.push(sentence);

      if (DECISION_PATTERN.test(sentence)) {
        decisionCandidates.push(cleanTask(sentence));
        continue;
      }

      const explicitAction = /^(?:action(?: item)?|next step)\s*[:\-]\s*(.+)$/i.exec(sentence);
      const commitment =
        /^(I(?:'ll| will)|We(?:'ll| will))\s+(.+)$/i.exec(sentence) ??
        /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:will|is going to|'ll)\s+(.+)$/.exec(sentence);

      if (commitment || explicitAction) {
        let owner = "Unassigned";
        let task = "";

        if (explicitAction) {
          task = explicitAction[1];
          const named = speakers.find((speaker) => explicitAction[1].toLowerCase().includes(speaker.toLowerCase()));
          const leading = /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:to|will)\s+/i.exec(explicitAction[1]);
          owner = leading?.[1] ?? named ?? utterance.speaker ?? "Unassigned";
          if (leading) task = explicitAction[1].slice(leading[0].length);
        } else if (commitment && /^I/i.test(commitment[1])) {
          owner = utterance.speaker ?? "Unassigned";
          task = commitment[2];
        } else if (commitment) {
          owner = commitment[1];
          task = commitment[2];
        }

        const namedOwner = speakers.find((speaker) => task.toLowerCase().startsWith(speaker.toLowerCase()));
        if (namedOwner) task = task.slice(namedOwner.length).replace(/^\s*(?:to|will)\s+/i, "");

        const withoutDue = cleanTask(task.replace(DUE_PATTERN, "").replace(/\s{2,}/g, " ")).replace(
          /\s+(?:so|because|which|and then)\s*$/i,
          "",
        );
        const cleaned = withoutDue.length >= 12 ? withoutDue : cleanTask(task);

        if (cleaned.length >= 12 && owner !== "Unassigned") {
          actions.push({
            task: cleaned,
            owner,
            due: findDue(sentence),
            evidence: cleanTask(sentence),
          });
        }
      }

      if (RISK_PATTERN.test(sentence)) {
        risks.push(cleanTask(sentence));
      }
    }
  }

  const decisions = Array.from(new Set(decisionCandidates)).slice(0, 8);
  const uniqueActions = Array.from(
    new Map(actions.map((action) => [action.task.toLowerCase(), action])).values(),
  ).slice(0, 8);
  const uniqueRisks = Array.from(new Set(risks)).slice(0, 5);
  const attendees = speakers.filter((speaker) => !/^(action|decision|note|summary)$/i.test(speaker));

  const counts = `${decisions.length} ${decisions.length === 1 ? "decision" : "decisions"} and ${uniqueActions.length} ${uniqueActions.length === 1 ? "action item" : "action items"} came out of the call${uniqueRisks.length > 0 ? `, with ${uniqueRisks.length} ${uniqueRisks.length === 1 ? "risk" : "risks"} to watch` : ""}.`;

  const summary =
    recapSentences.length > 0
      ? `${recapSentences.join(" ")} ${counts}`
      : `The transcript was too thin to summarise. ${counts}`;

  return {
    summary,
    decisions,
    actions: uniqueActions,
    risks: uniqueRisks,
    attendees,
    wordCount: transcript.split(/\s+/).filter(Boolean).length,
  };
}
