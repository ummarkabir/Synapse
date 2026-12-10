import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHero } from "@/components/sections/PageHero";
import { Arrow } from "@/components/ui/Arrow";
import { getJournal } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";

/**
 * Insights & News — part of the architecture, not yet published.
 * Enable with `sections.insights: true` in content/site.json once there are posts.
 */
export const metadata = pageMetadata({
  title: "Insights",
  description: "Perspectives on design, engineering and intelligent technology from Synapse.",
  path: "/insights",
});

export default function InsightsPage() {
  const posts = getJournal();
  if (posts.length === 0) notFound();

  return (
    <>
      <PageHero label="Insights" title="Notes on what we are learning." />
      <section data-theme="light" className="py-20 md:py-32">
        <ul className="shell border-t border-line">
          {posts.map((post) => (
            <li key={post.slug} className="border-b border-line">
              <Link href={`/insights/${post.slug}`} className="group grid gap-4 py-8 md:grid-cols-[10rem_1fr_auto] md:items-baseline">
                <time dateTime={post.date} className="label text-mute">
                  {new Date(post.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </time>
                <span>
                  <span className="heading text-h3 block">{post.title}</span>
                  <span className="mt-2 block max-w-[60ch] text-mute">{post.excerpt}</span>
                </span>
                <Arrow className="transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
