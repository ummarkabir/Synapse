/**
 * Shared, client-safe definitions for the admin editors: which fields can be flagged
 * "To confirm", and small text helpers used on both sides of a save.
 */

/** Fields of a company (project) that can be marked as awaiting confirmation. */
export const projectReviewFields = {
  client: "Company name",
  title: "Project title",
  industry: "Industry",
  category: "Category",
  year: "Year",
  liveUrl: "Live website",
  summary: "Summary",
  filters: "Our Work filters",
  capabilities: "Capabilities",
  theme: "Stage colours",
  media: "Screenshots",
  "caseStudy.overview.company": "About the company",
  "caseStudy.overview.project": "About the project",
  "caseStudy.objectives": "Objectives",
  "caseStudy.challenges": "Challenges",
  "caseStudy.contribution": "Synapse’s contribution",
  "caseStudy.approach": "Approach",
  "caseStudy.features": "Key features",
  "caseStudy.stack": "Technology stack",
  "caseStudy.outcomes": "Outcomes",
} as const;

export const ecosystemReviewFields = {
  name: "Name",
  category: "Category",
  summary: "Summary",
  overview: "Overview",
  purpose: "Purpose",
  features: "Features",
  "relationship.type": "Relationship",
  "relationship.statement": "Relationship statement",
  url: "Website",
  logo: "Logo",
  identity: "Colours",
} as const;

export const companyReviewFields = {
  "contact.email": "Email",
  "contact.phone": "Phone",
  "contact.location": "Location",
  social: "Social profiles",
  "legal.entityName": "Legal entity name",
  "legal.registrationNumber": "Registration number",
  "legal.registeredAddress": "Registered address",
  "legal.jurisdiction": "Jurisdiction",
  "legal.privacyContact": "Privacy contact",
} as const;

export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Accepts "example.com" as well as full URLs; returns null for blank input. */
export function normaliseUrl(value: unknown) {
  const v = typeof value === "string" ? value.trim() : "";
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/** Converts a dot path such as caseStudy.objectives.0 into a DOM id. */
export function fieldId(path: string) {
  return `field-${path.replace(/[^a-zA-Z0-9]+/g, "-")}`;
}

export type FieldErrors = Record<string, string>;

export type SaveState = { status: "idle" } | { status: "error"; message: string; errors: FieldErrors };
