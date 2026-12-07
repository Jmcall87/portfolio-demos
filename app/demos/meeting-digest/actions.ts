"use server";

import { revalidatePath } from "next/cache";
import { saveMeetingDigest } from "@/db/queries/meetings";

export async function saveMeetingDigestAction(input: {
  title: string;
  meetingDate: string;
  transcript: string;
  source: "paste" | "upload";
}): Promise<{ ok: boolean; id?: number; errors: Record<string, string> }> {
  if (input.source !== "paste" && input.source !== "upload") {
    return { ok: false, errors: { form: "Unknown transcript source." } };
  }

  const result = saveMeetingDigest(input);
  if (!result.ok) return { ok: false, errors: result.errors };

  revalidatePath("/demos/meeting-digest");
  return { ok: true, id: result.digest.id, errors: {} };
}
