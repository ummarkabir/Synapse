import Link from "next/link";

import { Pending } from "@/components/content/Pending";
import { EcosystemPanel } from "@/components/ecosystem/EcosystemPanel";
import { RelationshipLegend } from "@/components/ecosystem/RelationshipLegend";
import { Reveal, SplitReveal } from "@/components/motion/Reveal";
import { PageHero } from "@/components/sections/PageHero";
import { Arrow } from "@/components/ui/Arrow";
import { ButtonLink, ExternalLink } from "@/components/ui/Button";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { CapabilityGlyph } from "@/components/visuals/CapabilityGlyph";
import { InView } from "@/components/motion/InView";
import { getCapabilitiesFile, getEcosystem, getProjectsForCapability } from "@/lib/content";
import { relationshipTypes } from "@/lib/content/schema";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Solutions",
  description:
    "Web and digital experiences, software engineering, intelligence and automation, and product design and strategy — plus the Synapse ecosystem of platforms.",
  path: "/solutions",
});

export default function SolutionsPage() {
  const data = getCapabilitiesFile();
  const ecosystem = getEcosystem();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Solutions", path: "/solutions" }])) }}
      />

      <PageHero
        label="Solutions"
        title="What we do. What we build."
        intro={
          <p>
            Four connected capabilities for the businesses we work with, and an evolving ecosystem of platforms and technology
            initiatives.
          </p>
        }
      >
        <nav aria-label="On this page" className="mt-16 grid border-t border-line md:mt-24 md:grid-cols-2">
          {[
            { href: "#capabilities", n: "01", label: "Our capabilities", meta: `${data.capabilities.length} disciplines` },
            { href: "#ecosystem", n: "02", label: "Our ecosystem", meta: `${ecosystem.length} platforms` },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="group flex items-center justify-between gap-6 border-b border-line py-6 md:border-b-0 md:py-8 md:odd:border-r md:odd:pr-8 md:even:pl-8"
            >
              <span className="flex items-baseline gap-5">
                <span className="label tabular-nums text-mute">{item.n}</span>
                <span className="heading text-h3 transition-transform duration-700 ease-[var(--ease-expo)] group-hover:translate-x-2">
                  {item.label}
                </span>
              </span>
              <span className="label flex items-center gap-3 text-mute">
                {item.meta}
                <Arrow direction="down" />
              </span>
            </a>
          ))}
        </nav>
      </PageHero>

      {/* ------------------------------------------------------------ */}
      {/* Our capabilities                                              */}
      {/* ------------------------------------------------------------ */}
      <section id="capabilities" data-theme="light" className="scroll-mt-20 py-24 md:py-40" aria-labelledby="capabilities-title">
        <div className="shell">
          <SectionLabel index="01">Our capabilities</SectionLabel>
          <div className="grid-editorial mt-8 items-end gap-y-8">
            <SplitReveal id="capabilities-title" className="display text-h1 col-span-12 max-w-[12ch] lg:col-span-8">
              Four disciplines. One practice.
            </SplitReveal>
            <Reveal className="col-span-12 lg:col-span-4">
              <p className="text-lead max-w-[30ch] text-mute">{data.intro}</p>
            </Reveal>
          </div>

          {/* Capability index */}
          <ul className="mt-14 flex flex-wrap gap-x-8 gap-y-1 md:mt-20">
            {data.capabilities.map((c) => (
              <li key={c.id}>
                <a href={`#${c.id}`} className="label inline-flex items-center gap-2 py-1.5 text-mute transition-colors hover:text-fg">
                  <span className="tabular-nums text-fg">{c.number}</span>
                  {c.title}
                </a>
              </li>
            ))}
          </ul>

          <Pending review={data.review} field="capabilities" className="mt-10 block">
            <div className="flex flex-col">
              {data.capabilities.map((c) => {
                const related = getProjectsForCapability(c);
                return (
                  <article key={c.id} id={c.id} className="grid-editorial scroll-mt-24 gap-y-10 border-t border-line py-16 md:py-24" aria-labelledby={`${c.id}-title`}>
                    {/* Sticky identity column */}
                    <div className="col-span-12 lg:col-span-4">
                      <div className="lg:sticky lg:top-28">
                        <p className="label tabular-nums text-mute">{c.number}</p>
                        <SplitReveal id={`${c.id}-title`} className="heading text-h2 mt-5 max-w-[11ch]">
                          {c.title}
                        </SplitReveal>
                        <InView className="mt-10 hidden aspect-square max-w-[17rem] text-fg lg:block" aria-hidden="true">
                          <CapabilityGlyph kind={c.glyph} />
                        </InView>
                      </div>
                    </div>

                    <div className="col-span-12 lg:col-span-7 lg:col-start-6">
                      <Reveal>
                        <p className="text-lead max-w-[40ch]">{c.overview}</p>
                      </Reveal>

                      <h3 className="label mt-14 text-mute">Services</h3>
                      <dl className="mt-5 border-t border-line">
                        {c.services.map((s) => (
                          <Reveal key={s.title} className="grid gap-2 border-b border-line py-6 md:grid-cols-[minmax(0,14rem)_1fr] md:gap-8">
                            <dt className="font-medium tracking-[-0.015em]">{s.title}</dt>
                            <dd className="text-mute">{s.description}</dd>
                          </Reveal>
                        ))}
                      </dl>

                      <div className="mt-14 grid gap-12 md:grid-cols-2">
                        <div>
                          <h3 className="label text-mute">Use cases</h3>
                          <ul className="mt-5 flex flex-col gap-3">
                            {c.useCases.map((u) => (
                              <li key={u} className="flex gap-3 text-[0.9375rem]">
                                <span aria-hidden="true" className="node-dot mt-2" />
                                {u}
                              </li>
                            ))}
                          </ul>
                        </div>
                        {related.length ? (
                          <div>
                            <h3 className="label text-mute">Related work</h3>
                            <ul className="mt-5 border-t border-line">
                              {related.map((p) => (
                                <li key={p.slug} className="border-b border-line">
                                  <Link href={`/work/${p.slug}`} className="group flex items-center justify-between py-4">
                                    <span className="font-medium tracking-[-0.015em]">{p.title}</span>
                                    <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-14">
                        <ButtonLink href={`/contact?service=${c.id}`} variant="outline">
                          Discuss {c.title.toLowerCase().replace(/&/g, "and")}
                        </ButtonLink>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </Pending>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Our ecosystem — visually distinct                             */}
      {/* ------------------------------------------------------------ */}
      <section id="ecosystem" data-theme="dark" className="relative scroll-mt-20 overflow-hidden py-24 md:py-40" aria-labelledby="ecosystem-title">
        <div className="shell">
          <SectionLabel index="02">Our ecosystem</SectionLabel>
          <div className="grid-editorial mt-8 items-end gap-y-8">
            <SplitReveal id="ecosystem-title" className="display text-h1 col-span-12 max-w-[11ch] lg:col-span-8">
              Platforms with purpose.
            </SplitReveal>
            <Reveal className="col-span-12 lg:col-span-4">
              <p className="text-lead max-w-[30ch] text-mute">
                Products, platforms and initiatives connected to Synapse, each with its own identity and role.
              </p>
            </Reveal>
          </div>

          <div className="mt-16 flex flex-col gap-20 md:mt-24 md:gap-28">
            {ecosystem.map((e, i) => (
              <article key={e.slug} className="grid-editorial gap-y-8">
                <div className={i % 2 === 1 ? "col-span-12 lg:order-2 lg:col-span-7 lg:col-start-6" : "col-span-12 lg:col-span-7"}>
                  <EcosystemPanel entry={e} headingLevel="h3" className="h-full" />
                </div>
                <Reveal
                  className={
                    i % 2 === 1
                      ? "col-span-12 flex flex-col gap-6 self-end lg:order-1 lg:col-span-4"
                      : "col-span-12 flex flex-col gap-6 self-end lg:col-span-4 lg:col-start-9"
                  }
                >
                  <dl className="flex flex-col gap-6">
                    <div className="border-t border-line pt-4">
                      <dt className="label text-mute">Relationship</dt>
                      <dd className="mt-2">
                        <Pending review={e.review} field="relationship" inline>
                          {relationshipTypes[e.relationship.type].label}
                        </Pending>
                        <span className="mt-1 block text-[0.9375rem] text-mute">{e.relationship.statement}</span>
                      </dd>
                    </div>
                    {e.category ? (
                      <div className="border-t border-line pt-4">
                        <dt className="label text-mute">Category</dt>
                        <dd className="mt-2">{e.category}</dd>
                      </div>
                    ) : null}
                    <div className="border-t border-line pt-4">
                      <dt className="label text-mute">Overview</dt>
                      <dd className="mt-2 text-[0.9375rem] text-mute">
                        <Pending review={e.review} field="overview">
                          {e.overview}
                        </Pending>
                      </dd>
                    </div>
                    {e.url ? (
                      <div className="border-t border-line pt-4">
                        <dt className="label text-mute">Website</dt>
                        <dd className="mt-2">
                          <ExternalLink href={e.url} className="link-underline">
                            {new URL(e.url).hostname.replace(/^www\./, "")}
                          </ExternalLink>
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                  <div className="pt-2">
                    <Link href={`/ecosystem/${e.slug}`} className="group inline-flex items-center gap-3 font-medium">
                      <span className="link-underline">Full profile</span>
                      <span className="sr-only">: {e.name}</span>
                      <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
                    </Link>
                  </div>
                </Reveal>
              </article>
            ))}
          </div>

          <div className="mt-20 md:mt-28">
            <RelationshipLegend entries={ecosystem} />
          </div>
        </div>
      </section>
    </>
  );
}
