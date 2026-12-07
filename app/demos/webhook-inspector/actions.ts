"use server";

import { revalidatePath } from "next/cache";
import { recordWebhook } from "@/db/queries/webhooks";
import { signPayload, WEBHOOK_SECRET } from "@/lib/webhook";

const PATH = "/demos/webhook-inspector";

export async function sendTestEventAction(): Promise<{
  ok: boolean;
  id?: number;
  error?: string;
}> {
  const body = JSON.stringify({
    id: `evt_test_${Date.now().toString(36)}`,
    type: "order.created",
    created: Math.floor(Date.now() / 1000),
    data: { object: { reference: "ORD-1046", customer: "Avery Quinn", total: 24900 } },
  });

  const result = recordWebhook({
    method: "POST",
    path: "/api/demos/webhook-inspector/receive",
    headers: {
      "content-type": "application/json",
      "user-agent": "Demo-Provider/1.0",
      "x-signature": signPayload(body, WEBHOOK_SECRET),
      "x-event-id": JSON.parse(body).id,
    },
    body,
    signature: signPayload(body),
  });

  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath(PATH);
  return { ok: true, id: result.event.id };
}
