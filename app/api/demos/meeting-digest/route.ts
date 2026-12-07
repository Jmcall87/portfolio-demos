import { NextResponse } from "next/server";
import { buildDigest } from "@/lib/meeting-digest";
import { providerInfo } from "@/lib/ai/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let payload: { transcript?: unknown };

  try {
    payload = (await request.json()) as { transcript?: unknown };
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
  }

  const transcript = typeof payload.transcript === "string" ? payload.transcript.trim() : "";

  if (transcript.length < 200) {
    return NextResponse.json(
      { error: "Add at least a few paragraphs of transcript (200 characters)." },
      { status: 422 },
    );
  }

  if (transcript.length > 60_000) {
    return NextResponse.json(
      { error: "Keep the transcript under 60,000 characters." },
      { status: 413 },
    );
  }

  const digest = buildDigest(transcript);
  return NextResponse.json({ draft: digest, provider: providerInfo().mode });
}
