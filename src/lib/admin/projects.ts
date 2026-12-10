import "server-only";

import { capabilitiesFileSchema, ecosystemSchema, projectSchema, type Project } from "@/lib/content/schema";

import { normaliseUrl, projectReviewFields, slugify, type FieldErrors } from "./fields";
import { cleanImage } from "./media";
import { contentExists, deleteContent, readCollection, readContent, withContentLock, writeContent } from "./store";
import { AdminInputError, asArray, at, blankToNull, cleanPairs, cleanStrings, truncate, zodFieldErrors } from "./validation";

/**
 * Companies Synapse works with: each one is an entry in Our Work (content/projects),
 * with its stage on the home page and its case study page.
 */

const file = (slug: string) => `projects/${slug}.json`;
const isSlug = (slug: string) => /^[a-z0-9-]+$/.test(slug);

export function listAllProjects(): Project[] {
  return readCollection("projects", projectSchema).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function getProjectForEdit(slug: string): Project | undefined {
  if (!isSlug(slug) || !contentExists(file(slug))) return undefined;
  return readContent(file(slug), projectSchema);
}

/** Starting point for a new company: hidden until it is ready to publish. */
export function newProjectTemplate(): Project {
  return {
    slug: "",
    title: "",
    client: "",
    order: 0,
    published: false,
    featured: false,
    industry: null,
    category: "",
    filters: [],
    capabilities: [],
    year: null,
    liveUrl: null,
    summary: "",
    theme: { background: "#101110", foreground: "#F0F0E9", accent: "#B7FA74", pattern: "flow" },
    media: { desktop: null, mobile: null, gallery: [] },
    caseStudy: {
      overview: { company: "", project: "" },
      objectives: [],
      challenges: [],
      contribution: [],
      approach: { intro: "", steps: [] },
      features: [],
      stack: [],
      outcomes: [],
    },
    seo: { title: "", description: "" },
    review: { status: "draft", pending: [], notes: "" },
  };
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const hexColour = (v: unknown) => str(v).toUpperCase();

function cleanPending(list: unknown): string[] {
  const known = new Set(Object.keys(projectReviewFields));
  return Array.from(new Set(cleanStrings(list))).filter((p) => known.has(p) || /^[a-zA-Z0-9.]+$/.test(p));
}

/** Validates and saves a company. Returns the saved entry. */
export function saveProject(raw: unknown, originalSlug: string | null): Promise<Project> {
  return withContentLock(() => {
    const input: unknown = raw;
    const errors: FieldErrors = {};
    const all = listAllProjects();
    const existing = originalSlug ? all.find((p) => p.slug === originalSlug) : undefined;
    if (originalSlug && !existing) throw new AdminInputError({ form: "This company no longer exists. It may have been deleted." });

    const client = str(at(input, "client"));
    const title = str(at(input, "title")) || client;
    if (!client) errors.client = "Enter the company’s name.";

    const slug = slugify(str(at(input, "slug")) || title);
    if (!slug && (str(at(input, "slug")) || title)) errors.slug = "Use letters or numbers in the page address.";
    else if (all.some((p) => p.slug === slug && p.slug !== originalSlug)) errors.slug = "Another company already uses this address.";

    const category = str(at(input, "category"));
    if (!category) errors.category = "Describe the work, for example “Web Development”.";
    const summary = str(at(input, "summary"));
    if (!summary) errors.summary = "Write a one-sentence summary.";

    const capabilityIds = new Set(readContent("capabilities.json", capabilitiesFileSchema).capabilities.map((c) => c.id));
    const cs = at(input, "caseStudy");
    const media = at(input, "media");
    const pending = cleanPending(at(input, "review.pending"));
    const notes = str(at(input, "review.notes"));

    const project = {
      slug,
      title,
      client,
      order: existing?.order ?? Math.max(0, ...all.map((p) => p.order)) + 1,
      published: at(input, "published") === true,
      featured: at(input, "featured") === true,
      industry: blankToNull(at(input, "industry")),
      category,
      filters: Array.from(new Set(cleanStrings(at(input, "filters")))),
      capabilities: Array.from(new Set(cleanStrings(at(input, "capabilities")))).filter((id) => capabilityIds.has(id)),
      year: blankToNull(at(input, "year")),
      liveUrl: normaliseUrl(at(input, "liveUrl")),
      summary,
      theme: {
        background: hexColour(at(input, "theme.background")),
        foreground: hexColour(at(input, "theme.foreground")),
        accent: hexColour(at(input, "theme.accent")),
        pattern: str(at(input, "theme.pattern")),
      },
      media: {
        desktop: cleanImage(at(media, "desktop"), "media.desktop", errors),
        mobile: cleanImage(at(media, "mobile"), "media.mobile", errors),
        gallery: asArray(at(media, "gallery"))
          .map((img, i) => cleanImage(img, `media.gallery.${i}`, errors))
          .filter((img): img is NonNullable<typeof img> => img !== null),
      },
      caseStudy: {
        overview: { company: str(at(cs, "overview.company")), project: str(at(cs, "overview.project")) },
        objectives: cleanStrings(at(cs, "objectives")),
        challenges: cleanStrings(at(cs, "challenges")),
        contribution: cleanPairs(at(cs, "contribution"), "caseStudy.contribution", errors),
        approach: { intro: str(at(cs, "approach.intro")), steps: cleanPairs(at(cs, "approach.steps"), "caseStudy.approach.steps", errors) },
        features: cleanPairs(at(cs, "features"), "caseStudy.features", errors),
        stack: cleanStrings(at(cs, "stack")),
        outcomes: cleanPairs(at(cs, "outcomes"), "caseStudy.outcomes", errors),
      },
      seo: {
        title: str(at(input, "seo.title")) || `${title} — Case Study`,
        description: str(at(input, "seo.description")) || truncate(summary, 160),
      },
      review: { status: pending.length ? "draft" : "confirmed", pending, ...(notes ? { notes } : {}) },
    };

    const parsed = projectSchema.safeParse(project);
    // Blank search fields are filled from the title and summary, so they only need fixing once those exist.
    const schemaErrors = parsed.success ? {} : zodFieldErrors(parsed.error.issues);
    for (const key of ["seo.title", "seo.description", "slug"]) if (!str(at(input, key))) delete schemaErrors[key];
    const allErrors = { ...schemaErrors, ...errors };
    if (!parsed.success && !Object.keys(allErrors).length) Object.assign(allErrors, zodFieldErrors(parsed.error.issues));
    if (Object.keys(allErrors).length || !parsed.success) throw new AdminInputError(allErrors);

    const saved = writeContent(file(slug), projectSchema, parsed.data);
    if (originalSlug && originalSlug !== slug) {
      deleteContent(file(originalSlug));
      relinkEcosystem(originalSlug, slug);
    }
    syncCapabilities(slug, originalSlug, saved.capabilities);
    return saved;
  });
}

/** Keeps each capability's list of related companies in step with the company's own choices. */
function syncCapabilities(slug: string, previousSlug: string | null, selected: string[] | null) {
  const data = readContent("capabilities.json", capabilitiesFileSchema);
  let changed = false;
  for (const capability of data.capabilities) {
    const before = capability.relatedProjects.join("|");
    let related = capability.relatedProjects.map((s) => (s === previousSlug ? slug : s));
    const wanted = selected?.includes(capability.id) ?? false;
    if (wanted && !related.includes(slug)) related.push(slug);
    if (!wanted) related = related.filter((s) => s !== slug);
    related = Array.from(new Set(related));
    if (related.join("|") !== before) {
      capability.relatedProjects = related;
      changed = true;
    }
  }
  if (changed) writeContent("capabilities.json", capabilitiesFileSchema, data);
}

function relinkEcosystem(previousSlug: string, slug: string | null) {
  for (const entry of readCollection("ecosystem", ecosystemSchema)) {
    if (entry.relatedProject === previousSlug) {
      writeContent(`ecosystem/${entry.slug}.json`, ecosystemSchema, { ...entry, relatedProject: slug });
    }
  }
}

export function deleteProject(slug: string): Promise<void> {
  return withContentLock(() => {
    if (!isSlug(slug) || !contentExists(file(slug))) return;
    deleteContent(file(slug));
    syncCapabilities(slug, null, null);
    relinkEcosystem(slug, null);
  });
}

/** Moves a company one place up or down the running order used across the site. */
export function moveProject(slug: string, direction: "up" | "down"): Promise<void> {
  return withContentLock(() => {
    const list = listAllProjects();
    const i = list.findIndex((p) => p.slug === slug);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    list.forEach((p, index) => {
      if (p.order !== index + 1) writeContent(file(p.slug), projectSchema, { ...p, order: index + 1 });
    });
  });
}

export function setProjectFlag(slug: string, flag: "published" | "featured", value: boolean): Promise<void> {
  return withContentLock(() => {
    const project = getProjectForEdit(slug);
    if (!project || project[flag] === value) return;
    writeContent(file(slug), projectSchema, { ...project, [flag]: value });
  });
}
