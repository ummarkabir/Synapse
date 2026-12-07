import "server-only";

/**
 * Sliding-window rate limiter keyed by client IP.
 *
 * In-memory, so limits apply per server instance. That is adequate alongside the other
 * spam defences; for strict global limits on serverless platforms, replace this with a
 * shared store (e.g. Redis/Upstash) behind the same function signature.
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = Math.max(1, Number(process.env.CONTACT_RATE_LIMIT) || 5);
const hits = new Map<string, number[]>();

export function rateLimit(key: string, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) {
    hits.set(key, recent);
    const retryAfter = Math.ceil((WINDOW_MS - (now - recent[0]!)) / 1000);
    return { ok: false as const, retryAfter };
  }
  recent.push(now);
  hits.set(key, recent);
  // Opportunistic cleanup so the map cannot grow without bound.
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  }
  return { ok: true as const };
}

export function clientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? "unknown";
}
