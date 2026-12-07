import "server-only";

import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import type { z } from "zod";

import {
  aboutSchema,
  capabilitiesFileSchema,
  companySchema,
  contactPageSchema,
  ecosystemSchema,
  postSchema,
  projectSchema,
  siteSchema,
  type Capability,
  type EcosystemEntry,
  type Post,
  type Project,
} from "./schema";

/**
 * Content repository.
 *
 * Reads structured JSON from /content and validates it. Pages depend only on the
 * functions exported here, so replacing the file source with a headless CMS means
 * re-implementing this module — not touching any component.
 */

const CONTENT_DIR = path.join(process.cwd(), "content");

function readJson<S extends z.ZodType>(file: string, schema: S): z.output<S> {
  const full = path.join(CONTENT_DIR, file);
  const raw = JSON.parse(fs.readFileSync(full, "utf8"));
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  • ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
    throw new Error(`Invalid content in content/${file}:\n${issues}`);
  }
  return result.data;
}

function readCollection<S extends z.ZodType>(dir: string, schema: S): z.output<S>[] {
  const full = path.join(CONTENT_DIR, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => readJson(path.join(dir, f), schema));
}

export const getCompany = cache(() => readJson("company.json", companySchema));
export const getSite = cache(() => readJson("site.json", siteSchema));
export const getAbout = cache(() => readJson("about.json", aboutSchema));
export const getContactPage = cache(() => readJson("contact.json", contactPageSchema));
export const getCapabilitiesFile = cache(() => readJson("capabilities.json", capabilitiesFileSchema));

export const getCapabilities = cache((): Capability[] => getCapabilitiesFile().capabilities);

export const getProjects = cache((): Project[] =>
  readCollection("projects", projectSchema)
    .filter((p) => p.published)
    .sort((a, b) => a.order - b.order),
);

export const getProject = cache((slug: string): Project | undefined => getProjects().find((p) => p.slug === slug));

/** The project that follows `slug`, wrapping around — used for next-project navigation. */
export function getNextProject(slug: string): Project | undefined {
  const projects = getProjects();
  if (projects.length < 2) return undefined;
  const i = projects.findIndex((p) => p.slug === slug);
  return projects[(i + 1) % projects.length];
}

export const getEcosystem = cache((): EcosystemEntry[] =>
  readCollection("ecosystem", ecosystemSchema)
    .filter((e) => e.published)
    .sort((a, b) => a.order - b.order),
);

export const getEcosystemEntry = cache((slug: string): EcosystemEntry | undefined =>
  getEcosystem().find((e) => e.slug === slug),
);

export const getPosts = cache((kind?: Post["kind"]): Post[] =>
  readCollection("posts", postSchema)
    .filter((p) => p.published && (!kind || p.kind === kind))
    .sort((a, b) => b.date.localeCompare(a.date)),
);

/**
 * Posts published under /insights: insights, plus news and lab notes when those
 * sections are switched on in content/site.json. Empty unless `sections.insights` is on,
 * so nothing is published until the section is deliberately enabled.
 */
export const getJournal = cache((): Post[] => {
  const { sections } = getSite();
  if (!sections.insights) return [];
  return getPosts().filter(
    (p) => p.kind === "insight" || (p.kind === "news" && sections.news) || (p.kind === "lab" && sections.lab),
  );
});

export function getProjectsForCapability(capability: Capability): Project[] {
  const projects = getProjects();
  return capability.relatedProjects
    .map((slug) => projects.find((p) => p.slug === slug))
    .filter((p): p is Project => Boolean(p));
}

export function getCapabilitiesForProject(project: Project): Capability[] {
  const all = getCapabilities();
  return project.capabilities
    .map((id) => all.find((c) => c.id === id))
    .filter((c): c is Capability => Boolean(c));
}
