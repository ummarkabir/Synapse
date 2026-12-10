import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Password hashing for the admin login (scrypt, built into Node).
 * Stored as `scrypt:N:r:p:salt:hash` with base64url parts: no `$` characters, so the
 * value can sit in a .env file without being mangled by variable expansion.
 */

const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LENGTH, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64url"), hash.toString("base64url")].join(":");
}

export function isPasswordHash(value: string): boolean {
  return /^scrypt:\d+:\d+:\d+:[\w-]+:[\w-]+$/.test(value);
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  if (!isPasswordHash(stored)) return false;
  const [, n, r, p, salt, hash] = stored.split(":");
  const expected = Buffer.from(hash!, "base64url");
  const cost = Number(n);
  // Refuse absurd parameters rather than burning CPU on a malformed value.
  if (!Number.isInteger(cost) || cost < 1024 || cost > 2 ** 20 || expected.length < 16) return false;
  try {
    const actual = scryptSync(password, Buffer.from(salt!, "base64url"), expected.length, {
      N: cost,
      r: Number(r),
      p: Number(p),
      maxmem: 256 * 1024 * 1024,
    });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
