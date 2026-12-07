import type { Ticket, TicketCategory, TicketPriority } from "@/lib/types";
import { seededRange } from "./provider";

export interface Classification {
  category: TicketCategory;
  priority: TicketPriority;
  confidence: number;
  rationale: string;
  draftReply: string;
}

const CATEGORY_RULES: Array<{ category: TicketCategory; keywords: string[] }> = [
  {
    category: "Billing",
    keywords: [
      "invoice", "refund", "charge", "charged", "payment", "billing", "price", "pricing",
      "seat", "subscription", "purchase order", "po ", "tax", "credit", "prorated", "receipt",
    ],
  },
  {
    category: "Bug report",
    keywords: [
      "bug", "error", "fails", "failing", "failed", "broken", "500", "crash", "slow",
      "regression", "not working", "exception", "timeout", "glitch", "freezes",
    ],
  },
  {
    category: "Account access",
    keywords: [
      "login", "log in", "sign in", "sign-in", "sso", "saml", "password", "locked",
      "locked out", "permission", "role", "access", "identity provider", "2fa", "mfa",
    ],
  },
  {
    category: "Feature request",
    keywords: [
      "feature", "request", "csv", "import", "would be great", "roadmap", "suggestion",
      "can we add", "any chance", "support for", "wish",
    ],
  },
  {
    category: "Integration",
    keywords: [
      "api", "webhook", "integration", "api key", "key rotation", "endpoint", "xero",
      "sync", "token", "429", "rate limit", "payload", "sdk",
    ],
  },
  {
    category: "Delivery",
    keywords: [
      "delivery", "eta", "shipment", "shipped", "tracking", "courier", "pickup",
      "freight", "warehouse", "order status", "dispatch",
    ],
  },
];

const URGENT_SIGNALS = [
  "production down", "production", "urgent", "asap", "as soon as possible", "blocking",
  "blocked", "outage", "duplicate charge", "locked out", "nobody can sign in", "data loss",
  "security", "all customers", "launch", "cannot access", "can't access", "on fire",
];

const HIGH_SIGNALS = [
  "cannot", "can't", "unable", "failed", "failing", "this week", "second time",
  "recurring", "escalat", "angry", "today", "block", "not working",
];

const LOW_SIGNALS = [
  "no rush", "whenever", "not urgent", "low priority", "curious", "question about",
  "no hurry", "sometime",
];

function scoreCategory(text: string): { category: TicketCategory; score: number } {
  let best: { category: TicketCategory; score: number } = {
    category: "Feature request",
    score: 0,
  };

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const keyword of rule.keywords) {
      if (text.includes(keyword)) score += keyword.includes(" ") ? 2.5 : 1;
    }
    if (score > best.score) best = { category: rule.category, score };
  }

  return best;
}

function pickPriority(text: string, category: TicketCategory): {
  priority: TicketPriority;
  signal: string | null;
} {
  const urgent = URGENT_SIGNALS.find((signal) => text.includes(signal));
  if (urgent) return { priority: "urgent", signal: urgent };

  const low = LOW_SIGNALS.find((signal) => text.includes(signal));
  const high = HIGH_SIGNALS.find((signal) => text.includes(signal));

  if (high && !low) return { priority: "high", signal: high };
  if (low) return { priority: "low", signal: low };
  if (category === "Feature request") return { priority: "low", signal: null };

  return { priority: "normal", signal: null };
}

function firstLine(value: string, max = 180): string {
  const sentence = value.split(/(?<=[.!?])\s+/)[0] ?? value;
  return sentence.length > max ? `${sentence.slice(0, max).trimEnd()}…` : sentence;
}

const CATEGORY_RATIONALE: Record<TicketCategory, string> = {
  Billing: "the message is about an invoice, payment or charge rather than a product failure",
  "Bug report": "the message reports behaviour that is broken, failing or slower than expected",
  "Account access": "the message concerns signing in, permissions or identity configuration",
  "Feature request": "the customer is asking for capability that does not exist yet",
  Integration: "the message involves the API, webhooks or a third-party connection",
  Delivery: "the message is about dispatch, tracking or a delivery date",
};

const PRIORITY_REASON: Record<TicketPriority, string> = {
  urgent: "it describes production impact or money already moving",
  high: "it blocks the customer's work, though no outage is reported",
  normal: "there is no explicit deadline or outage in the message",
  low: "the customer described it as non-urgent or informational",
};

const ACK: Record<TicketCategory, string> = {
  Billing:
    "I've pulled up the billing record and I'm checking the charge against the invoice history now.",
  "Bug report":
    "I can see why that's disruptive. I'm tracing the path you described and checking the logs for the failure.",
  "Account access":
    "That's a frustrating place to be locked out. I'm checking the account and identity configuration now.",
  "Feature request":
    "That's a fair ask, and the context helps. I've added it to the product list with your use case attached.",
  Integration:
    "I'm checking the integration on our side, including the request logs for your account.",
  Delivery:
    "I've asked the warehouse team for a confirmed date and put a hold on the crew schedule until we have one.",
};

const NEXT_STEP: Record<TicketCategory, string> = {
  Billing:
    "Next: I'll confirm what the correct amount should be and, if we've taken too much, start the refund the same day.",
  "Bug report":
    "Next: I'll confirm the cause and send either a fix or a workaround, with a timeline you can plan around.",
  "Account access":
    "Next: I'll verify the account with you and restore access without changing anything else on it.",
  "Feature request":
    "Next: I'll check how it fits the current roadmap and come back with a straight answer rather than a maybe.",
  Integration:
    "Next: I'll validate the configuration and replay anything that didn't land, so nothing is lost.",
  Delivery:
    "Next: I'll confirm the dispatch date with the carrier and update the order with tracking details.",
};

const TIMELINE: Record<TicketPriority, string> = {
  urgent: "within the hour",
  high: "later today",
  normal: "within one business day",
  low: "within two business days",
};

function buildDraft(ticket: Ticket, category: TicketCategory, priority: TicketPriority): string {
  const firstName = ticket.customerName.split(/\s+/)[0] ?? "there";
  const subject = ticket.subject.trim();

  return `Hi ${firstName},\n\nThanks for flagging “${subject}”. ${ACK[category]}\n\n${NEXT_STEP[category]} I'll update you ${TIMELINE[priority]}.\n\nJoshua`;
}

export function classifyMock(ticket: Ticket): Classification {
  const text = `${ticket.subject} ${ticket.body} ${ticket.company}`.toLowerCase();
  const { category, score } = scoreCategory(text);
  const { priority } = pickPriority(text, category);

  const base = seededRange(`${ticket.reference}:${category}`, 0.74, 0.89);
  const confidence = Math.round(Math.min(0.96, base + Math.min(score, 6) * 0.012) * 100) / 100;

  const priorityAnswer = pickPriority(text, category);
  const signalNote = priorityAnswer.signal
    ? ` It signals the priority with “${priorityAnswer.signal}”.`
    : "";

  return {
    category,
    priority,
    confidence,
    rationale: `Priority “${priority}” because ${PRIORITY_REASON[priority]}. Category “${category}” because ${CATEGORY_RATIONALE[category]}.${signalNote} ${firstLine(ticket.body, 120)}`,
    draftReply: buildDraft(ticket, category, priority),
  };
}

export const ALLOWED_CATEGORIES: TicketCategory[] = [
  "Billing",
  "Bug report",
  "Account access",
  "Feature request",
  "Integration",
  "Delivery",
];

export const ALLOWED_PRIORITIES: TicketPriority[] = ["urgent", "high", "normal", "low"];

export function parseLiveClassification(raw: string): Classification | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const category = parsed.category;
    const priority = parsed.priority;

    if (
      typeof category !== "string" ||
      !ALLOWED_CATEGORIES.includes(category as TicketCategory) ||
      typeof priority !== "string" ||
      !ALLOWED_PRIORITIES.includes(priority as TicketPriority) ||
      typeof parsed.draftReply !== "string" ||
      typeof parsed.rationale !== "string"
    ) {
      return null;
    }

    const confidence = Number(parsed.confidence);

    return {
      category: category as TicketCategory,
      priority: priority as TicketPriority,
      confidence: Number.isFinite(confidence)
        ? Math.max(0, Math.min(1, Math.round(confidence * 100) / 100))
        : 0.8,
      rationale: parsed.rationale.slice(0, 600),
      draftReply: parsed.draftReply.slice(0, 3000),
    };
  } catch {
    return null;
  }
}

export function triagePrompt(ticket: Ticket): { system: string; user: string } {
  return {
    system:
      "You are a support triage assistant. Classify the ticket and draft a reply. Reply with a JSON object only, using the keys category, priority, confidence, rationale and draftReply. category must be one of: Billing, Bug report, Account access, Feature request, Integration, Delivery. priority must be one of: urgent, high, normal, low. confidence is a number from 0 to 1. The draft is written in the voice of a senior engineer named Joshua: warm, specific, under 120 words, no promises that are not supported by the ticket, signed 'Joshua'.",
    user: `Customer: ${ticket.customerName} (${ticket.company})\nChannel: ${ticket.channel}\nSubject: ${ticket.subject}\n\n${ticket.body}`,
  };
}
