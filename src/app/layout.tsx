import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "@/styles/globals.css";

import { Analytics } from "@/components/analytics/Analytics";
import { ReviewBanner } from "@/components/content/Pending";
import { Footer } from "@/components/layout/Footer";
import { Nav } from "@/components/layout/Nav";
import { PageTransition } from "@/components/motion/PageTransition";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { getCompany, getEcosystem, getProjects, getSite } from "@/lib/content";
import { siteUrl } from "@/lib/env";
import { defaultDescription, jsonLdScript, organizationJsonLd, SITE_NAME, websiteJsonLd } from "@/lib/seo";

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

export default function RootLayout({ children }: { children: ReactNode }) {
  const company = getCompany();
  const site = getSite();

  const routeLabels: Record<string, string> = {
    "/": "Home",
    ...Object.fromEntries(site.navigation.map((n) => [n.href, n.label])),
    "/contact": "Contact",
    "/privacy": "Privacy Policy",
    "/terms": "Terms of Use",
    ...Object.fromEntries(getProjects().map((p) => [`/work/${p.slug}`, p.title])),
    ...Object.fromEntries(getEcosystem().map((e) => [`/ecosystem/${e.slug}`, e.name])),
  };

  const jsonLd = [
    organizationJsonLd({
      description: defaultDescription,
      email: company.contact.email,
      sameAs: company.social.map((s) => s.url),
    }),
    websiteJsonLd(),
  ];

  return (
    <html lang="en-GB" className={`${hostGrotesk.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      </head>
      <body data-theme="dark" className="overflow-x-clip">
        <a
          href="#main"
          className="sr-only-focusable left-4 top-4 z-[80] rounded-full bg-neural px-5 py-3 font-medium text-carbon"
        >
          Skip to content
        </a>
        <SmoothScroll>
          <PageTransition labels={routeLabels}>
            <Nav items={site.navigation} cta={site.cta} secondaryTagline={company.secondaryTagline} />
            <main id="main" tabIndex={-1} className="outline-none">
              {children}
            </main>
            <Footer />
          </PageTransition>
        </SmoothScroll>
        <ReviewBanner />
        <Analytics />
      </body>
    </html>
  );
}
