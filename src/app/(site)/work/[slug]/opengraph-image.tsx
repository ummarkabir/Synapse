import { getProject, getProjects } from "@/lib/content";
import { OG_SIZE, renderOg } from "@/lib/og";

export const alt = "Synapse case study";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getProjects().map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getProject(slug);
  return renderOg({
    eyebrow: `Case study — ${p?.category ?? "Synapse"}`,
    title: p?.title ?? "Synapse",
    background: p?.theme.background,
    foreground: p?.theme.foreground,
    accent: p?.theme.accent,
  });
}
