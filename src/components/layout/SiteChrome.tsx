import type { ReactNode } from "react";

import { Analytics } from "@/components/analytics/Analytics";
import { ReviewBanner } from "@/components/content/Pending";
import { Footer } from "@/components/layout/Footer";
import { Nav } from "@/components/layout/Nav";
import { PageTransition } from "@/components/motion/PageTransition";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { getCompany, getEcosystem, getProjects, getSite } from "@/lib/content";
import { defaultDescription, jsonLdScript, organizationJsonLd, websiteJsonLd } from "@/lib/seo";

/** The public website's frame: navigation, smooth scrolling, transitions and footer. */
export function SiteChrome({ children }: { children: ReactNode }) {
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
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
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
    </>
  );
}
