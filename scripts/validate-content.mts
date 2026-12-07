/**
 * Content check.
 *
 *   npm run content:check            validate content, list items awaiting confirmation
 *   npm run content:check -- --strict   also fail while anything is still pending (use before launch)
 *
 * Validates every file in /content against the same schemas the site uses, checks
 * cross-references (related projects, media files, enabled sections) and prints each
 * `review.pending` field so editors know exactly what still needs confirming.
 */
import fs from "node:fs";
import path from "node:path";

import {
  aboutSchema,
  capabilitiesFileSchema,
  companySchema,
  contactPageSchema,
  ecosystemSchema,
  postSchema,
  projectSchema,
  siteSchema,
} from "../src/lib/content/schema.ts";

type Schema = { safeParse: (v: unknown) => { success: boolean; data?: unknown; error?: { issues: { path: PropertyKey[]; message: string }[] } } };

const ROOT = path.resolve(import.meta.dirname, "..");
const CONTENT = path.join(ROOT, "content");
const strict = process.argv.includes("--strict");

const errors: string[] = [];
const warnings: string[] = [];
const pending: { file: string; fields: string[] }[] = [];

function read(file: string, schema: Schema): any {
  const full = path.join(CONTENT, file);
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    errors.push(`content/${file}: ${(err as Error).message}`);
    return null;
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    for (const issue of result.error!.issues) {
      errors.push(`content/${file} → ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    return null;
  }
  const data = result.data as { review?: { pending?: string[] } };
  if (data.review?.pending?.length) pending.push({ file, fields: data.review.pending });
  return data;
}

function collection(dir: string, schema: Schema): any[] {
  const full = path.join(CONTENT, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      const data = read(path.join(dir, f), schema);
      if (data && "slug" in data && `${data.slug}.json` !== f) {
        errors.push(`content/${dir}/${f}: slug "${data.slug}" should match the file name`);
      }
      return data;
    })
    .filter(Boolean);
}

function mediaExists(file: string, src: string | undefined) {
  if (!src) return;
  if (!fs.existsSync(path.join(ROOT, "public", src))) {
    errors.push(`content/${file}: media file public${src} does not exist`);
  }
}

const company = read("company.json", companySchema);
const site = read("site.json", siteSchema);
read("about.json", aboutSchema);
read("contact.json", contactPageSchema);
const capabilities = read("capabilities.json", capabilitiesFileSchema);
const projects = collection("projects", projectSchema);
const ecosystem = collection("ecosystem", ecosystemSchema);
const posts = collection("posts", postSchema);

const projectSlugs = new Set(projects.map((p) => p.slug));
const publishedProjects = new Set(projects.filter((p) => p.published).map((p) => p.slug));
const capabilityIds = new Set((capabilities?.capabilities ?? []).map((c: { id: string }) => c.id));

for (const cap of capabilities?.capabilities ?? []) {
  for (const slug of cap.relatedProjects) {
    if (!projectSlugs.has(slug)) errors.push(`content/capabilities.json → ${cap.id}: unknown related project "${slug}"`);
    else if (!publishedProjects.has(slug)) warnings.push(`content/capabilities.json → ${cap.id}: related project "${slug}" is unpublished and will be hidden`);
  }
}

for (const p of projects) {
  const file = `projects/${p.slug}.json`;
  for (const id of p.capabilities) {
    if (!capabilityIds.has(id)) errors.push(`content/${file}: unknown capability "${id}"`);
  }
  mediaExists(file, p.media.desktop?.src);
  mediaExists(file, p.media.mobile?.src);
  for (const img of p.media.gallery) mediaExists(file, img.src);
  if (p.published && !p.liveUrl) warnings.push(`content/${file}: no live URL — the "Visit live site" link is hidden`);
}

for (const e of ecosystem) {
  const file = `ecosystem/${e.slug}.json`;
  if (e.relatedProject && !projectSlugs.has(e.relatedProject)) {
    errors.push(`content/${file}: unknown related project "${e.relatedProject}"`);
  }
  mediaExists(file, e.logo?.src);
  if (e.relationship.type === "unconfirmed") {
    warnings.push(`content/${file}: relationship type is "unconfirmed" — set it once the relationship is agreed`);
  }
}

const postSlugs = new Set<string>();
for (const post of posts) {
  if (postSlugs.has(post.slug)) errors.push(`content/posts: duplicate slug "${post.slug}"`);
  postSlugs.add(post.slug);
}

if (site) {
  // News and Lab posts are published within /insights, so they need that section on too.
  for (const section of ["news", "lab"]) {
    if (site.sections[section] && !site.sections.insights) {
      warnings.push(`content/site.json: "${section}" is enabled but "insights" is not — ${section} posts are published under /insights`);
    }
  }
  const kinds = { insights: "insight", news: "news", lab: "lab" } as const;
  for (const [section, kind] of Object.entries(kinds)) {
    if (site.sections[section] && !posts.some((p) => p.published && p.kind === kind)) {
      warnings.push(`content/site.json: "${section}" is enabled but has no published ${kind} posts`);
    }
  }
  if (site.sections.insights && !site.navigation.some((n: { href: string }) => n.href === "/insights")) {
    warnings.push(`content/site.json: "insights" is enabled but not in the navigation — add { "label": "Insights", "href": "/insights" } if it should be`);
  }
  if (site.sections.careers) {
    warnings.push(`content/site.json: "careers" is enabled but no careers page is implemented yet`);
  }
}

if (company && !company.contact.email) {
  warnings.push(`content/company.json: no contact email — the contact page shows a placeholder and form errors cannot offer an email fallback`);
}

/* ------------------------------------------------------------------------ */

const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;

if (pending.length) {
  const total = pending.reduce((n, p) => n + p.fields.length, 0);
  console.log(bold(`\nAwaiting confirmation (${total} field${total === 1 ? "" : "s"})`));
  for (const { file, fields } of pending) {
    console.log(`  content/${file}`);
    for (const field of fields) console.log(`    · ${field}`);
  }
}

if (warnings.length) {
  console.log(bold(`\nWarnings (${warnings.length})`));
  for (const w of warnings) console.log(yellow(`  ! ${w}`));
}

if (errors.length) {
  console.log(bold(`\nErrors (${errors.length})`));
  for (const e of errors) console.log(red(`  ✗ ${e}`));
  console.log();
  process.exit(1);
}

if (strict && pending.length) {
  console.log(red(`\nStrict mode: content still has fields awaiting confirmation.\n`));
  process.exit(1);
}

console.log(green(`\n✓ Content is valid.`) + (pending.length ? " Draft fields remain — see above.\n" : "\n"));
