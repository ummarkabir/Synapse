import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Pending } from "@/components/content/Pending";
import { Reveal, SplitReveal } from "@/components/motion/Reveal";
import { RiseTitle } from "@/components/sections/RiseTitle";
import { Arrow } from "@/components/ui/Arrow";
import { ButtonLink } from "@/components/ui/Button";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SignatureArt } from "@/components/visuals/SignatureArt";
import { InView } from "@/components/motion/InView";
import { getEcosystem, getEcosystemEntry, getProject } from "@/lib/content";
import { relationshipTypes } from "@/lib/content/schema";
import { isLightColour } from "@/lib/color";
import { reviewMode } from "@/lib/env";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return getEcosystem().map((e) => ({ slug: e.slug }));
}

// Profiles added in the admin area after a build are rendered on first request.
export const dynamicParams = true;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const entry = getEcosystemEntry(slug);
  if (!entry) return {};
  return pageMetadata({ title: entry.seo.title, description: entry.seo.description, path: `/ecosystem/${slug}` });
}

export default async function EcosystemProfilePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const entry = getEcosystemEntry(slug);
  if (!entry) notFound();

  const id = entry.identity;
  const light = isLightColour(id.background);
  const r = entry.review;
  const relationship = relationshipTypes[entry.relationship.type];
  const related = entry.relatedProject ? getProject(entry.relatedProject) : undefined;
  const others = getEcosystem().filter((e) => e.slug !== slug);
  const domain = entry.url ? new URL(entry.url).hostname.replace(/^www\./, "") : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Solutions", path: "/solutions" },
              { name: entry.name, path: `/ecosystem/${slug}` },
            ]),
          ),
        }}
      />

      {/* Identity hero */}
      <InView
        as="section"
        data-theme={light ? "light" : "dark"}
        className="relative isolate overflow-hidden"
        style={{ backgroundColor: id.background, color: id.foreground }}
        aria-labelledby="eco-title"
      >
        <SignatureArt pattern={id.pattern} seed={`eco-${slug}`} foreground={id.foreground} accent={id.accent} density={light ? 0.13 : 0.18} />
        <div className="shell relative z-10 flex min-h-[86svh] flex-col justify-between pb-12 pt-32 md:pb-16 md:pt-44">
          <div className="hero-fade flex flex-wrap items-center justify-between gap-4 [--d:0.05s]">
            <Link href="/solutions#ecosystem" className="label -my-2 inline-flex items-center gap-2 py-2 opacity-70 transition-opacity hover:opacity-100">
              <Arrow direction="left" /> Synapse ecosystem
            </Link>
            <p className="label inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: id.accent }} />
              {relationship.label}
            </p>
          </div>
          <div className="mt-24">
            <RiseTitle id="eco-title" text={entry.name} className="text-[clamp(4rem,17vw,17rem)] leading-[0.82] tracking-[-0.06em]" />
            <p className="hero-fade text-lead mt-8 max-w-[34ch] opacity-80 [--d:0.5s]">{entry.summary}</p>
          </div>
        </div>
      </InView>

      {/* Profile */}
      <section data-theme="light" className="py-24 md:py-36" aria-labelledby="profile-title">
        <div className="shell grid-editorial gap-y-14">
          <div className="col-span-12 lg:col-span-4">
            <SectionLabel index="01">Profile</SectionLabel>
            <h2 id="profile-title" className="sr-only">
              Profile
            </h2>
            <dl className="mt-10 flex flex-col border-t border-line">
              <div className="border-b border-line py-5">
                <dt className="label text-mute">Name</dt>
                <dd className="mt-2">{entry.name}</dd>
              </div>
              <div className="border-b border-line py-5">
                <dt className="label text-mute">Industry or category</dt>
                <dd className="mt-2">
                  {entry.category ?? (
                    <Pending review={r} field="category" inline>
                      <span className="text-mute">Not yet published</span>
                    </Pending>
                  )}
                </dd>
              </div>
              <div className="border-b border-line py-5">
                <dt className="label text-mute">Relationship with Synapse</dt>
                <dd className="mt-2">
                  <Pending review={r} field="relationship" inline>
                    {relationship.label}
                  </Pending>
                </dd>
              </div>
              {entry.url && domain ? (
                <div className="border-b border-line py-5">
                  <dt className="label text-mute">Website</dt>
                  <dd className="mt-2">
                    <a href={entry.url} target="_blank" rel="noopener noreferrer" className="link-inline inline-flex items-center gap-2">
                      {domain} <Arrow direction="up-right" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
          <div className="col-span-12 flex flex-col gap-16 lg:col-span-7 lg:col-start-6">
            <Reveal>
              <h3 className="label text-mute">Overview</h3>
              <Pending review={r} field="overview">
                <p className="text-lead mt-5 max-w-[42ch]">{entry.overview}</p>
              </Pending>
            </Reveal>
            <Reveal>
              <h3 className="label text-mute">Purpose</h3>
              <Pending review={r} field="purpose">
                <p className="text-lead mt-5 max-w-[42ch]">{entry.purpose}</p>
              </Pending>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Core features */}
      {entry.features.length || reviewMode ? (
        <section data-theme="dark" className="py-24 md:py-36" aria-labelledby="features-title">
          <div className="shell">
            <SectionLabel index="02">Core features</SectionLabel>
            <SplitReveal id="features-title" className="display text-h2 mt-8 max-w-[14ch]">
              What it does.
            </SplitReveal>
            {entry.features.length ? (
              <ul className="mt-14 grid border-t border-line md:mt-20 md:grid-cols-3">
                {entry.features.map((f, i) => (
                  <Reveal as="li" key={`${i}-${f.title}`} delay={i * 0.06} className="border-b border-line py-8 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
                    <span className="label tabular-nums text-mute">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="heading text-h4 mt-8">{f.title}</h3>
                    <p className="mt-3 max-w-[32ch] text-mute">{f.body}</p>
                  </Reveal>
                ))}
              </ul>
            ) : (
              <p className="review-flag label mt-10 inline-block px-3 py-2 text-mute" data-pending="features">
                Core features — add verified content to publish this section
              </p>
            )}
          </div>
        </section>
      ) : null}

      {/* Relationship */}
      <section data-theme="light" className="py-24 md:py-36" aria-labelledby="relationship-title">
        <div className="shell grid-editorial gap-y-10">
          <div className="col-span-12 lg:col-span-4">
            <SectionLabel index={entry.features.length || reviewMode ? "03" : "02"}>Relationship with Synapse</SectionLabel>
          </div>
          <div className="col-span-12 lg:col-span-8">
            <Pending review={r} field="relationship">
              <SplitReveal id="relationship-title" as="h2" className="heading text-h2 max-w-[20ch]">
                {entry.relationship.statement}
              </SplitReveal>
            </Pending>
            <Reveal>
              <p className="mt-8 max-w-[52ch] text-mute">
                <strong className="font-medium text-fg">{relationship.label}.</strong> {relationship.description}
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
                {related ? (
                  <ButtonLink href={`/work/${related.slug}`} variant="outline">
                    Read the {related.title} case study
                  </ButtonLink>
                ) : null}
                {entry.url ? (
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-3 font-medium"
                  >
                    <span className="link-underline">Visit {entry.name}</span>
                    <Arrow direction="up-right" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : null}
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Other ecosystem entries */}
      {others.length ? (
        <section data-theme="dark" className="py-20 md:py-28" aria-label="More from the ecosystem">
          <div className="shell">
            <p className="label text-mute">More from the ecosystem</p>
            <ul className="mt-6 border-t border-line">
              {others.map((o) => (
                <li key={o.slug} className="border-b border-line">
                  <Link href={`/ecosystem/${o.slug}`} className="group flex items-center justify-between gap-6 py-8">
                    <span className="display text-h1 transition-transform duration-700 ease-[var(--ease-expo)] group-hover:translate-x-3">
                      {o.name}
                    </span>
                    <span className="label flex items-center gap-3 text-mute">
                      {relationshipTypes[o.relationship.type].label} <Arrow />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </>
  );
}
