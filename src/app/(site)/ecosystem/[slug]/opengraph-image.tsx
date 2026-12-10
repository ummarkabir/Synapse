import { getEcosystem, getEcosystemEntry } from "@/lib/content";
import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Synapse ecosystem";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getEcosystem().map((e) => ({ slug: e.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const e = getEcosystemEntry(slug);
  return renderOg({
    eyebrow: "Synapse ecosystem",
    title: e?.name ?? "Synapse",
    background: e?.identity.background,
    foreground: e?.identity.foreground,
    accent: e?.identity.accent === e?.identity.foreground ? "#B7FA74" : e?.identity.accent,
  });
}
