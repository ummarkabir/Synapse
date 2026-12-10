import "server-only";

import { ecosystemSchema, projectSchema, type EcosystemEntry } from "@/lib/content/schema";

import { ecosystemReviewFields, normaliseUrl, slugify, type FieldErrors } from "./fields";
import { cleanImage } from "./media";
import { contentReader, transact, type ContentReader, type PendingUpload, type Saved } from "./store";
import { AdminInputError, at, blankToNull, cleanPairs, cleanStrings, truncate, zodFieldErrors } from "./validation";

/** Ecosystem profiles: products, ventures and partners shown under /ecosystem. */

const file = (slug: string) => `ecosystem/${slug}.json`;
const isSlug = (slug: string) => /^[a-z0-9-]+$/.test(slug);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function listAllEcosystem(content?: ContentReader): Promise<EcosystemEntry[]> {
  const r = content ?? (await contentReader());
  return (await r.readCollection("ecosystem", ecosystemSchema)).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export async function getEcosystemForEdit(slug: string, content?: ContentReader): Promise<EcosystemEntry | undefined> {
  const r = content ?? (await contentReader());
  if (!isSlug(slug) || !r.exists(file(slug))) return undefined;
  return r.read(file(slug), ecosystemSchema);
}

/** A new profile never implies a relationship: it starts as "unconfirmed" and hidden. */
export function newEcosystemTemplate(): EcosystemEntry {
  return {
    slug: "",
    name: "",
    order: 0,
    published: false,
    category: null,
    summary: "",
    overview: "",
    purpose: "",
    features: [],
    relationship: { type: "unconfirmed", statement: "" },
    url: null,
    logo: null,
    identity: { background: "#101110", foreground: "#F0F0E9", accent: "#B7FA74", pattern: "rings" },
    relatedProject: null,
    seo: { title: "", description: "" },
    review: { status: "draft", pending: ["relationship.type"], notes: "" },
  };
}

export function saveEcosystem(raw: unknown, originalSlug: string | null, uploads: PendingUpload[] = []): Promise<Saved<EcosystemEntry>> {
  return transact(async (tx) => {
    const input: unknown = raw;
    const errors: FieldErrors = {};
    const all = await listAllEcosystem(tx);
    const existing = originalSlug ? all.find((e) => e.slug === originalSlug) : undefined;
    if (originalSlug && !existing) throw new AdminInputError({ form: "This profile no longer exists. It may have been deleted." });

    const name = str(at(input, "name"));
    if (!name) errors.name = "Enter the name.";
    const slug = slugify(str(at(input, "slug")) || name);
    if (!slug && (str(at(input, "slug")) || name)) errors.slug = "Use letters or numbers in the page address.";
    else if (all.some((e) => e.slug === slug && e.slug !== originalSlug)) errors.slug = "Another profile already uses this address.";

    const summary = str(at(input, "summary"));
    if (!summary) errors.summary = "Write a one-sentence summary.";

    const projectSlugs = new Set((await tx.readCollection("projects", projectSchema)).map((p) => p.slug));
    const relatedProject = blankToNull(at(input, "relatedProject"));
    if (relatedProject && !projectSlugs.has(relatedProject)) errors.relatedProject = "Choose a company from the list.";

    const known = new Set(Object.keys(ecosystemReviewFields));
    const pending = Array.from(new Set(cleanStrings(at(input, "review.pending")))).filter((p) => known.has(p) || /^[a-zA-Z0-9.]+$/.test(p));
    const notes = str(at(input, "review.notes"));
    const relationshipType = str(at(input, "relationship.type")) || "unconfirmed";
    const statement = str(at(input, "relationship.statement"));
    if (!statement) errors["relationship.statement"] = "Describe the relationship in one short sentence.";

    const entry = {
      slug,
      name,
      order: existing?.order ?? Math.max(0, ...all.map((e) => e.order)) + 1,
      published: at(input, "published") === true,
      category: blankToNull(at(input, "category")),
      summary,
      overview: str(at(input, "overview")),
      purpose: str(at(input, "purpose")),
      features: cleanPairs(at(input, "features"), "features", errors),
      relationship: { type: relationshipType, statement },
      url: normaliseUrl(at(input, "url")),
      logo: cleanImage(at(input, "logo"), "logo", errors, tx),
      identity: {
        background: str(at(input, "identity.background")).toUpperCase(),
        foreground: str(at(input, "identity.foreground")).toUpperCase(),
        accent: str(at(input, "identity.accent")).toUpperCase(),
        pattern: str(at(input, "identity.pattern")),
      },
      relatedProject,
      seo: {
        title: str(at(input, "seo.title")) || `${name} — Synapse Ecosystem`,
        description: str(at(input, "seo.description")) || truncate(summary, 160),
      },
      review: { status: pending.length ? "draft" : "confirmed", pending, ...(notes ? { notes } : {}) },
    };

    const parsed = ecosystemSchema.safeParse(entry);
    // Blank search fields are filled from the title and summary, so they only need fixing once those exist.
    const schemaErrors = parsed.success ? {} : zodFieldErrors(parsed.error.issues);
    for (const key of ["seo.title", "seo.description", "slug"]) if (!str(at(input, key))) delete schemaErrors[key];
    const allErrors = { ...schemaErrors, ...errors };
    if (!parsed.success && !Object.keys(allErrors).length) Object.assign(allErrors, zodFieldErrors(parsed.error.issues));
    if (Object.keys(allErrors).length || !parsed.success) throw new AdminInputError(allErrors);

    const saved = tx.write(file(slug), ecosystemSchema, parsed.data);
    if (originalSlug && originalSlug !== slug) tx.remove(file(originalSlug));
    return saved;
  }, { message: (e) => `${originalSlug ? "Update" : "Add"} ecosystem profile: ${e.name}`, uploads });
}

export function deleteEcosystem(slug: string): Promise<Saved<string | null>> {
  return transact(
    async (tx) => {
      const entry = await getEcosystemForEdit(slug, tx);
      if (!entry) return null;
      tx.remove(file(slug));
      return entry.name;
    },
    { message: (name) => `Delete ecosystem profile: ${name}` },
  );
}

export function moveEcosystem(slug: string, direction: "up" | "down"): Promise<Saved<string | null>> {
  return transact(
    async (tx) => {
      const list = await listAllEcosystem(tx);
      const i = list.findIndex((e) => e.slug === slug);
      const j = direction === "up" ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= list.length) return null;
      [list[i], list[j]] = [list[j]!, list[i]!];
      list.forEach((e, index) => {
        if (e.order !== index + 1) tx.write(file(e.slug), ecosystemSchema, { ...e, order: index + 1 });
      });
      return list[j]!.name;
    },
    { message: (name) => `Reorder ecosystem profiles: move ${name} ${direction}` },
  );
}

export function setEcosystemPublished(slug: string, value: boolean): Promise<Saved<string | null>> {
  return transact(
    async (tx) => {
      const entry = await getEcosystemForEdit(slug, tx);
      if (!entry) return null;
      if (entry.published !== value) tx.write(file(slug), ecosystemSchema, { ...entry, published: value });
      return entry.name;
    },
    { message: (name) => `${value ? "Show" : "Hide"} ecosystem profile ${name} on the website` },
  );
}

/** Linked ecosystem profiles for a company, shown as a shortcut in its editor. */
export async function ecosystemForProject(projectSlug: string) {
  return (await listAllEcosystem()).filter((e) => e.relatedProject === projectSlug);
}
