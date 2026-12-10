import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";

import { PageHero } from "@/components/sections/PageHero";
import { getJournal } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return getJournal().map((p) => ({ slug: p.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getJournal().find((p) => p.slug === slug);
  if (!post) return {};
  return pageMetadata({ title: post.seo.title, description: post.seo.description, path: `/insights/${slug}`, type: "article" });
}

export default async function InsightPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = getJournal().find((p) => p.slug === slug);
  if (!post) notFound();

  return (
    <>
      <PageHero label={post.kind === "news" ? "News" : post.kind === "lab" ? "Lab" : "Insight"} title={post.title} intro={<p>{post.excerpt}</p>} />
      <article data-theme="light" className="py-20 md:py-28">
        <div className="shell grid-editorial">
          <div className="col-span-12 flex flex-col gap-6 text-[1.0625rem] leading-relaxed md:col-span-8 md:col-start-3 lg:col-span-6 lg:col-start-4">
            {post.body.map((block, i) => {
              switch (block.type) {
                case "heading":
                  return (
                    <h2 key={i} className="heading text-h3 mt-6">
                      {block.text}
                    </h2>
                  );
                case "quote":
                  return (
                    <blockquote key={i} className="heading text-h4 border-l-2 border-fg pl-6">
                      {block.text}
                      {block.cite ? <cite className="label mt-3 block not-italic text-mute">{block.cite}</cite> : null}
                    </blockquote>
                  );
                case "image":
                  return <Image key={i} src={block.src} alt={block.alt} width={block.width} height={block.height} className="h-auto w-full rounded-[var(--radius-panel)]" />;
                default:
                  return <p key={i}>{block.text}</p>;
              }
            })}
          </div>
        </div>
      </article>
    </>
  );
}
