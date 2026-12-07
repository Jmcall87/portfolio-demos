import { DemoHeader } from "@/components/ui/demo-header";
import {
  getOutbox,
  getThreadsByTicket,
  getTickets,
  getTriageStats,
} from "@/db/queries/tickets";
import { providerInfo } from "@/lib/ai/provider";
import { getDemo } from "@/lib/demos";
import { TriageInbox } from "./inbox";

export const metadata = { title: "Triage Inbox" };
export const dynamic = "force-dynamic";

export default function TriageInboxPage() {
  const demo = getDemo("triage-inbox");
  const tickets = getTickets();
  const threads = getThreadsByTicket();
  const outbox = getOutbox();
  const stats = getTriageStats();
  const provider = providerInfo();

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="A support queue where every ticket arrives with a category, a priority, a confidence score and a draft you can edit. SLA clocks stay visible, and nothing is sent without a human."
        actions={
          <span className="chip">
            {provider.mode === "live" ? `OpenAI · ${provider.model}` : "Deterministic triage"}
          </span>
        }
        meta={[
          { label: "Queue", value: `${stats.open} open · ${stats.urgent} urgent` },
          { label: "First response", value: "1h urgent · 4h high · 1d normal" },
          { label: "Outbox", value: `${outbox.length} messages · local only` },
          { label: "Review", value: "Human approval before send" },
        ]}
      />

      <TriageInbox
        tickets={tickets}
        threads={threads}
        outbox={outbox}
        stats={stats}
        provider={{ mode: provider.mode === "live" ? "live" : "mock", model: provider.model }}
      />
    </div>
  );
}
