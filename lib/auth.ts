import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getUserByEmail } from "@/db/queries/portal";
import type { SessionUser } from "./types";

const COOKIE_NAME = "rs_session";
const SESSION_SECRET =
  process.env.SESSION_SECRET ?? "mcallister-studio-demo-session-secret-do-not-use-in-production";
const MAX_AGE_SECONDS = 60 * 60 * 12;

interface SessionPayload extends SessionUser {
  exp: number;
}

function sign(value: string): string {
  return createHmac("sha256", SESSION_SECRET).update(value).digest("base64url");
}

export function encodeSession(user: SessionUser): string {
  const payload: SessionPayload = { ...user, exp: Date.now() + MAX_AGE_SECONDS * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function decodeSession(token: string | undefined): SessionUser | null {
  if (!token) return null;

  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;

  const expected = sign(encoded);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(signatureBuffer, expectedBuffer)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!payload || typeof payload.id !== "number" || payload.exp < Date.now()) return null;

    return {
      id: payload.id,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      clientId: payload.clientId,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return decodeSession(store.get(COOKIE_NAME)?.value);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/** Looks up the user and compares a scrypt hash in constant time. */
export function verifyCredentials(email: string, password: string): SessionUser | null {
  const user = getUserByEmail(email);
  if (!user) return null;

  try {
    const computed = scryptSync(password, user.passwordSalt, 64);
    const stored = Buffer.from(user.passwordHash, "hex");
    if (stored.length !== computed.length) return null;
    if (!timingSafeEqual(stored, computed)) return null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      clientId: user.clientId,
    };
  } catch {
    return null;
  }
}
