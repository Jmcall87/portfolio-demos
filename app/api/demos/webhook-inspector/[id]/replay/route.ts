import { NextResponse } from "next/server";
import { replayWebhook } from "@/db/queries/webhooks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: rawId } = await params;

  if (!/^\d+$/.test(rawId)) {
    return NextResponse.json({ error: "Event id must be a positive integer." }, { status: 400 });
  }

  const result = replayWebhook(Number(rawId));
  if (!result.ok || !result.event) {
    return NextResponse.json({ error: result.error ?? "Replay failed." }, { status: 404 });
  }

  return NextResponse.json({
    replayed: true,
    event: {
      id: result.event.id,
      eventId: result.event.eventId,
      replayCount: result.event.replayCount,
    },
  });
}
