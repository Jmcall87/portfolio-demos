"use server";

import { revalidatePath } from "next/cache";
import {
  assignTickets,
  bulkSetStatus,
  sendTicketReply,
  setTicketStatus,
} from "@/db/queries/tickets";
import type { TicketStatus } from "@/lib/types";

function refresh() {
  revalidatePath("/demos/triage-inbox");
}

export async function sendReplyAction(
  ticketId: number,
  body: string,
): Promise<{ ok: boolean; error?: string }> {
  const result = sendTicketReply(ticketId, body);
  if (result.ok) refresh();
  return result;
}

export async function setTicketStatusAction(
  ticketId: number,
  status: TicketStatus,
): Promise<{ ok: boolean; error?: string }> {
  const result = setTicketStatus(ticketId, status);
  if (result.ok) refresh();
  return result;
}

export async function bulkStatusAction(
  ticketIds: number[],
  status: TicketStatus,
): Promise<{ ok: boolean; updated: number }> {
  const result = bulkSetStatus(ticketIds, status);
  refresh();
  return result;
}

export async function assignAction(
  ticketIds: number[],
  assignee: string | null,
): Promise<{ ok: boolean; updated: number }> {
  const result = assignTickets(ticketIds, assignee);
  refresh();
  return result;
}
