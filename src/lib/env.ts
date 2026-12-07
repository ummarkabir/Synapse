/**
 * Public, non-secret configuration. Secrets are read only inside server modules.
 */

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/**
 * Content review mode highlights unverified business information (see review.pending
 * in /content). On by default in development; opt in elsewhere with
 * NEXT_PUBLIC_CONTENT_REVIEW=true (e.g. on preview deployments).
 */
export const reviewMode =
  process.env.NEXT_PUBLIC_CONTENT_REVIEW === "true" ||
  (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_CONTENT_REVIEW !== "false");

export function absoluteUrl(pathname = "/") {
  return `${siteUrl}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}
