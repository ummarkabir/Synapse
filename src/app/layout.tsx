import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "@/styles/globals.css";

import { siteUrl } from "@/lib/env";
import { defaultDescription, SITE_NAME } from "@/lib/seo";

import { hostGrotesk, jetbrainsMono } from "./fonts";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${SITE_NAME} — Intelligence by design.`, template: `%s — ${SITE_NAME}` },
  description: defaultDescription,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: { siteName: SITE_NAME, locale: "en_GB", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#101110",
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
};

/** Runs before paint: flags JS and reduced motion so reveals never hide content without them. */
const bootScript = `(function(){var d=document.documentElement;d.classList.add('js');try{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('reduced-motion')}catch(e){}})();`;

/**
 * Root document. The public website's frame lives in (site)/layout.tsx and the admin
 * area's in admin/layout.tsx, so each gets its own navigation.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${hostGrotesk.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body data-theme="dark" className="overflow-x-clip">
        {children}
      </body>
    </html>
  );
}
