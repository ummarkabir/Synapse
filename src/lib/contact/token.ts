import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Form timing token: proves the form was loaded at least a few seconds before it was
 * submitted (bots tend to post instantly) and expires after a day.
 * Signed with CONTACT_FORM_SECRET when configured.
 */

const MIN_AGE_MS = 3_000;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

// Per-process fallback secret; tokens then only verify on the instance that issued them,
// so production deployments should set CONTACT_FORM_SECRET.
const fallbackSecret = randomBytes(32).toString("hex");

function secret() {
  return process.env.CONTACT_FORM_SECRET || fallbackSecret;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function issueFormToken(now = Date.now()) {
  const payload = `${now}.${randomBytes(6).toString("base64url")}`;
  return `${payload}.${sign(payload)}`;
}

export type TokenCheck = { ok: true } | { ok: false; reason: "missing" | "invalid" | "too_fast" | "expired" };

export function verifyFormToken(token: unknown, now = Date.now()): TokenCheck {
  if (typeof token !== "string" || !token) return { ok: false, reason: "missing" };
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "invalid" };
  const [issued, nonce, signature] = parts as [string, string, string];
  const expected = Buffer.from(sign(`${issued}.${nonce}`));
  const given = Buffer.from(signature);
  const signed = expected.length === given.length && timingSafeEqual(expected, given);
  // Without a shared secret, another server instance may have issued the token:
  // fall back to the timing check alone rather than rejecting a genuine visitor.
  if (!signed && process.env.CONTACT_FORM_SECRET) return { ok: false, reason: "invalid" };
  const age = now - Number(issued);
  if (!Number.isFinite(age)) return { ok: false, reason: "invalid" };
  if (age < MIN_AGE_MS) return { ok: false, reason: "too_fast" };
  if (age > MAX_AGE_MS) return { ok: false, reason: "expired" };
  return { ok: true };
}
