import type { MetadataRoute } from "next";

import { getEcosystem, getJournal, getProjects } from "@/lib/content";
import { absoluteUrl } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "monthly" | "yearly" | "weekly" = "monthly") => ({
    url: absoluteUrl(path),
    lastModified: now,
    changeFrequency,
    priority,
  });

  return [
    page("/", 1, "weekly"),
    page("/about", 0.8),
    page("/solutions", 0.8),
    page("/work", 0.9, "weekly"),
    page("/contact", 0.7),
    ...getProjects().map((p) => page(`/work/${p.slug}`, 0.8)),
    ...getEcosystem().map((e) => page(`/ecosystem/${e.slug}`, 0.6)),
    ...(getJournal().length ? [page("/insights", 0.6, "weekly"), ...getJournal().map((p) => page(`/insights/${p.slug}`, 0.5))] : []),
    page("/privacy", 0.2, "yearly"),
    page("/terms", 0.2, "yearly"),
  ];
}
