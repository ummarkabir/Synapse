import { z } from "zod";

/**
 * Content schemas.
 *
 * Every content file in /content is validated against these schemas at build time,
 * so a malformed edit fails loudly instead of shipping a broken page. The shapes are
 * deliberately CMS-friendly (flat, explicit fields) so a git-based or headless CMS
 * can be layered on top without changing presentation code.
 *
 * `review.pending` lists dot-paths of fields whose content is a draft or has not been
 * verified with the business. These are highlighted in content review mode and
 * reported by `npm run content:check`.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Expected a #RRGGBB colour");

export const reviewSchema = z
  .object({
    status: z.enum(["draft", "confirmed"]).default("draft"),
    pending: z.array(z.string()).default([]),
    notes: z.string().optional(),
  })
  .default({ status: "draft", pending: [] });

export const seoSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1).max(200),
});

export const linkSchema = z.object({
  label: z.string().min(1),
  url: z.url(),
});

/* -------------------------------------------------------------------------- */
/* Company                                                                    */
/* -------------------------------------------------------------------------- */

export const companySchema = z.object({
  name: z.string(),
  descriptor: z.string(),
  tagline: z.string(),
  secondaryTagline: z.string(),
  summary: z.string(),
  contact: z.object({
    email: z.email().nullable(),
    phone: z.string().nullable(),
    location: z.string().nullable(),
  }),
  social: z.array(linkSchema),
  legal: z.object({
    entityName: z.string().nullable(),
    registrationNumber: z.string().nullable(),
    registeredAddress: z.string().nullable(),
    jurisdiction: z.string().nullable(),
    privacyContact: z.email().nullable(),
    lastUpdated: z.iso.date(),
  }),
  review: reviewSchema,
});

/* -------------------------------------------------------------------------- */
/* Capabilities (services)                                                    */
/* -------------------------------------------------------------------------- */

export const capabilityGlyphs = ["web", "software", "intelligence", "strategy"] as const;

export const capabilitySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  number: z.string(),
  title: z.string(),
  summary: z.string(),
  overview: z.string(),
  glyph: z.enum(capabilityGlyphs),
  services: z.array(z.object({ title: z.string(), description: z.string() })).min(1),
  useCases: z.array(z.string()),
  relatedProjects: z.array(z.string()),
});

export const capabilitiesFileSchema = z.object({
  intro: z.string(),
  capabilities: z.array(capabilitySchema).min(1),
  review: reviewSchema,
});

/* -------------------------------------------------------------------------- */
/* Projects & case studies                                                    */
/* -------------------------------------------------------------------------- */

export const projectFilters = {
  websites: "Websites",
  "digital-platforms": "Digital Platforms",
  software: "Software",
  "branding-design": "Branding & Design",
  "technology-automation": "Technology & Automation",
} as const;

export type ProjectFilter = keyof typeof projectFilters;

const filterKeys = Object.keys(projectFilters) as [ProjectFilter, ...ProjectFilter[]];

export const artPatterns = ["flow", "rings", "grid", "radial"] as const;

export const visualThemeSchema = z.object({
  background: hex,
  foreground: hex,
  accent: hex,
  pattern: z.enum(artPatterns),
});

const mediaImageSchema = z.object({
  src: z.string().startsWith("/"),
  alt: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const projectSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  client: z.string(),
  order: z.number(),
  published: z.boolean(),
  featured: z.boolean(),
  industry: z.string().nullable(),
  category: z.string(),
  filters: z.array(z.enum(filterKeys)).min(1),
  capabilities: z.array(z.string()),
  year: z.string().nullable(),
  liveUrl: z.url().nullable(),
  summary: z.string(),
  theme: visualThemeSchema,
  media: z.object({
    /** Full-page desktop capture (tall). Shown scrolling inside a browser frame. */
    desktop: mediaImageSchema.nullable(),
    /** Mobile viewport capture. */
    mobile: mediaImageSchema.nullable(),
    /** Optional additional imagery for the case study gallery. */
    gallery: z.array(mediaImageSchema),
  }),
  caseStudy: z.object({
    overview: z.object({ company: z.string(), project: z.string() }),
    objectives: z.array(z.string()),
    challenges: z.array(z.string()),
    contribution: z.array(z.object({ title: z.string(), body: z.string() })),
    approach: z.object({
      intro: z.string(),
      steps: z.array(z.object({ title: z.string(), body: z.string() })),
    }),
    features: z.array(z.object({ title: z.string(), body: z.string() })),
    stack: z.array(z.string()),
    outcomes: z.array(z.object({ title: z.string(), body: z.string() })),
  }),
  seo: seoSchema,
  review: reviewSchema,
});

/* -------------------------------------------------------------------------- */
/* Ecosystem                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * The nature of each ecosystem entry's relationship with Synapse.
 * `unconfirmed` is the safe default: it never implies ownership or affiliation.
 */
export const relationshipTypes = {
  "internal-product": {
    label: "Internally developed product",
    description: "Conceived, built and operated by Synapse.",
  },
  "affiliated-business": {
    label: "Affiliated business",
    description: "An independent organisation connected to Synapse.",
  },
  "technology-partner": {
    label: "Technology partner",
    description: "An organisation Synapse collaborates with on technology.",
  },
  "client-project": {
    label: "Client platform",
    description: "A platform Synapse has designed or developed for a client.",
  },
  unconfirmed: {
    label: "Ecosystem member",
    description: "Part of the Synapse ecosystem. Relationship details to be confirmed.",
  },
} as const;

export type RelationshipType = keyof typeof relationshipTypes;
const relationshipKeys = Object.keys(relationshipTypes) as [RelationshipType, ...RelationshipType[]];

export const ecosystemSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  order: z.number(),
  published: z.boolean(),
  category: z.string().nullable(),
  summary: z.string(),
  overview: z.string(),
  purpose: z.string(),
  features: z.array(z.object({ title: z.string(), body: z.string() })),
  relationship: z.object({
    type: z.enum(relationshipKeys),
    statement: z.string(),
  }),
  url: z.url().nullable(),
  logo: mediaImageSchema.nullable(),
  identity: visualThemeSchema,
  relatedProject: z.string().nullable(),
  seo: seoSchema,
  review: reviewSchema,
});

/* -------------------------------------------------------------------------- */
/* Posts — future Insights / News / Lab                                       */
/* -------------------------------------------------------------------------- */

export const postSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(["insight", "news", "lab"]),
  title: z.string(),
  excerpt: z.string(),
  date: z.iso.date(),
  published: z.boolean(),
  author: z.string().nullable(),
  /** Body as an ordered list of blocks; keeps the format CMS- and renderer-agnostic. */
  body: z.array(
    z.discriminatedUnion("type", [
      z.object({ type: z.literal("paragraph"), text: z.string() }),
      z.object({ type: z.literal("heading"), text: z.string() }),
      z.object({ type: z.literal("quote"), text: z.string(), cite: z.string().optional() }),
      z.object({ type: z.literal("image"), src: z.string(), alt: z.string(), width: z.number(), height: z.number() }),
    ]),
  ),
  seo: seoSchema,
});

/* -------------------------------------------------------------------------- */
/* About page                                                                 */
/* -------------------------------------------------------------------------- */

const titled = z.object({ title: z.string(), body: z.string() });

export const aboutSchema = z.object({
  hero: z.object({ title: z.string(), intro: z.string() }),
  introduction: z.object({ statement: z.string(), paragraphs: z.array(z.string()) }),
  vision: z.string(),
  mission: z.string(),
  philosophy: z.object({
    title: z.string(),
    design: z.string(),
    engineering: z.string(),
    principles: z.array(titled),
  }),
  values: z.array(titled),
  innovation: z.object({ title: z.string(), intro: z.string(), steps: z.array(titled) }),
  engagement: z.object({ title: z.string(), intro: z.string(), models: z.array(titled) }),
  ecosystem: z.object({ title: z.string(), body: z.string() }),
  seo: seoSchema,
  review: reviewSchema,
});

export type About = z.infer<typeof aboutSchema>;

/* -------------------------------------------------------------------------- */
/* Contact page                                                               */
/* -------------------------------------------------------------------------- */

const option = z.object({ value: z.string().regex(/^[a-z0-9-]+$/), label: z.string() });

export const contactPageSchema = z.object({
  title: z.string(),
  intro: z.string(),
  steps: z.array(titled),
  enquiryTypes: z.array(option).min(1),
  projectTypes: z.array(option).min(1),
  budgets: z.array(option).min(1),
  review: reviewSchema,
});

export type ContactPage = z.infer<typeof contactPageSchema>;
export type ContactOption = z.infer<typeof option>;

/* -------------------------------------------------------------------------- */
/* Site configuration                                                         */
/* -------------------------------------------------------------------------- */

export const siteSchema = z.object({
  navigation: z.array(z.object({ label: z.string(), href: z.string().startsWith("/") })),
  cta: z.object({ label: z.string(), href: z.string().startsWith("/") }),
  /**
   * Sections that exist in the architecture but are not yet published.
   * A disabled section's routes return 404 and are excluded from navigation and the sitemap.
   */
  sections: z.object({
    insights: z.boolean(),
    news: z.boolean(),
    careers: z.boolean(),
    lab: z.boolean(),
  }),
});

export type Company = z.infer<typeof companySchema>;
export type Capability = z.infer<typeof capabilitySchema>;
export type CapabilitiesFile = z.infer<typeof capabilitiesFileSchema>;
export type Project = z.infer<typeof projectSchema>;
export type EcosystemEntry = z.infer<typeof ecosystemSchema>;
export type Post = z.infer<typeof postSchema>;
export type Site = z.infer<typeof siteSchema>;
export type VisualTheme = z.infer<typeof visualThemeSchema>;
export type MediaImage = z.infer<typeof mediaImageSchema>;
export type Review = z.infer<typeof reviewSchema>;
