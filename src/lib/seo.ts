import type { Metadata } from "next";

import { absoluteUrl, siteUrl } from "./env";

const SITE_NAME = "Synapse";
const DEFAULT_DESCRIPTION =
  "Synapse is an independent design and technology collective. We connect strategy, design and technology to create digital experiences that move businesses forward.";

type PageMetaInput = {
  title?: string;
  description?: string;
  path: string;
  /** Path to a route-specific Open Graph image; defaults to the generated site image. */
  image?: string;
  noIndex?: boolean;
  type?: "website" | "article";
};

/** Consistent per-page metadata: canonical URL, Open Graph and Twitter cards. */
export function pageMetadata({ title, description = DEFAULT_DESCRIPTION, path, image, noIndex, type = "website" }: PageMetaInput): Metadata {
  const url = absoluteUrl(path);
  const ogTitle = title ? `${title} — ${SITE_NAME}` : `${SITE_NAME} — Intelligence by design.`;
  return {
    title: title ?? { absolute: `${SITE_NAME} — Intelligence by design.` },
    description,
    alternates: { canonical: url },
    openGraph: {
      type,
      url,
      siteName: SITE_NAME,
      title: ogTitle,
      description,
      locale: "en_GB",
      ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: ogTitle }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      ...(image ? { images: [image] } : {}),
    },
    robots: noIndex ? { index: false, follow: false } : undefined,
  };
}

export const defaultDescription = DEFAULT_DESCRIPTION;
export { SITE_NAME };

/* -------------------------------------------------------------------------- */
/* Structured data (JSON-LD)                                                  */
/* -------------------------------------------------------------------------- */

type Json = Record<string, unknown>;

export function organizationJsonLd(input: { description: string; email: string | null; sameAs: string[] }): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: SITE_NAME,
    url: siteUrl,
    logo: absoluteUrl("/icon.svg"),
    slogan: "Intelligence by design.",
    description: input.description,
    ...(input.email ? { email: input.email } : {}),
    ...(input.sameAs.length ? { sameAs: input.sameAs } : {}),
  };
}

export function websiteJsonLd(): Json {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    url: siteUrl,
    name: SITE_NAME,
    inLanguage: "en-GB",
    publisher: { "@id": `${siteUrl}/#organization` },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function caseStudyJsonLd(input: { title: string; description: string; path: string; client: string; url: string | null }): Json {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: input.title,
    headline: `${input.title} — Case Study`,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: "en-GB",
    creator: { "@id": `${siteUrl}/#organization` },
    about: {
      "@type": "Organization",
      name: input.client,
      ...(input.url ? { url: input.url } : {}),
    },
  };
}

/** Serialise JSON-LD safely for inline <script> tags. */
export function jsonLdScript(data: Json | Json[]) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
