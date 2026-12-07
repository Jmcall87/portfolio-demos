import { DemoHeader } from "@/components/ui/demo-header";
import { getWebhookEvents, getWebhookStats } from "@/db/queries/webhooks";
import { getDemo } from "@/lib/demos";
import { formatDateTime } from "@/lib/format";
import { signPayload, WEBHOOK_SECRET } from "@/lib/webhook";
import { WebhookInspector } from "./inspector";

export const metadata = { title: "Webhook Inspector" };
export const dynamic = "force-dynamic";

export default function WebhookInspectorPage() {
  const demo = getDemo("webhook-inspector");
  const events = getWebhookEvents();
  const stats = getWebhookStats();

  const sampleBody = JSON.stringify({
    id: "evt_demo_001",
    type: "order.created",
    data: { object: { reference: "ORD-1046", total: 24900 } },
  });
  const sampleSignature = signPayload(sampleBody);
  const sampleCurl = `curl -X POST http://localhost:3000/api/demos/webhook-inspector/receive \\
  -H 'content-type: application/json' \\
  -H 'x-signature: ${sampleSignature}' \\
  -d '${sampleBody}'`;

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="A real capture endpoint stores every payload, header and byte count. Open an event to pretty-print the JSON, check its HMAC signature against the demo secret, and replay it into the log."
        actions={<span className="chip">{formatDateTime(new Date())} UTC</span>}
        meta={[
          { label: "Events stored", value: `${stats.total}` },
          { label: "Invalid signatures", value: `${stats.invalid}` },
          { label: "Replays", value: `${stats.replayed}` },
          { label: "Verification", value: "HMAC-SHA256 · x-signature" },
        ]}
      />

      <WebhookInspector
        events={events}
        secret={WEBHOOK_SECRET}
        sampleCurl={sampleCurl}
      />
    </div>
  );
}
