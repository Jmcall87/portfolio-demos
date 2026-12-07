"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { markInvoicePaid } from "@/db/queries/portal";
import {
  clearSessionCookie,
  getSession,
  setSessionCookie,
  verifyCredentials,
} from "@/lib/auth";

export interface LoginState {
  error: string | null;
}

export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Enter both your email address and password." };
  }

  const user = verifyCredentials(email, password);
  if (!user) {
    return { error: "That email and password don’t match a demo account. Use one below." };
  }

  await setSessionCookie(user);
  redirect(user.role === "admin" ? "/demos/client-portal?view=admin" : "/demos/client-portal");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/demos/client-portal/login");
}

export async function markInvoicePaidAction(
  invoiceId: number,
): Promise<{ ok: boolean; error?: string }> {
  const session = await getSession();

  if (!session) return { ok: false, error: "Your session expired. Sign in again." };
  if (session.role !== "admin") {
    return { ok: false, error: "Only the studio admin can mark invoices paid." };
  }

  const result = markInvoicePaid(invoiceId, session.name);
  revalidatePath("/demos/client-portal");
  return result;
}
