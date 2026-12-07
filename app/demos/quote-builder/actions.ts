"use server";

import { revalidatePath } from "next/cache";
import { saveQuote } from "@/db/queries/quotes";
import type { SaveQuotePayload } from "@/lib/quote-validation";
import type { QuoteRecord } from "@/lib/types";

export async function saveQuoteAction(
  payload: SaveQuotePayload,
): Promise<{ ok: true; quote: QuoteRecord } | { ok: false; errors: Record<string, string> }> {
  const result = saveQuote(payload);

  if (result.ok) {
    revalidatePath("/demos/quote-builder");
  }

  return result;
}
