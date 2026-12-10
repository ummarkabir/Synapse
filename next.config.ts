import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy.
 * Third-party origins are only allowed when the integration that needs them is configured,
 * so an unconfigured deployment ships the tightest policy possible.
 */
function contentSecurityPolicy() {
  const turnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const plausibleHost = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC
    ? new URL(process.env.NEXT_PUBLIC_PLAUSIBLE_SRC).origin
    : process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN
      ? "https://plausible.io"
      : null;

  const scriptSrc = ["'self'", "'unsafe-inline'"];
  if (isDev) scriptSrc.push("'unsafe-eval'");
  if (turnstile) scriptSrc.push("https://challenges.cloudflare.com");
  if (plausibleHost) scriptSrc.push(plausibleHost);

  const connectSrc = ["'self'"];
  if (plausibleHost) connectSrc.push(plausibleHost);
  if (isDev) connectSrc.push("ws:", "wss:");

  const frameSrc = turnstile ? ["https://challenges.cloudflare.com"] : ["'none'"];

  return [
    `default-src 'self'`,
    `script-src ${scriptSrc.join(" ")}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self' data:`,
    `connect-src ${connectSrc.join(" ")}`,
    `frame-src ${frameSrc.join(" ")}`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
    isDev ? "" : "upgrade-insecure-requests",
  ]
    .filter(Boolean)
    .join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The idle "N" badge sits over the admin sidebar's Sign out button and the mobile save bar.
  // Build and runtime errors still appear in development.
  devIndicators: false,
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 828, 1080, 1280, 1600, 1920, 2560],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
