import { NextResponse } from "next/server";
import { recordWebhook } from "@/db/queries/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const raw = await request.text();
  const url = new URL(request.url);
  const headers = Object.fromEntries(request.headers.entries());
  const signature = request.headers.get("x-signature") ?? "";

  const result = recordWebhook({
    method: request.method,
    path: url.pathname,
    headers,
    body: raw,
    signature,
  });

  if (!result.ok) {
    return NextResponse.json({ received: false, error: result.error }, { status: result.status });
  }

  return NextResponse.json(
    {
      received: true,
      id: result.event.id,
      eventId: result.event.eventId,
      signatureValid: result.event.signatureValid,
    },
    { status: 202 },
  );
}
