"use server";

import { revalidatePath } from "next/cache";
import { createPurchaseOrder, type CreatePoInput } from "@/db/queries/reorder";

export async function sendPurchaseOrderAction(
  input: CreatePoInput,
): Promise<{ ok: boolean; number?: string; errors: Record<string, string> }> {
  const result = createPurchaseOrder(input);
  if (!result.ok) return { ok: false, errors: result.errors };

  revalidatePath("/demos/reorder-ops");
  return { ok: true, number: result.order.number, errors: {} };
}
