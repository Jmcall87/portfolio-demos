import { NextResponse } from "next/server";
import { getTicketById, saveTriageResult } from "@/db/queries/tickets";
import { callChat, providerInfo } from "@/lib/ai/provider";
import {
  classifyMock,
  parseLiveClassification,
  triagePrompt,
  type Classification,
} from "@/lib/ai/triage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
  }

  const { ticketIds } = payload as { ticketIds?: unknown };
  const ids = Array.isArray(ticketIds)
    ? ticketIds.filter((value): value is number => typeof value === "number" && Number.isFinite(value))
    : [];

  if (ids.length === 0) {
    return NextResponse.json({ error: "Select at least one ticket." }, { status: 400 });
  }

  if (ids.length > 20) {
    return NextResponse.json({ error: "Triage up to 20 tickets at a time." }, { status: 400 });
  }

  const tickets = ids
    .map((id) => getTicketById(id))
    .filter((ticket): ticket is NonNullable<typeof ticket> => ticket !== null);

  if (tickets.length === 0) {
    return NextResponse.json({ error: "Those tickets no longer exist." }, { status: 404 });
  }

  const provider = providerInfo();
  let fallbackReason: string | null = null;
  const results: Array<{ ticketId: number; provider: "openai" | "mock" } & Classification> = [];

  for (const ticket of tickets) {
    let classification: Classification;
    let usedProvider: "openai" | "mock" = "mock";

    if (provider.mode === "live") {
      try {
        const prompt = triagePrompt(ticket);
        const raw = await callChat(
          [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.user },
          ],
          { temperature: 0.2, json: true, maxTokens: 600 },
        );

        const parsed = parseLiveClassification(raw);
        if (!parsed) throw new Error("The response was not valid triage JSON.");
        classification = parsed;
        usedProvider = "openai";
      } catch (error) {
        classification = classifyMock(ticket);
        fallbackReason =
          error instanceof Error
            ? `Live triage fell back to the local classifier (${error.message.slice(0, 120)}).`
            : "Live triage fell back to the local classifier.";
      }
    } else {
      classification = classifyMock(ticket);
    }

    saveTriageResult(ticket.id, classification);
    results.push({ ticketId: ticket.id, provider: usedProvider, ...classification });
  }

  return NextResponse.json({
    results,
    provider: provider.mode,
    model: provider.model,
    fallbackReason,
  });
}
