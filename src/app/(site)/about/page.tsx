import Link from "next/link";

import { Pending } from "@/components/content/Pending";
import { Reveal, ScrubWords, SplitReveal } from "@/components/motion/Reveal";
import { PageHero } from "@/components/sections/PageHero";
import { ProcessPathway } from "@/components/sections/ProcessPathway";
import { Arrow } from "@/components/ui/Arrow";
import { ButtonLink } from "@/components/ui/Button";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { NeuralField } from "@/components/visuals/NeuralField";
import { Pathway } from "@/components/visuals/Pathway";
import { getAbout, getEcosystem } from "@/lib/content";
import { relationshipTypes } from "@/lib/content/schema";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

const about = getAbout();

export const metadata = pageMetadata({ title: about.seo.title, description: about.seo.description, path: "/about" });

export default function AboutPage() {
  const ecosystem = getEcosystem();
  const r = about.review;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "About", path: "/about" }])) }}
      />

      <PageHero
        label="About Synapse"
        title={about.hero.title}
        intro={<p>{about.hero.intro}</p>}
        visual={<NeuralField variant="band" seed={11} className="opacity-60" scrollFade />}
      />

      {/* Introduction */}
      <section data-theme="light" className="py-24 md:py-40" aria-labelledby="intro-title">
        <div className="shell grid-editorial gap-y-12">
          <div className="col-span-12 lg:col-span-7">
            <SectionLabel index="01">Who we are</SectionLabel>
            <Pending review={r} field="introduction">
              <ScrubWords as="h2" className="display text-h2 mt-8 max-w-[18ch]">
                {about.introduction.statement}
              </ScrubWords>
            </Pending>
          </div>
          <Reveal className="col-span-12 flex flex-col gap-6 self-end lg:col-span-4 lg:col-start-9" stagger={0.1}>
            {about.introduction.paragraphs.map((p) => (
              <p key={p.slice(0, 24)} className="text-mute">
                {p}
              </p>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Vision & mission */}
      <section data-theme="dark" className="py-24 md:py-40" aria-labelledby="vision-title">
        <div className="shell">
          <SectionLabel index="02">Vision &amp; mission</SectionLabel>
          <h2 id="vision-title" className="sr-only">
            Vision and mission
          </h2>
          <div className="mt-12 flex flex-col md:mt-20">
            {[
              { label: "Vision", text: about.vision, field: "vision" },
              { label: "Mission", text: about.mission, field: "mission" },
            ].map((item) => (
              <div key={item.label} className="grid-editorial gap-y-6 border-t border-line py-10 md:py-16">
                <p className="label col-span-12 text-mute md:col-span-3">{item.label}</p>
                <Pending review={r} field={item.field} className="col-span-12 md:col-span-9">
                  <SplitReveal as="p" className="heading text-h3 max-w-[26ch]">
                    {item.text}
                  </SplitReveal>
                </Pending>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Philosophy */}
      <section data-theme="light" className="py-24 md:py-40" aria-labelledby="philosophy-title">
        <div className="shell">
          <SectionLabel index="03">Design &amp; engineering philosophy</SectionLabel>
          <SplitReveal id="philosophy-title" className="display text-h2 mt-8 max-w-[16ch]">
            {about.philosophy.title}
          </SplitReveal>

          <div className="mt-16 grid gap-10 md:mt-24 md:grid-cols-[1fr_minmax(6rem,14rem)_1fr] md:items-center">
            <Reveal>
              <p className="label text-mute">Design</p>
              <p className="text-lead mt-4 max-w-[34ch]">{about.philosophy.design}</p>
            </Reveal>
            <Pathway className="hidden md:flex" />
            <Reveal delay={0.1}>
              <p className="label text-mute">Engineering</p>
              <p className="text-lead mt-4 max-w-[34ch]">{about.philosophy.engineering}</p>
            </Reveal>
          </div>

          <Reveal as="ul" className="mt-20 grid border-t border-line sm:grid-cols-2 lg:grid-cols-4 md:mt-28" stagger={0.08}>
            {about.philosophy.principles.map((p, i) => (
              <li key={p.title} className="border-b border-line py-8 sm:pr-8 lg:border-b-0 lg:border-r lg:pl-6 lg:first:pl-0 lg:last:border-r-0">
                <p className="label tabular-nums text-mute">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="heading text-h4 mt-6">{p.title}</h3>
                <p className="mt-3 text-[0.9375rem] text-mute">{p.body}</p>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Values */}
      <section data-theme="dark" className="py-24 md:py-40" aria-labelledby="values-title">
        <div className="shell grid-editorial gap-y-12">
          <div className="col-span-12 lg:col-span-4">
            <div className="lg:sticky lg:top-32">
              <SectionLabel index="04">Values</SectionLabel>
              <SplitReveal id="values-title" className="display text-h2 mt-8">
                What we hold to.
              </SplitReveal>
            </div>
          </div>
          <Pending review={r} field="values" className="col-span-12 lg:col-span-7 lg:col-start-6">
            <ol className="border-t border-line">
              {about.values.map((v, i) => (
                <Reveal as="li" key={v.title} className="grid grid-cols-[3rem_1fr] gap-x-4 gap-y-3 border-b border-line py-8 md:grid-cols-[4rem_1fr_1.1fr] md:py-10">
                  <span className="label pt-2 tabular-nums text-neural">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="heading text-h3">{v.title}</h3>
                  <p className="col-start-2 max-w-[36ch] text-mute md:col-start-3 md:pt-2">{v.body}</p>
                </Reveal>
              ))}
            </ol>
          </Pending>
        </div>
      </section>

      {/* Innovation */}
      <section data-theme="light" className="py-24 md:py-40" aria-labelledby="innovation-title">
        <div className="shell">
          <SectionLabel index="05">Approach to innovation</SectionLabel>
          <div className="grid-editorial mt-8 items-end gap-y-8">
            <SplitReveal id="innovation-title" className="display text-h2 col-span-12 max-w-[15ch] lg:col-span-8">
              {about.innovation.title}
            </SplitReveal>
            <Reveal className="col-span-12 lg:col-span-4">
              <p className="max-w-[38ch] text-mute">{about.innovation.intro}</p>
            </Reveal>
          </div>
          <div className="mt-16 md:mt-28">
            <ProcessPathway steps={about.innovation.steps} />
          </div>
        </div>
      </section>

      {/* Engagement */}
      <section data-theme="dark" className="py-24 md:py-40" aria-labelledby="engagement-title">
        <div className="shell">
          <SectionLabel index="06">Working together</SectionLabel>
          <div className="grid-editorial mt-8 items-end gap-y-8">
            <SplitReveal id="engagement-title" className="display text-h2 col-span-12 max-w-[14ch] lg:col-span-8">
              {about.engagement.title}
            </SplitReveal>
            <Reveal className="col-span-12 lg:col-span-4">
              <p className="max-w-[36ch] text-mute">{about.engagement.intro}</p>
            </Reveal>
          </div>
          <Pending review={r} field="engagement" className="mt-16 block md:mt-24">
            <div className="grid border-t border-line md:grid-cols-3">
              {about.engagement.models.map((m, i) => (
                <Reveal key={m.title} delay={i * 0.08} className="border-b border-line py-10 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
                  <p className="label tabular-nums text-mute">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="display text-h2 mt-10 md:mt-16">{m.title}</h3>
                  <p className="mt-4 max-w-[30ch] text-mute">{m.body}</p>
                </Reveal>
              ))}
            </div>
          </Pending>
          <div className="mt-14">
            <ButtonLink href="/contact" size="lg">
              Start a conversation
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Ecosystem role */}
      <section data-theme="light" className="py-24 md:py-40" aria-labelledby="eco-title">
        <div className="shell grid-editorial gap-y-12">
          <div className="col-span-12 lg:col-span-6">
            <SectionLabel index="07">Ecosystem</SectionLabel>
            <SplitReveal id="eco-title" className="display text-h2 mt-8 max-w-[13ch]">
              {about.ecosystem.title}
            </SplitReveal>
            <Reveal>
              <p className="mt-8 max-w-[44ch] text-mute">{about.ecosystem.body}</p>
              <Link href="/solutions#ecosystem" className="group mt-8 inline-flex items-center gap-3 font-medium">
                <span className="link-underline">Explore the ecosystem</span>
                <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
              </Link>
            </Reveal>
          </div>
          <ul className="col-span-12 self-end border-t border-line lg:col-span-5 lg:col-start-8">
            {ecosystem.map((e) => (
              <li key={e.slug} className="border-b border-line">
                <Link href={`/ecosystem/${e.slug}`} className="group flex items-center justify-between gap-6 py-6">
                  <span className="heading text-h3 transition-transform duration-700 ease-[var(--ease-expo)] group-hover:translate-x-2">
                    {e.name}
                  </span>
                  <span className="label flex items-center gap-3 text-mute">
                    {relationshipTypes[e.relationship.type].label}
                    <Arrow />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
