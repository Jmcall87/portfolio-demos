import { NextResponse } from "next/server";
import { getAllChunks, getCorpusStats } from "@/db/queries/documents";
import { buildLivePrompt, composeMockAnswer, mockDelay } from "@/lib/ai/doc-qa";
import { callChat, providerInfo } from "@/lib/ai/provider";
import { retrieve } from "@/lib/ai/retrieval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a JSON body." }, { status: 400 });
  }

  const { question, documentId } = payload as {
    question?: unknown;
    documentId?: unknown;
  };

  if (typeof question !== "string" || question.trim().length < 3) {
    return NextResponse.json({ error: "Ask a question with at least a few words." }, { status: 400 });
  }

  if (question.length > 600) {
    return NextResponse.json({ error: "Keep the question under 600 characters." }, { status: 400 });
  }

  const scope = typeof documentId === "number" && Number.isFinite(documentId) ? documentId : null;

  try {
    const chunks = getAllChunks();
    const stats = getCorpusStats();
    const sources = retrieve(question, chunks, { limit: 4, documentId: scope });
    const provider = providerInfo();

    if (sources.length === 0) {
      const mock = composeMockAnswer(question, sources, stats.documentCount, stats.chunkCount);
      return NextResponse.json({
        answer: mock.answer,
        sources: [],
        provider: "mock",
        model: "deterministic-mock",
        latencyMs: await mockDelay(question),
      });
    }

    if (provider.mode === "live") {
      const started = Date.now();

      try {
        const prompt = buildLivePrompt(question, sources, stats.documentCount);
        const answer = await callChat(
          [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.user },
          ],
          { temperature: 0.1, maxTokens: 500 },
        );

        return NextResponse.json({
          answer,
          sources,
          provider: "openai",
          model: provider.model,
          latencyMs: Date.now() - started,
        });
      } catch (error) {
        const latency = await mockDelay(question);
        const mock = composeMockAnswer(question, sources, stats.documentCount, stats.chunkCount);

        return NextResponse.json({
          answer: mock.answer,
          sources,
          provider: "mock",
          model: "deterministic-mock",
          latencyMs: Date.now() - started + latency,
          fallbackReason:
            error instanceof Error
              ? `Live provider unavailable (${error.message.slice(0, 120)}). Answered with the local mock.`
              : "Live provider unavailable. Answered with the local mock.",
        });
      }
    }

    const latency = await mockDelay(question);
    const mock = composeMockAnswer(question, sources, stats.documentCount, stats.chunkCount);

    return NextResponse.json({
      answer: mock.answer,
      sources,
      provider: "mock",
      model: "deterministic-mock",
      latencyMs: latency,
    });
  } catch (error) {
    console.error("doc-qa ask failed", error);
    return NextResponse.json(
      { error: "The question could not be answered. Try again in a moment." },
      { status: 500 },
    );
  }
}
