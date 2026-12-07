import Script from "next/script";

/**
 * Privacy-friendly analytics, loaded only when configured.
 * Plausible is cookieless, so it does not require a consent banner under UK GDPR/PECR.
 * To use a cookie-based provider instead, gate it behind explicit consent.
 */
export function Analytics() {
  const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  if (!domain) return null;
  const src = process.env.NEXT_PUBLIC_PLAUSIBLE_SRC || "https://plausible.io/js/script.js";
  return <Script defer data-domain={domain} src={src} strategy="afterInteractive" />;
}
