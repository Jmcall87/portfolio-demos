"use server";

import { revalidatePath } from "next/cache";
import { saveExtraction, type SaveExtractionInput } from "@/db/queries/extractions";
import type { ExtractionConfidence } from "@/lib/types";

function clampConfidence(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 1);
}

export async function saveExtractionAction(
  input: SaveExtractionInput,
): Promise<{ ok: boolean; id?: number; errors: Record<string, string> }> {
  if (input.source !== "upload" && input.source !== "paste") {
    return { ok: false, errors: { form: "Unknown extraction source." } };
  }

  const confidence = Object.fromEntries(
    Object.entries(input.confidence ?? {}).map(([key, value]) => [
      key,
      clampConfidence(Number(value)),
    ]),
  ) as unknown as ExtractionConfidence;

  const result = saveExtraction({ ...input, confidence });

  if (!result.ok) return { ok: false, errors: result.errors };

  revalidatePath("/demos/invoice-extractor");
  return { ok: true, id: result.extraction.id, errors: {} };
}
