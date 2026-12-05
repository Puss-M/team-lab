import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

/**
 * Session-version behaviour.
 *
 * The token format and the version comparison are duplicated here rather than
 * imported from `session.ts`, because that module imports `server-only` and
 * `next/headers` and cannot load under plain node. Keeping the assertions
 * against the *format* is the point: a password change has to make every
 * previously issued cookie fail, and the only thing linking them is `v`.
 */
const SECRET = "test-secret-at-least-16-chars";

function mint(sub: string, v: number, ttlMs = 60_000): string {
  const payload = Buffer.from(
    JSON.stringify({ sub, v, exp: Date.now() + ttlMs })
  ).toString("base64url");
  const sig = createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function read(token: string): { sub: string; v: number } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expect = createHmac("sha256", SECRET).update(payload).digest("base64url");
  if (expect !== sig) return null;
  const parsed = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (parsed.exp < Date.now()) return null;
  return { sub: parsed.sub, v: typeof parsed.v === "number" ? parsed.v : 0 };
}

/** Mirrors `currentMember()`: the cookie is only valid at the row's version. */
function accepts(token: string, rowVersion: number): boolean {
  const session = read(token);
  return session !== null && session.v === rowVersion;
}

test("a cookie issued before a password change is rejected", () => {
  const token = mint("member-1", 0);
  assert.equal(accepts(token, 0), true, "valid before the change");
  // changePassword bumps the row to 1.
  assert.equal(accepts(token, 1), false, "must fail after the change");
});

test("the token issued right after the change is accepted", () => {
  const token = mint("member-1", 1);
  assert.equal(accepts(token, 1), true);
});

test("a legacy token without a version is treated as version 0", () => {
  const payload = Buffer.from(
    JSON.stringify({ sub: "member-1", exp: Date.now() + 60_000 })
  ).toString("base64url");
  const sig = createHmac("sha256", SECRET).update(payload).digest("base64url");
  assert.equal(accepts(`${payload}.${sig}`, 0), true);
  // Once that member changes their password, the legacy cookie dies too.
  assert.equal(accepts(`${payload}.${sig}`, 1), false);
});

test("a tampered signature is rejected regardless of version", () => {
  const token = mint("member-1", 1);
  const [payload, sig] = token.split(".");
  const forged = `${payload}.${sig.slice(0, -2)}xx`;
  assert.equal(accepts(forged, 1), false);
});

test("an expired token is rejected", () => {
  const token = mint("member-1", 1, -1_000);
  assert.equal(accepts(token, 1), false);
});
