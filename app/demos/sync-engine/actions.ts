"use server";

import { revalidatePath } from "next/cache";
import { resolveSyncPair, runMatching } from "@/db/queries/sync";
import type { SyncResolution } from "@/lib/types";

const PATH = "/demos/sync-engine";

export async function runMatchingAction(): Promise<{
  ok: boolean;
  runId?: number;
  error?: string;
}> {
  try {
    const run = runMatching();
    revalidatePath(PATH);
    return { ok: true, runId: run.id };
  } catch {
    return { ok: false, error: "The matching run could not be created. Try again." };
  }
}

export async function resolvePairAction(
  pairId: number,
  resolution: SyncResolution,
): Promise<{ ok: boolean; error?: string }> {
  const result = resolveSyncPair(pairId, resolution, "");
  if (result.ok) revalidatePath(PATH);
  return result;
}
