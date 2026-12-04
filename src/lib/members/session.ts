import "server-only";

/**
 * Signed, stateless session cookies for the invite-only member area.
 *
 * Format: base64url(payload).base64url(HMAC-SHA256). The payload carries only
 * the member id and an expiry; every request re-reads the member so a deleted
 * or demoted account loses access immediately.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { findMemberById, type Member } from "./store";

export const SESSION_COOKIE = "swift_session";
const TTL_SECONDS = 60 * 60 * 24 * 14;

function secret(): string {
  const value = process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET;
  if (value && value.length >= 16) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET 未配置，拒绝使用可猜测的默认值");
  }
  return "dev-only-session-secret-do-not-ship";
}

const b64url = (input: Buffer | string) =>
  Buffer.from(input).toString("base64url");

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createSessionToken(memberId: string): string {
  const payload = b64url(
    JSON.stringify({ sub: memberId, exp: Date.now() + TTL_SECONDS * 1000 })
  );
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string): { sub: string } | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = Buffer.from(sign(payload));
  const provided = Buffer.from(signature);
  if (
    expected.length !== provided.length ||
    !timingSafeEqual(expected, provided)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof parsed.sub !== "string" || typeof parsed.exp !== "number") {
      return null;
    }
    if (parsed.exp < Date.now()) return null;
    return { sub: parsed.sub };
  } catch {
    return null;
  }
}

/**
 * Optional parent-domain cookie so sibling subdomains (talk./notes.) share the
 * login. Left unset on localhost, where a dotted domain would be rejected.
 */
function cookieDomain(): string | undefined {
  const raw = process.env.SESSION_COOKIE_DOMAIN?.trim();
  if (!raw) return undefined;
  return raw.startsWith(".") ? raw : `.${raw}`;
}

export async function setSessionCookie(memberId: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(memberId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_SECONDS,
    domain: cookieDomain(),
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
}

/** Current member, or null. Always hits the store so role changes are live. */
export async function currentMember(): Promise<Member | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = readSessionToken(token);
  if (!session) return null;

  const member = await findMemberById(session.sub);
  return member ?? null;
}

export async function requireMember(): Promise<Member> {
  const member = await currentMember();
  if (!member) throw new Error("UNAUTHENTICATED");
  return member;
}

export async function requireAdmin(): Promise<Member> {
  const member = await requireMember();
  if (member.role !== "admin") throw new Error("FORBIDDEN");
  return member;
}
