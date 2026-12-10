import "server-only";

import { capabilitiesFileSchema, projectSchema } from "@/lib/content/schema";

import { contentReader } from "./store";

/** Capabilities (services) as checkbox options for the company editor. */
export async function capabilityOptions() {
  const r = await contentReader();
  return (await r.read("capabilities.json", capabilitiesFileSchema)).capabilities.map((c) => ({
    value: c.id,
    label: c.title,
    description: c.summary,
  }));
}

/** Companies as options for linking an ecosystem profile to its case study. */
export async function projectOptions() {
  const r = await contentReader();
  return (await r.readCollection("projects", projectSchema))
    .sort((a, b) => a.order - b.order)
    .map((p) => ({ value: p.slug, label: p.client || p.title }));
}
