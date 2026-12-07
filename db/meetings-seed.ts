export interface MeetingSeed {
  title: string;
  daysAgo: number;
  transcript: string;
}

export const MEETING_SEEDS: MeetingSeed[] = [
  {
    title: "Meridian portal — sprint review",
    daysAgo: 4,
    transcript: `Dana Whitfield: Thanks everyone for joining. The main thing today is the billing sync and what we can safely promise for January.
Joshua Mcallister: The retry queue is working in staging. The remaining gap is the reconciliation report, which is still producing a few duplicate rows on partial refunds.
Dana Whitfield: We agreed to move the billing sync milestone to 16 January so we are not cutting the reconciliation report at the last minute.
Joshua Mcallister: That gives us two extra weeks. I'll confirm the revised milestone dates in the portal today.
Dana Whitfield: I will send the reconciliation spreadsheet from AP by Friday so you can test against real refunds.
Dana Whitfield: The Stripe sandbox is still rate-limited, which is a risk to the cutover if we need a full end-to-end run.
Joshua Mcallister: We can run the end-to-end test against our own mock ledger instead. It exercises the same queue and retry path.
Dana Whitfield: Good. Action: Priya to update the AP runbook with the new refund process by end of next week.
Joshua Mcallister: I'll also add the duplicate-row check to the release checklist. No due date on that one yet.
Dana Whitfield: One more decision — we are going with monthly reconciliation reports rather than weekly, because AP only closes monthly.
Joshua Mcallister: Understood. I'll keep the weekly job in staging for testing.`,
  },
  {
    title: "Halcyon quote builder — scoping call",
    daysAgo: 11,
    transcript: `Marcus Bell: We need the quote builder to handle accessorials without sales inventing line items every time.
Joshua Mcallister: The rate card already has lane and weight bands. Accessorials can be a separate lookup with a default price and a manual override.
Marcus Bell: We decided to launch with four accessorials: waiting time, liftgate, inside delivery and fuel surcharge.
Joshua Mcallister: I'll model those four as configurable rows. Sales will need an approval step above ten thousand euros.
Marcus Bell: Agreed. Anything above ten thousand euros needs a second sign-off from me or Elena.
Elena Marsh: I will send the current accessorial price list by Monday so the defaults are not guesses.
Joshua Mcallister: The risk is the old quotes use free-text surcharges, so migration will not be perfectly clean.
Marcus Bell: We can accept a manual review of the sixty open quotes rather than automating that.
Elena Marsh: I'll prepare the review list and share it with sales by end of next week.
Joshua Mcallister: Then I'll build the approval threshold first, before the PDF template, so we can test the workflow early.`,
  },
];
