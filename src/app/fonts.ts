import localFont from "next/font/local";

/**
 * Self-hosted, subset variable fonts (no third-party font requests).
 * Host Grotesk: architectural grotesque for display and text.
 * JetBrains Mono: small uppercase technical labels.
 */
export const hostGrotesk = localFont({
  src: "../../node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2",
  variable: "--font-host",
  weight: "300 800",
  display: "swap",
  preload: true,
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const jetbrainsMono = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains",
  weight: "100 800",
  display: "swap",
  preload: false,
  fallback: ["ui-monospace", "Menlo", "monospace"],
});
