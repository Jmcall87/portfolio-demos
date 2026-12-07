export interface SeedChunk {
  heading: string;
  content: string;
}

export interface SeedDocument {
  title: string;
  kind: string;
  pages: number;
  createdDaysAgo: number;
  clientId: number;
  chunks: SeedChunk[];
}

/**
 * A small but realistic corpus. Answers in the mock provider are extractive,
 * so every chunk needs to stand on its own and contain concrete facts.
 */
export const SEED_DOCUMENTS: SeedDocument[] = [
  {
    title: "Meridian Labs — Master Services Agreement",
    kind: "Contract",
    pages: 6,
    createdDaysAgo: 128,
    clientId: 1,
    chunks: [
      {
        heading: "1. Parties and engagement",
        content:
          "This Master Services Agreement is entered into between Meridian Labs Inc., a Delaware corporation with offices at 240 Summer Street, Boston, MA (“Client”), and Mcallister Studio LLC, an Oregon limited liability company (“Supplier”). Supplier will provide software design, engineering and support services as described in each signed Statement of Work. A Statement of Work takes precedence over this agreement for the specific deliverables it lists. Neither party may assign this agreement without written consent, except to a successor in a merger or sale of substantially all assets. Notices must be in writing and delivered to the registered contact for each party.",
      },
      {
        heading: "2. Term and renewal",
        content:
          "The initial term begins on 1 March 2026 and continues for twelve months. After the initial term the agreement renews automatically for successive twelve-month periods unless either party gives written notice of non-renewal at least 60 days before the current term ends. Either party may terminate for convenience with 90 days' written notice. Termination for convenience does not relieve Client of the obligation to pay for work accepted before the effective date. Statements of Work that extend past termination remain in force until their deliverables are accepted.",
      },
      {
        heading: "3. Fees and payment",
        content:
          "Fees are set out in each Statement of Work as either fixed milestone amounts or a monthly retainer. Invoices are issued monthly in advance and are payable within 30 days of the invoice date. Late amounts accrue interest at 1.5% per month or the maximum permitted by law, whichever is lower. Pre-approved expenses are billed at cost with receipts attached. All amounts are in US dollars and exclusive of sales tax, which Client is responsible for where applicable. Supplier may suspend work if an undisputed invoice is more than 45 days past due, after written notice to Client.",
      },
      {
        heading: "4. Change requests",
        content:
          "Any change to agreed scope must be requested in writing using the change request form in Appendix B. Supplier will respond with an impact assessment covering effort, cost and the effect on the delivery date within three business days. No change work begins and no additional fee is incurred until Client signs the assessment. Small clarifications under four hours of effort may be handled by email and logged against the next invoice, provided both parties confirm the change in writing.",
      },
      {
        heading: "5. Data protection and PHI",
        content:
          "Where Client data includes protected health information, the parties will execute a Business Associate Agreement and Supplier will comply with HIPAA. Supplier processes data only to deliver the services, stores it in United States data centres, encrypts data at rest with AES-256 and in transit with TLS 1.2 or higher, and restricts access to named engineers. Supplier will notify Client of any confirmed breach within 24 hours of discovery. On termination Supplier returns or deletes Client data within 30 days, except copies required for legal or audit purposes.",
      },
      {
        heading: "6. Intellectual property",
        content:
          "Client owns all deliverables and work product created specifically for Client under a Statement of Work, with full rights transferring on payment in full. Supplier retains ownership of pre-existing tools, libraries and generic components, and grants Client a perpetual, non-exclusive, royalty-free licence to use them as embedded in the deliverables. Supplier may reference the engagement in its portfolio only with Client's written approval, which must not be unreasonably withheld.",
      },
      {
        heading: "7. Confidentiality",
        content:
          "Each party will protect the other's confidential information with at least the care it uses for its own information, and will not disclose it except to employees and contractors who need it and are bound by equivalent obligations. Confidentiality obligations survive for three years after termination. Information is not confidential if it is public through no fault of the receiving party, was already known to it, or is independently developed. Disclosure required by law is permitted after prompt notice where lawful.",
      },
      {
        heading: "8. Service levels and credits",
        content:
          "Supplier will respond to P1 incidents within 1 hour, P2 within 4 business hours and P3 within 2 business days, measured from the time a ticket is raised in the support portal. Supplier targets 99.5% monthly availability for production systems it hosts, excluding scheduled maintenance announced 72 hours in advance. If monthly availability falls below target, Client receives a service credit of 5% of that month's fee for each full 0.5% below target, capped at 20% of the monthly fee. Credits are applied to the next invoice and are the sole remedy for availability shortfalls.",
      },
      {
        heading: "9. Limitation of liability",
        content:
          "Except for breach of confidentiality, indemnity obligations or wilful misconduct, neither party is liable for indirect, incidental or consequential damages, including lost profits or lost data. Each party's total aggregate liability under this agreement is limited to the fees paid or payable in the twelve months preceding the claim. Supplier carries professional liability insurance of at least $1,000,000 per claim and will provide a certificate on request.",
      },
      {
        heading: "10. Termination",
        content:
          "Either party may terminate this agreement for material breach if the breach is not cured within 30 days of written notice. Either party may terminate immediately if the other becomes insolvent, makes a general assignment for the benefit of creditors, or ceases operations. On termination Client pays for work performed and expenses incurred to the effective date, and Supplier delivers work in progress and any Client materials in its possession within 10 business days.",
      },
      {
        heading: "11. Governing law",
        content:
          "This agreement is governed by the laws of the State of Delaware, without regard to conflict of law rules. The parties will attempt good-faith resolution for 30 days before filing; unresolved disputes go to the state or federal courts located in Wilmington, Delaware. The agreement, together with its Statements of Work and Appendices, is the entire agreement and supersedes prior discussions. Amendments must be signed by both parties.",
      },
    ],
  },
  {
    title: "Support Operations Runbook",
    kind: "Runbook",
    pages: 4,
    createdDaysAgo: 62,
    clientId: 1,
    chunks: [
      {
        heading: "Intake and queue ownership",
        content:
          "Every customer message becomes a ticket, whichever channel it arrives on: support email, the in-app form, or live chat. Chat transcripts are attached automatically. Each ticket receives a reference in the SUP-#### series and lands in the Unassigned queue. The on-duty agent claims tickets at the start of their shift; nothing should sit unclaimed for more than 15 minutes during business hours. Personal email threads about customer issues are not allowed — forward them to the support address so the record stays complete.",
      },
      {
        heading: "Categories and priority matrix",
        content:
          "Tickets are classified into six categories: Billing, Bug report, Account access, Feature request, Integration, and Delivery. Category drives routing and reporting, not urgency. Priority is set separately: Urgent, High, Normal or Low. When a ticket spans categories, choose the one that determines who fixes it and note the secondary category in the internal note. Misclassification is normal. Correct it before replying, because weekly reports are built from these fields.",
      },
      {
        heading: "Response and resolution targets",
        content:
          "First response and resolution targets by priority: Urgent — 1 hour to first response, 4 hours to resolution. High — 4 business hours to first response, 1 business day to resolution. Normal — 1 business day to first response, 3 business days to resolution. Low — 2 business days to first response, 5 business days to resolution. Targets are measured in business hours for High and below, and around the clock for Urgent. Resolution means the customer has a fix, a workaround, or a clear plan with an owner.",
      },
      {
        heading: "SLA clock rules",
        content:
          "The SLA clock starts when the ticket is created and pauses while status is Waiting on customer. It resumes when the customer replies. A ticket that is resolved before first response still counts as met. Breaches are reviewed every Monday by the support lead, not to assign blame but to find recurring causes. Any ticket that breaches twice in a week is added to the ops review agenda. Manual clock changes require an internal note explaining why.",
      },
      {
        heading: "Escalation path",
        content:
          "For Urgent tickets, page the on-call engineer in PagerDuty immediately after acknowledging the customer. If there is no acknowledgement within 10 minutes, escalate to the engineering lead by phone. Post a status update within 30 minutes for any incident affecting more than one customer. Once a fix is deployed, the agent owns customer communication until every affected ticket is updated. Never leave an Urgent ticket in Pending without a scheduled follow-up.",
      },
      {
        heading: "Billing and refund approval",
        content:
          "Refunds up to $250 can be approved by any support agent without further sign-off. Refunds between $250 and $1,000 need the support lead's approval recorded in the ticket. Anything above $1,000, or any refund older than 90 days, goes to Finance with the original invoice number and a one-paragraph reason. Never promise a refund before it is approved. Duplicate charges are refunded in full regardless of amount once the payment processor confirms the duplicate.",
      },
      {
        heading: "Account access verification",
        content:
          "Account access changes require verification before any action: confirm the registered email address and the last four digits of the payment method on file. If the customer cannot provide both, ask for a video call or a signed request on company letterhead. Never reset passwords or change the account owner via chat alone. Log the verification method in an internal note. Suspected account takeover is Urgent and goes straight to the security channel.",
      },
      {
        heading: "AI drafting rules",
        content:
          "Drafts produced by the triage assistant must be reviewed and edited by a human before sending. Check the greeting name, the facts quoted from the ticket, and any dates or amounts. If model confidence is below 0.70, re-check the category and priority manually before replying. Never send a draft that promises a delivery date, refund, or roadmap commitment that is not already recorded in the ticket. The assistant's rationale is advisory; the agent remains accountable for the reply.",
      },
      {
        heading: "Writing the reply",
        content:
          "A good reply acknowledges the specific issue in the customer's words, states what happens next and who owns it, and asks for anything still missing. Keep replies under 120 words unless the issue needs numbered steps. Use plain language and avoid internal jargon, ticket references or model names. Sign with your first name. If you need more time, say when you will next update the customer and then meet that commitment.",
      },
    ],
  },
  {
    title: "Q3 Incident Postmortem — Billing Sync Outage",
    kind: "Postmortem",
    pages: 5,
    createdDaysAgo: 34,
    clientId: 1,
    chunks: [
      {
        heading: "Summary",
        content:
          "On 14 August 2026 the billing sync worker stopped processing invoices for 3 hours and 12 minutes. 412 invoices were delayed, of which 96 missed their scheduled send time. No invoice was sent twice, no payment was captured twice, and no customer data was lost. The incident was detected by a customer report eleven minutes after the first failed job, not by our own alerting, which is the most important finding in this document.",
      },
      {
        heading: "Customer impact",
        content:
          "Three enterprise accounts escalated: Meridian Labs, Halcyon Freight and Northwind Supply. Support handled 47 related tickets, 12 of them Urgent. Delayed invoices were sent by 14:40 UTC the same day. Service credits under the master agreement totalled $2,310 across the three accounts. The finance team reconciled the ledger the following morning and found no duplicate entries.",
      },
      {
        heading: "Timeline (UTC)",
        content:
          "09:04 — billing worker v2.8.1 deployed. 09:11 — first failed job; error rate 4%, below the 10% alert threshold. 09:26 — incident declared after a customer report. 09:41 — connection pool exhaustion confirmed. 10:03 — worker scaled down and queue paused. 11:12 — idempotency fix prepared and reviewed. 12:16 — backlog processing resumed cleanly. 14:40 — all delayed invoices delivered. 16:00 — incident closed. Each timestamp is taken from the deployment log or the incident channel.",
      },
      {
        heading: "Root cause",
        content:
          "The new worker reused one idempotency key per invoice across all shards. When two shards picked up the same invoice after a retry, both tried to write the same ledger entry and the database rejected the second write. The retry policy treated that rejection as a transient error and retried indefinitely, exhausting the connection pool. The pool limit had been raised in the same release without a corresponding queue limit, which is why the failure spread to unrelated jobs on the same database.",
      },
      {
        heading: "Contributing factors",
        content:
          "Alerting required a 10% error rate for five minutes. The failure affected the billing worker only, which is roughly 6% of total job volume, so the threshold was never crossed. There was no canary stage: v2.8.1 went to 100% of workers. The runbook had no rollback step for the billing worker because it had never needed one. The connection pool change was reviewed as a configuration tweak and did not get a second reviewer.",
      },
      {
        heading: "What went well",
        content:
          "The queue pause at 10:03 prevented further duplicate attempts and made the backlog measurable. Customer communication started within 30 minutes of the incident being declared. The ledger reconciliation script written the previous quarter worked unchanged and finished in nine minutes. The team resisted the urge to hotfix in production before the idempotency key change was reviewed by a second engineer.",
      },
      {
        heading: "Action items",
        content:
          "Done: idempotency keys now include the shard identifier; the worker has an explicit queue limit and a connection pool ceiling; the runbook has a rollback section with the exact commands. In progress: canary deploys for the billing worker at 5% for 20 minutes, owned by Priya Raman, due 30 September. Planned: alert on per-worker error rate rather than aggregate volume, and add a weekly error-budget review to the ops calendar.",
      },
      {
        heading: "Follow-up review",
        content:
          "This postmortem was reviewed on 18 August 2026 with engineering, support and finance. The follow-up review is scheduled for 30 September to confirm the canary deploy is live and the new alert has fired at least once in staging. Owners are named in the action list. This document is stored in the ops library and linked from the billing runbook.",
      },
    ],
  },
  {
    title: "Client Onboarding Handbook 2026",
    kind: "Handbook",
    pages: 8,
    createdDaysAgo: 94,
    clientId: 2,
    chunks: [
      {
        heading: "Kickoff and the definition of done",
        content:
          "Every engagement starts with a 90-minute kickoff. We agree the commercial outcome, the definition of done, who can approve work, and the one metric the project will be judged on. Before the call we need a named decision-maker, access to the systems in scope, and any existing documentation. After the call you receive a one-page brief within two business days. If it is wrong, tell us immediately — that page becomes the reference for every scope conversation.",
      },
      {
        heading: "Discovery week",
        content:
          "Discovery week is deliberately short. We interview the people who do the work today, read the last three months of relevant tickets or spreadsheets, and map the current process end to end. The output is a process map, a data model sketch, and a list of assumptions with the cost of being wrong. We do not build during discovery. If the engagement stops here, you keep the map and the assumptions log.",
      },
      {
        heading: "Build cadence",
        content:
          "Work ships in one-week cycles. Monday you receive a short written plan: what is in scope, what is explicitly out, and what we need from you. Friday you receive a working build and a two-minute recording of what changed. Demos happen on the build, not on slides. Anything that cannot be demonstrated is not done. Cycles that lose a day to blocked access are noted in the Friday update with the impact on the date.",
      },
      {
        heading: "What we need from you",
        content:
          "We need three things to keep a cycle on schedule: a decision-maker who can answer within one business day, access to the systems in scope, and sample data that looks like production. If we are waiting on any of these, the cycle continues on unblocked work and the risk is logged. We do not silently absorb a two-week delay and surprise you at the end — the plan changes in writing.",
      },
      {
        heading: "Communication",
        content:
          "Day-to-day communication happens in a shared channel, with decisions recorded in writing. Email is for commercial topics only. We reply within one business day and aim for same-day. There is no daily standup; the Monday plan and Friday demo replace it. If something is on fire in production, call the number in the runbook rather than posting in the channel. Nothing important lives only in a call.",
      },
      {
        heading: "Reviews and sign-off",
        content:
          "Every Friday demo ends with a clear accept or revise decision from you. Feedback that arrives after sign-off becomes a change request unless it is a defect in accepted work. We keep a decision log with dates so nobody has to remember what was agreed in week three. Two rounds of visual revision are included per screen; further rounds are estimated as change requests with a date impact.",
      },
      {
        heading: "Invoicing and change orders",
        content:
          "Fixed-fee work is invoiced against milestones, and retainers are invoiced monthly in advance. Invoices are due in 30 days. Change requests are quoted before work starts and invoiced on completion. If an invoice is disputed, tell us within ten days and we will pause that line item, not the whole project. Late payment beyond 45 days pauses new work after written notice, as set out in the master agreement.",
      },
      {
        heading: "Handover and offboarding",
        content:
          "Handover is a deliverable, not an afterthought. You receive the repository with a README that a new developer can follow, environment variable documentation, a seed script, and a recorded walkthrough of the deployment. We run one handover session with your team and stay available for two weeks of questions. After that, support moves to a retainer or a new statement of work.",
      },
    ],
  },
];
