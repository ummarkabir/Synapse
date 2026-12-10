import type { MetadataRoute } from "next";

import { absoluteUrl, siteUrl } from "@/lib/env";

/**
 * Indexing is allowed only when NEXT_PUBLIC_SITE_URL points at the real domain,
 * so preview and local builds are never indexed by accident.
 */
export default function robots(): MetadataRoute.Robots {
  const indexable = process.env.NEXT_PUBLIC_SITE_URL && !siteUrl.includes("localhost") && process.env.SITE_INDEXING !== "false";
  return indexable
    ? { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] }], sitemap: absoluteUrl("/sitemap.xml"), host: siteUrl }
    : { rules: [{ userAgent: "*", disallow: "/" }] };
}
