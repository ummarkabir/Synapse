import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getAdminConfig, type AdminConfig } from "./config";
import { verifyPasswordHash } from "./password";

/**
 * Admin sessions: a signed, httpOnly cookie scoped to /admin.
 *
 * The cookie holds the admin email, an expiry and a fingerprint of the configured
 * password, signed with HMAC-SHA256. Changing the password or the session secret
 * signs every existing session out.
 */

const COOKIE = "synapse_admin";
const COOKIE_PATH = "/admin";
const MAX_AGE_SECONDS = 12 * 60 * 60;

type SessionPayload = { v: 1; email: string; exp: number; pw: string };
export type AdminSession = { email: string; expiresAt: number };

const globalForSecret = globalThis as unknown as { __synapseAdminSecret?: string };

function sessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET;
  if (configured && configured.length >= 32) return configured;
  // Development only (production requires ADMIN_SESSION_SECRET, see config.ts): a random
  // secret per server run, kept on globalThis so hot reloads don't sign you out.
  globalForSecret.__synapseAdminSecret ??= randomBytes(32).toString("base64url");
  return globalForSecret.__synapseAdminSecret;
}

function sign(value: string) {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string) {
  // Compare fixed-length digests so neither content nor length leaks through timing.
  const da = createHmac("sha256", "synapse-compare").update(a).digest();
  const db = createHmac("sha256", "synapse-compare").update(b).digest();
  return timingSafeEqual(da, db);
}

function passwordFingerprint(config: Extract<AdminConfig, { enabled: true }>) {
  return sign(`pw:${config.password.value}`).slice(0, 16);
}

/** Checks a sign-in attempt against the configured credentials. */
export function checkCredentials(email: string, password: string): boolean {
  const config = getAdminConfig();
  if (!config.enabled) return false;
  const emailOk = safeEqual(email.trim().toLowerCase(), config.email);
  const passwordOk =
    config.password.kind === "hash" ? verifyPasswordHash(password, config.password.value) : safeEqual(password, config.password.value);
  return emailOk && passwordOk;
}

export async function createAdminSession() {
  const config = getAdminConfig();
  if (!config.enabled) throw new Error("Admin access is not configured.");
  const payload: SessionPayload = { v: 1, email: config.email, exp: Date.now() + MAX_AGE_SECONDS * 1000, pw: passwordFingerprint(config) };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const jar = await cookies();
  jar.set(COOKIE, `${encoded}.${sign(encoded)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: COOKIE_PATH,
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroyAdminSession() {
  const jar = await cookies();
  jar.set(COOKIE, "", { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: COOKIE_PATH, maxAge: 0 });
}

export function verifySessionToken(token: string | undefined): AdminSession | null {
  const config = getAdminConfig();
  if (!config.enabled || !token) return null;
  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const encoded = token.slice(0, dot);
  if (!safeEqual(token.slice(dot + 1), sign(encoded))) return null;
  let payload: SessionPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
  } catch {
    return null;
  }
  if (payload.v !== 1 || typeof payload.exp !== "number" || payload.exp < Date.now()) return null;
  if (payload.email !== config.email || payload.pw !== passwordFingerprint(config)) return null;
  return { email: payload.email, expiresAt: payload.exp };
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const jar = await cookies();
  return verifySessionToken(jar.get(COOKIE)?.value);
}

/**
 * Signs a small value so it can make a round trip through the browser unchanged (used
 * for uploads waiting to be saved). `purpose` keeps tokens for one use from being
 * accepted for another.
 */
export function signPayload(purpose: string, data: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify({ ...data, iat: Date.now() })).toString("base64url");
  return `${encoded}.${sign(`${purpose}:${encoded}`)}`;
}

/** Returns the signed value, or null if it was altered or is older than `maxAgeMs`. */
export function readSignedPayload(purpose: string, token: unknown, maxAgeMs: number): Record<string, unknown> | null {
  if (typeof token !== "string" || token.length > 2048) return null;
  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const encoded = token.slice(0, dot);
  if (!safeEqual(token.slice(dot + 1), sign(`${purpose}:${encoded}`))) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Record<string, unknown>;
    return typeof data.iat === "number" && Date.now() - data.iat < maxAgeMs ? data : null;
  } catch {
    return null;
  }
}

/**
 * Gate for every admin page and Server Action. Rendering a form only on an authenticated
 * page is not a security boundary, so each entry point calls this itself.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}

/** Only same-site admin paths are accepted as post-login destinations. */
export function safeAdminPath(value: unknown): string {
  const s = typeof value === "string" ? value.trim() : "";
  if (!/^\/admin(?:$|[/?#])/.test(s) || s.startsWith("/admin/login")) return "/admin";
  if (/[\\\u0000-\u001f]/.test(s) || s.startsWith("//")) return "/admin";
  return s;
}
