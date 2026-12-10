import "server-only";

/**
 * Sliding-window rate limiter keyed by client IP.
 *
 * In-memory, so limits apply per server instance. That is adequate alongside the other
 * spam defences; for strict global limits on serverless platforms, replace this with a
 * shared store (e.g. Redis/Upstash) behind the same function signature.
 */

export function createRateLimiter({ windowMs, max }: { windowMs: number; max: number }) {
  const hits = new Map<string, number[]>();

  return function limit(key: string, now = Date.now()) {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      const retryAfter = Math.ceil((windowMs - (now - recent[0]!)) / 1000);
      return { ok: false as const, retryAfter };
    }
    recent.push(now);
    hits.set(key, recent);
    // Opportunistic cleanup so the map cannot grow without bound.
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    }
    return { ok: true as const };
  };
}

/** Contact form submissions: CONTACT_RATE_LIMIT per IP per 10 minutes (default 5). */
export const rateLimit = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: Math.max(1, Number(process.env.CONTACT_RATE_LIMIT) || 5),
});

export function clientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? "unknown";
}

/** True when a request's Origin header (if any) matches the host it was sent to. */
export function isSameOrigin(headers: Headers) {
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
