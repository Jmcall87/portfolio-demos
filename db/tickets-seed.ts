export type SeedPriority = "urgent" | "high" | "normal" | "low";
export type SeedStatus = "open" | "pending" | "resolved";

export interface SeedThreadMessage {
  author: "customer" | "agent";
  body: string;
  hoursAgo: number;
}

export interface SeedTicket {
  reference: string;
  subject: string;
  body: string;
  customerName: string;
  customerEmail: string;
  company: string;
  channel: "email" | "chat" | "form";
  status: SeedStatus;
  category: string | null;
  priority: SeedPriority | null;
  sentiment: string;
  confidence: number | null;
  rationale: string | null;
  draft: string | null;
  aiState: "ready" | "pending";
  assignee: string | null;
  createdHoursAgo: number;
  slaMinutes: number;
  resolvedHoursAgo?: number;
  thread?: SeedThreadMessage[];
}

export const SEED_TICKETS: SeedTicket[] = [
  {
    reference: "SUP-1042",
    subject: "Checkout fails for orders over $2,000",
    body: "Since about 08:00 UTC, any checkout above $2,000 returns a 500 after the payment step. We watched it happen twice during a customer demo this morning. Smaller carts work fine. I've attached the request IDs in a follow-up — this is blocking our launch on Thursday.",
    customerName: "Priya Raman",
    customerEmail: "priya@fieldnote.example",
    company: "Fieldnote Studio",
    channel: "email",
    status: "open",
    category: "Bug report",
    priority: "urgent",
    sentiment: "frustrated",
    confidence: 0.91,
    rationale:
      "Production checkout failure with an explicit launch deadline. Classified as a bug rather than billing because the request fails at the payment step.",
    draft:
      "Hi Priya,\n\nThanks for flagging this — a 500 specifically above $2,000 is a pattern we can chase, and I can see why it turned up in the middle of a demo. I've logged it as our top priority today, and the request IDs will help us trace the failed payment step.\n\nNext: I'm checking the checkout logs now and will come back within the hour with either a fix or a workaround you can use this afternoon.\n\nJoshua",
    aiState: "ready",
    assignee: null,
    createdHoursAgo: 0.6,
    slaMinutes: 60,
  },
  {
    reference: "SUP-1041",
    subject: "Copy of September invoice with our PO number",
    body: "Our AP team needs the September invoice restated with purchase order ML-4482 in the reference field — their portal rejects anything without it. Could you resend it as a PDF? The amount looks right, it's only the reference that's missing.",
    customerName: "Dana Whitfield",
    customerEmail: "dana.whitfield@meridianlabs.example",
    company: "Meridian Labs",
    channel: "email",
    status: "open",
    category: "Billing",
    priority: "normal",
    sentiment: "neutral",
    confidence: 0.88,
    rationale:
      "Invoice document correction with no revenue or access impact. Normal priority because the payment itself is not disputed.",
    draft:
      "Hi Dana,\n\nOf course. I've asked finance to reissue the September invoice as a PDF with PO ML-4482 in the reference field; you should have it by tomorrow morning. The amount and tax treatment stay exactly the same, so AP can match it against the existing record.\n\nIf their portal needs a specific filename format, send it over and we'll match that too.\n\nJoshua",
    aiState: "ready",
    assignee: "Joshua Mcallister",
    createdHoursAgo: 3,
    slaMinutes: 1440,
  },
  {
    reference: "SUP-1039",
    subject: "Rotating API keys without dropping live traffic",
    body: "We need to rotate the production key for the tracking integration this week — it was included in a repo that a contractor had access to. Is there a way to overlap keys so our workers don't start failing during the switch? We process about 40k events a day.",
    customerName: "Marcus Bell",
    customerEmail: "marcus.bell@halcyonfreight.example",
    company: "Halcyon Freight",
    channel: "email",
    status: "open",
    category: "Integration",
    priority: "high",
    sentiment: "neutral",
    confidence: 0.86,
    rationale:
      "Credential rotation with live production traffic at risk. High rather than urgent because there is no evidence of misuse or an outage.",
    draft:
      "Hi Marcus,\n\nYes — create the replacement key first, deploy it to your workers, confirm traffic is flowing, then revoke the old key. The overlap window is unlimited, so you can take a full day if you want to watch the dashboards.\n\nOne thing to check: the worker that queues events may cache the key at startup. Roll it with a restart rather than a live reload so every process picks up the new value. Happy to review the rollout plan before you start.\n\nJoshua",
    aiState: "ready",
    assignee: null,
    createdHoursAgo: 5,
    slaMinutes: 240,
  },
  {
    reference: "SUP-1037",
    subject: "Locked out after SSO tenant change",
    body: "Our identity provider was moved to a new tenant yesterday and now nobody on the ops team can sign in — we get 'invalid SAML response'. Six people are locked out and the shared admin account is disabled. We have orders to process today.",
    customerName: "Tomás Ferreira",
    customerEmail: "tomas@northwindsupply.example",
    company: "Northwind Supply",
    channel: "email",
    status: "open",
    category: "Account access",
    priority: "high",
    sentiment: "angry",
    confidence: 0.84,
    rationale:
      "Multiple users locked out with same-day business impact. Access category because the failure follows an identity-provider migration.",
    draft:
      "Hi Tomás,\n\nThat error after a tenant migration usually means the SAML audience or the signing certificate no longer matches on our side. Six people locked out is not something I want sitting in a queue — I'm treating it as a priority this morning.\n\nCan you send the new IdP metadata file, or the entity ID and certificate? With that I can update the connection and test it against a staging account before touching the shared admin login.\n\nJoshua",
    aiState: "ready",
    assignee: null,
    createdHoursAgo: 9,
    slaMinutes: 240,
  },
  {
    reference: "SUP-1036",
    subject: "CSV import for supplier price lists",
    body: "We're still re-typing supplier price lists into the tool every month. Is there any chance of a CSV import this quarter? Even a basic one that maps columns would save us about three hours a month. No rush if it's already on the roadmap.",
    customerName: "Elena Marsh",
    customerEmail: "elena@brightwellgoods.example",
    company: "Brightwell Goods",
    channel: "form",
    status: "open",
    category: null,
    priority: null,
    sentiment: "neutral",
    confidence: null,
    rationale: null,
    draft: null,
    aiState: "pending",
    assignee: null,
    createdHoursAgo: 26,
    slaMinutes: 2880,
  },
  {
    reference: "SUP-1034",
    subject: "Webhook deliveries stopped at 04:00 UTC",
    body: "Our endpoint has received nothing since 04:00 UTC. The dashboard shows events queued but no delivery attempts. We're losing order status updates for the whole European morning. Please check from your side — we haven't changed anything on ours.",
    customerName: "Marcus Bell",
    customerEmail: "marcus.bell@halcyonfreight.example",
    company: "Halcyon Freight",
    channel: "email",
    status: "open",
    category: "Integration",
    priority: "urgent",
    sentiment: "frustrated",
    confidence: 0.93,
    rationale:
      "Delivery outage on a live integration with a customer-facing morning window. Queued events with no attempts point at the delivery worker.",
    draft:
      "Hi Marcus,\n\nThanks — a growing queue with no delivery attempts points at our side, not yours. I'm checking the delivery worker and the signing configuration now.\n\nIf the backlog is intact we can replay everything after the fix, so no order status should be lost. I'll update you within 30 minutes either way.\n\nJoshua",
    aiState: "ready",
    assignee: null,
    createdHoursAgo: 0.7,
    slaMinutes: 60,
  },
  {
    reference: "SUP-1032",
    subject: "Duplicate charge on card ending 4471",
    body: "We were charged twice for November — $1,240 on 3 November and the same amount again on 4 November. Our finance lead has already flagged it. Please refund the duplicate; the card ending 4471 is on file.",
    customerName: "Priya Raman",
    customerEmail: "priya@fieldnote.example",
    company: "Fieldnote Studio",
    channel: "email",
    status: "open",
    category: "Billing",
    priority: "urgent",
    sentiment: "frustrated",
    confidence: 0.9,
    rationale:
      "Direct financial impact with money already moved. Billing category; urgent because a duplicate payment is outstanding.",
    draft:
      "Hi Priya,\n\nThanks for catching it, and sorry for the double charge. I can see both November payments and I'm having the duplicate refunded to the card ending 4471 today — duplicate charges are refunded in full once the processor confirms them.\n\nYou'll get a confirmation by email as soon as it's issued. If your finance lead needs a short letter explaining the correction, I can send one.\n\nJoshua",
    aiState: "ready",
    assignee: "Joshua Mcallister",
    createdHoursAgo: 0.35,
    slaMinutes: 60,
  },
  {
    reference: "SUP-1030",
    subject: "Delivery ETA for PO 88213",
    body: "Our warehouse is planning next week's install and needs a firm ETA for PO 88213 — the panel enclosures. The portal shows 'in transit' but no date. If it slips past Thursday we'll need to reschedule the crew.",
    customerName: "Dana Whitfield",
    customerEmail: "dana.whitfield@meridianlabs.example",
    company: "Meridian Labs",
    channel: "email",
    status: "open",
    category: null,
    priority: null,
    sentiment: "neutral",
    confidence: null,
    rationale: null,
    draft: null,
    aiState: "pending",
    assignee: null,
    createdHoursAgo: 6,
    slaMinutes: 1440,
  },
  {
    reference: "SUP-1028",
    subject: "Dashboard is slow for accounts with 10k+ records",
    body: "Still happening this morning — about nine seconds to first paint on the orders tab. Smaller accounts are fine. It started after last week's release and it's making our Monday reporting painful.",
    customerName: "Elena Marsh",
    customerEmail: "elena@brightwellgoods.example",
    company: "Brightwell Goods",
    channel: "email",
    status: "open",
    category: "Bug report",
    priority: "normal",
    sentiment: "frustrated",
    confidence: 0.79,
    rationale:
      "Reproducible performance regression tied to account size. Normal because there is a workaround and no data loss.",
    draft:
      "Hi Elena,\n\nNine seconds on the orders tab for large accounts is not acceptable, and the fact that smaller accounts are fine is a useful clue. My guess is the orders query is scanning without the right index at your volume, but I want to confirm rather than guess.\n\nI'm profiling it against a 10k-record account today and will come back with what I find plus a timescale for the fix. Thanks for the extra detail.\n\nJoshua",
    aiState: "ready",
    assignee: null,
    createdHoursAgo: 8,
    slaMinutes: 1440,
    thread: [
      {
        author: "customer",
        body: "One more data point: it's fine on Firefox, slow on Chrome. Both are up to date.",
        hoursAgo: 4,
      },
    ],
  },
  {
    reference: "SUP-1026",
    subject: "Adding three seats mid-cycle",
    body: "We need to add three more users to the ops workspace. Billing runs on the 1st — will we be charged a full month for each, or is it prorated? Happy to proceed either way, just need to know what to expect.",
    customerName: "Tomás Ferreira",
    customerEmail: "tomas@northwindsupply.example",
    company: "Northwind Supply",
    channel: "email",
    status: "resolved",
    category: "Billing",
    priority: "low",
    sentiment: "positive",
    confidence: 0.87,
    rationale:
      "Low-complexity billing question with no deadline pressure. Resolved with a direct answer about proration.",
    draft:
      "Hi Tomás,\n\nYes — seats are prorated from the day they're added, so you'll see a partial charge on the next invoice rather than a full month. I've added three seats to the account and sent the confirmation to your finance contact.\n\nIf the new users need the ops role rather than standard access, tell me and I'll adjust permissions before they log in.\n\nJoshua",
    aiState: "ready",
    assignee: "Joshua Mcallister",
    createdHoursAgo: 48,
    slaMinutes: 2880,
    resolvedHoursAgo: 22,
    thread: [
      {
        author: "agent",
        body: "Hi Tomás,\n\nYes — seats are prorated from the day they're added, so you'll see a partial charge on the next invoice rather than a full month. I've added three seats to the account and sent the confirmation to your finance contact.\n\nIf the new users need the ops role rather than standard access, tell me and I'll adjust permissions before they log in.\n\nJoshua",
        hoursAgo: 22,
      },
    ],
  },
  {
    reference: "SUP-1024",
    subject: "Xero export missing tax lines",
    body: "The Xero export for October shows the tax total but drops the per-line tax breakdown, so our bookkeeper can't reconcile. Screenshots attached. This is the second month it's happened and I'd rather not manually rebuild the file again.",
    customerName: "Dana Whitfield",
    customerEmail: "dana.whitfield@meridianlabs.example",
    company: "Meridian Labs",
    channel: "email",
    status: "pending",
    category: "Integration",
    priority: "high",
    sentiment: "frustrated",
    confidence: 0.85,
    rationale:
      "Export defect preventing reconciliation for a second month. High priority because it recurs and blocks finance, not urgent because no money is moving incorrectly.",
    draft:
      "Hi Dana,\n\nI've reproduced it: invoices with a mix of taxed and zero-rated lines export the tax total but drop the per-line breakdown, which is why Xero shows a mismatch. The fix is in review now.\n\nBefore I ship it, can you confirm whether your October export has already been reconciled? If it has, I'll send a corrected export for that month rather than asking you to redo it.\n\nJoshua",
    aiState: "ready",
    assignee: "Joshua Mcallister",
    createdHoursAgo: 30,
    slaMinutes: 240,
    thread: [
      {
        author: "agent",
        body: "Hi Dana,\n\nReproduced on our side: mixed taxed and zero-rated lines lose the per-line breakdown in the export. I'm checking whether the October file can be corrected retroactively before I ask you to re-export anything.\n\nJoshua",
        hoursAgo: 20,
      },
      {
        author: "customer",
        body: "October is already reconciled, so a corrected file would help. Thanks for the fast turnaround.",
        hoursAgo: 18,
      },
    ],
  },
  {
    reference: "SUP-1021",
    subject: "Access to the onboarding call recording",
    body: "Could you send over the recording from Tuesday's onboarding call, plus the written summary? Two people on our side missed it and we want the integration decisions in writing before the next session.",
    customerName: "Marcus Bell",
    customerEmail: "marcus.bell@halcyonfreight.example",
    company: "Halcyon Freight",
    channel: "chat",
    status: "resolved",
    category: "Account access",
    priority: "low",
    sentiment: "positive",
    confidence: 0.83,
    rationale:
      "Access to a shared recording with no time pressure. Low priority; resolved by sharing the folder and summary.",
    draft:
      "Hi Marcus,\n\nThe recording and the written summary are both in the shared folder now — I've sent you an invite separately. The summary covers the three integration decisions and the two open questions about driver status mapping.\n\nIf anyone else on your side needs access, send me their email and I'll add them.\n\nJoshua",
    aiState: "ready",
    assignee: "Joshua Mcallister",
    createdHoursAgo: 72,
    slaMinutes: 2880,
    resolvedHoursAgo: 50,
    thread: [
      {
        author: "agent",
        body: "Hi Marcus,\n\nThe recording and the written summary are both in the shared folder now — I've sent you an invite separately. The summary covers the three integration decisions and the two open questions about driver status mapping.\n\nIf anyone else on your side needs access, send me their email and I'll add them.\n\nJoshua",
        hoursAgo: 50,
      },
    ],
  },
];
