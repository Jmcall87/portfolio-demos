export interface Intent {
  key: string;
  test: RegExp;
  lead: string;
  /** Related terms used to widen retrieval for this kind of question. */
  tokens: string[];
  /** Headings that almost certainly hold the answer for this intent. */
  headingHints: string[];
}

export const INTENTS: Intent[] = [
  {
    key: "termination",
    test: /\b(terminat|non-renewal|renew|cancel|notice period|notice)\b/i,
    lead: "On term, renewal and termination, the documents say:",
    tokens: ["terminate", "termination", "notice", "renew", "renewal", "breach", "cure"],
    headingHints: ["termination", "term and renewal"],
  },
  {
    key: "refund",
    test: /\b(refunds?|duplicate charge|credit note|approval threshold)\b/i,
    lead: "Refunds and approvals are handled like this:",
    tokens: ["refund", "approval", "finance", "duplicate", "charge", "support lead"],
    headingHints: ["refund", "billing"],
  },
  {
    key: "incident",
    test: /\b(root cause|postmortem|outage|incident|alerting|failure|failed|why did|why was|why were)\b/i,
    lead: "The postmortem explains the failure this way:",
    tokens: [
      "root cause",
      "outage",
      "failure",
      "retry",
      "pool",
      "idempotency",
      "deploy",
      "incident",
      "alert",
      "summary",
    ],
    headingHints: ["root cause", "summary"],
  },
  {
    key: "fees",
    test: /\b(fee|fees|cost|price|pricing|invoice|payment|payable|interest|tax)\b/i,
    lead: "Here is how fees and payment are handled:",
    tokens: ["fee", "invoice", "payment", "late", "interest", "tax", "retainer", "due"],
    headingHints: ["fees", "payment"],
  },
  {
    key: "data",
    test: /\b(data|privacy|phi|hipaa|baa|breach|encrypt|encryption|security|gdpr|pii|retention|delete)\b/i,
    lead: "The data-protection and security requirements are:",
    tokens: [
      "phi",
      "business associate",
      "hipaa",
      "encrypt",
      "breach",
      "data",
      "access",
      "delete",
      "retention",
    ],
    headingHints: ["data protection", "phi"],
  },
  {
    key: "sla",
    test: /\b(sla|response|respond|availability|uptime|service credit|p1|p2|p3|escalat)\b/i,
    lead: "The response and availability commitments are:",
    tokens: [
      "respond",
      "response",
      "p1",
      "p2",
      "p3",
      "availability",
      "uptime",
      "credit",
      "incident",
      "target",
    ],
    headingHints: ["service levels", "response", "escalation"],
  },
  {
    key: "process",
    test: /\b(onboard|kickoff|handover|offboard|process|runbook|procedure|workflow|steps|cadence)\b/i,
    lead: "The documented process is:",
    tokens: [
      "process",
      "step",
      "kickoff",
      "discovery",
      "cadence",
      "handover",
      "review",
      "onboarding",
    ],
    headingHints: ["intake", "process", "onboarding", "kickoff"],
  },
];

export function detectIntent(question: string): Intent | null {
  return INTENTS.find((intent) => intent.test.test(question)) ?? null;
}
