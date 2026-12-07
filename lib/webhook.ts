import { createHmac, timingSafeEqual } from "node:crypto";

/** Demo signing secret. It is printed in the UI so the flow can be tried. */
export const WEBHOOK_SECRET = "whsec_demo_4f8c2a91b7e3d650";

export function signPayload(body: string, secret: string = WEBHOOK_SECRET): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function verifySignature(body: string, signature: string): boolean {
  const expected = signPayload(body);
  const a = Buffer.from(expected);
  const b = Buffer.from((signature ?? "").replace(/^sha256=/, ""));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function prettyJson(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}
