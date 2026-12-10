import "server-only";

import { isPasswordHash } from "./password";

/**
 * Admin access is configured entirely through environment variables, so no credential
 * ever lives in the repository:
 *
 *   ADMIN_EMAIL            the sign-in email address
 *   ADMIN_PASSWORD_HASH    scrypt hash created by `npm run admin:setup` (preferred), or
 *   ADMIN_PASSWORD         a plain password (at least 12 characters in production)
 *   ADMIN_SESSION_SECRET   32+ random characters used to sign the session cookie
 *                          (required in production; generated per run in development)
 *
 * The admin area stays locked until these are set.
 */

export type AdminConfig =
  | { enabled: true; email: string; password: { kind: "hash" | "plain"; value: string } }
  | { enabled: false; reason: string };

const isProduction = process.env.NODE_ENV === "production";

export function getAdminConfig(): AdminConfig {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const hash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const plain = process.env.ADMIN_PASSWORD;

  if (!email || (!hash && !plain)) {
    return { enabled: false, reason: "No admin login has been set up yet." };
  }
  if (hash && !isPasswordHash(hash)) {
    return { enabled: false, reason: "ADMIN_PASSWORD_HASH is not in the expected format. Run `npm run admin:setup` again." };
  }
  if (!hash && isProduction && plain!.length < 12) {
    return { enabled: false, reason: "ADMIN_PASSWORD must be at least 12 characters long." };
  }
  if (isProduction && (process.env.ADMIN_SESSION_SECRET?.length ?? 0) < 32) {
    return { enabled: false, reason: "ADMIN_SESSION_SECRET must be set to at least 32 random characters." };
  }
  return { enabled: true, email, password: hash ? { kind: "hash", value: hash } : { kind: "plain", value: plain! } };
}
