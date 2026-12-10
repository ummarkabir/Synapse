import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { isPending, Pending } from "@/components/content/Pending";
import { Reveal, SplitReveal } from "@/components/motion/Reveal";
import { ProcessPathway } from "@/components/sections/ProcessPathway";
import { RiseTitle } from "@/components/sections/RiseTitle";
import { Arrow } from "@/components/ui/Arrow";
import { ExternalLink } from "@/components/ui/Button";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { BrowserFrame, PhoneFrame } from "@/components/visuals/DeviceFrames";
import { SignatureArt } from "@/components/visuals/SignatureArt";
import { coverTitleSize } from "@/lib/visuals/cover";
import { displayDomain, ProjectStage } from "@/components/work/ProjectStage";
import { InView } from "@/components/motion/InView";
import { getCapabilitiesForProject, getNextProject, getProject, getProjects } from "@/lib/content";
import { reviewMode } from "@/lib/env";
import { breadcrumbJsonLd, caseStudyJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return getProjects().map((p) => ({ slug: p.slug }));
}

// Companies added in the admin area after a build are rendered on first request.
export const dynamicParams = true;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) return {};
  return pageMetadata({ title: project.seo.title, description: project.seo.description, path: `/work/${slug}`, type: "article" });
}

const pad = (n: number) => String(n).padStart(2, "0");

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="border-t border-line">
      {items.map((item, i) => (
        <Reveal as="li" key={`${i}-${item}`} className="grid grid-cols-[3rem_1fr] gap-4 border-b border-line py-7 md:grid-cols-[5rem_1fr] md:py-9">
          <span className="label pt-2 tabular-nums text-mute">{pad(i + 1)}</span>
          <p className="heading text-h4 max-w-[36ch]">{item}</p>
        </Reveal>
      ))}
    </ol>
  );
}

/** Placeholder shown only in content review mode for sections awaiting verified content. */
function AwaitingContent({ what }: { what: string }) {
  if (!reviewMode) return null;
  return (
    <p className="review-flag label inline-block px-3 py-2 text-mute" data-pending={what}>
      {what} — add verified content to publish this section
    </p>
  );
}

export default async function CaseStudyPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();

  const cs = project.caseStudy;
  const r = project.review;
  const t = project.theme;
  const domain = displayDomain(project.liveUrl);
  const next = getNextProject(slug);
  const capabilities = getCapabilitiesForProject(project);
  const all = getProjects();
  const index = all.findIndex((p) => p.slug === slug);

  let section = 0;
  const n = () => pad(++section);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript([
            caseStudyJsonLd({ title: project.title, description: project.seo.description, path: `/work/${slug}`, client: project.client, url: project.liveUrl }),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Our Work", path: "/work" },
              { name: project.title, path: `/work/${slug}` },
            ]),
          ]),
        }}
      />

      {/* 1 — Immersive hero */}
      <section data-theme="dark" className="relative isolate overflow-hidden" style={{ backgroundColor: t.background, color: t.foreground }} aria-labelledby="cs-title">
        <SignatureArt pattern={t.pattern} seed={`${slug}-hero`} foreground={t.foreground} accent={t.accent} density={0.12} className="opacity-70" />
        <div className="shell relative z-10 pt-32 md:pt-44">
          <div className="hero-fade flex flex-wrap items-center justify-between gap-4 [--d:0.05s]">
            <Link href="/work" className="label -my-2 inline-flex items-center gap-2 py-2 opacity-70 transition-opacity hover:opacity-100">
              <Arrow direction="left" /> Our Work
            </Link>
            <p className="label opacity-70">
              Case study {pad(index + 1)} / {pad(all.length)}
            </p>
          </div>
          <RiseTitle id="cs-title" text={project.title} className="text-display mt-10 md:mt-14" />
          <dl className="hero-fade mt-12 grid grid-cols-2 gap-x-6 gap-y-6 border-t pt-6 [--d:0.45s] md:mt-16 md:grid-cols-4" style={{ borderColor: `${t.foreground}22` }}>
            <div>
              <dt className="label opacity-60">Client</dt>
              <dd className="mt-2 text-[0.9375rem]">{project.client}</dd>
            </div>
            {project.industry ? (
              <div>
                <dt className="label opacity-60">Industry</dt>
                <dd className="mt-2 text-[0.9375rem]">{project.industry}</dd>
              </div>
            ) : null}
            <div>
              <dt className="label opacity-60">Project</dt>
              <dd className="mt-2 text-[0.9375rem]">{project.category}</dd>
            </div>
            {project.year ? (
              <div>
                <dt className="label opacity-60">Year</dt>
                <dd className="mt-2 text-[0.9375rem]">{project.year}</dd>
              </div>
            ) : null}
            {domain && project.liveUrl ? (
              <div>
                <dt className="label opacity-60">Live website</dt>
                <dd className="mt-2 text-[0.9375rem]">
                  <ExternalLink href={project.liveUrl} className="link-underline">
                    {domain}
                  </ExternalLink>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
        <div className="shell relative z-10 pb-16 pt-12 md:pb-24 md:pt-16">
          <Pending review={r} field="media">
            <ProjectStage project={project} reveal={false} priority className="hero-fade [--d:0.6s]" aspect="aspect-[4/5] sm:aspect-[16/10] lg:aspect-[16/8]" />
          </Pending>
        </div>
      </section>

      {/* 2 — Overview */}
      {cs.overview.company || cs.overview.project ? (
        <section data-theme="light" className="py-24 md:py-36" aria-labelledby="overview-title">
          <div className="shell grid-editorial gap-y-10">
            <div className="col-span-12 lg:col-span-4">
              <SectionLabel index={n()}>Overview</SectionLabel>
              <h2 id="overview-title" className="sr-only">
                Overview
              </h2>
            </div>
            <div className="col-span-12 grid gap-12 md:grid-cols-2 lg:col-span-8">
              {cs.overview.company ? (
                <Reveal>
                  <h3 className="label text-mute">The company</h3>
                  <Pending review={r} field="caseStudy.overview.company">
                    <p className="text-lead mt-4">{cs.overview.company}</p>
                  </Pending>
                </Reveal>
              ) : null}
              {cs.overview.project ? (
                <Reveal delay={0.1}>
                  <h3 className="label text-mute">The project</h3>
                  <Pending review={r} field="caseStudy.overview.project">
                    <p className="text-lead mt-4">{cs.overview.project}</p>
                  </Pending>
                </Reveal>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* 3 — Objectives */}
      {cs.objectives.length ? (
        <section data-theme="light" className="pb-24 md:pb-36" aria-labelledby="objectives-title">
          <div className="shell grid-editorial gap-y-10">
            <div className="col-span-12 lg:col-span-4">
              <SectionLabel index={n()}>Objectives</SectionLabel>
              <SplitReveal id="objectives-title" className="heading text-h2 mt-6 max-w-[10ch]">
                What it had to do.
              </SplitReveal>
            </div>
            <Pending review={r} field="caseStudy.objectives" className="col-span-12 lg:col-span-8">
              <NumberedList items={cs.objectives} />
            </Pending>
          </div>
        </section>
      ) : null}

      {/* 4 — Challenges */}
      {cs.challenges.length ? (
        <section data-theme="dark" className="py-24 md:py-36" aria-labelledby="challenges-title">
          <div className="shell grid-editorial gap-y-10">
            <div className="col-span-12 lg:col-span-4">
              <SectionLabel index={n()}>Challenges</SectionLabel>
              <SplitReveal id="challenges-title" className="heading text-h2 mt-6 max-w-[10ch]">
                What stood in the way.
              </SplitReveal>
            </div>
            <Pending review={r} field="caseStudy.challenges" className="col-span-12 lg:col-span-8">
              <NumberedList items={cs.challenges} />
            </Pending>
          </div>
        </section>
      ) : null}

      {/* 5 — Contribution */}
      {cs.contribution.length || capabilities.length ? (
        <section data-theme="dark" className={cs.challenges.length ? "pb-24 md:pb-36" : "py-24 md:py-36"} aria-labelledby="contribution-title">
          <div className="shell grid-editorial gap-y-10">
            <div className="col-span-12 lg:col-span-4">
              <SectionLabel index={n()}>Synapse&rsquo;s contribution</SectionLabel>
              <SplitReveal id="contribution-title" className="heading text-h2 mt-6 max-w-[10ch]">
                What we delivered.
              </SplitReveal>
            </div>
            <div className="col-span-12 lg:col-span-8">
              {cs.contribution.length ? (
                <Pending review={r} field="caseStudy.contribution">
                  <dl className="grid border-t border-line md:grid-cols-2">
                    {cs.contribution.map((c, i) => (
                      <Reveal key={`${i}-${c.title}`} delay={i * 0.06} className="border-b border-line py-8 md:odd:border-r md:odd:pr-8 md:even:pl-8">
                        <dt className="heading text-h3">{c.title}</dt>
                        <dd className="mt-4 max-w-[34ch] text-mute">{c.body}</dd>
                      </Reveal>
                    ))}
                  </dl>
                </Pending>
              ) : null}
              {capabilities.length ? (
                <p className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.9375rem] text-mute">
                  <span className="label">Capabilities</span>
                  {capabilities.map((c) => (
                    <Link key={c.id} href={`/solutions#${c.id}`} className="link-inline text-fg">
                      {c.title}
                    </Link>
                  ))}
                </p>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* 6 — Approach */}
      {cs.approach.intro || cs.approach.steps.length ? (
        <section data-theme="light" className="py-24 md:py-36" aria-labelledby="approach-title">
          <div className="shell">
            <SectionLabel index={n()}>Design &amp; development approach</SectionLabel>
            <div className="grid-editorial mt-8 items-end gap-y-8">
              <SplitReveal id="approach-title" className="display text-h2 col-span-12 max-w-[14ch] lg:col-span-7">
                From understanding to launch.
              </SplitReveal>
              <Pending review={r} field="caseStudy.approach" className="col-span-12 lg:col-span-5">
                <Reveal>
                  <p className="max-w-[40ch] text-mute">{cs.approach.intro}</p>
                </Reveal>
              </Pending>
            </div>
            {cs.approach.steps.length ? (
              <div className="mt-16 md:mt-24">
                <ProcessPathway steps={cs.approach.steps} />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* 7 — Desktop and mobile previews */}
      <section data-theme="dark" className="relative overflow-hidden py-24 md:py-36" style={{ backgroundColor: t.background, color: t.foreground }} aria-labelledby="previews-title">
        <div className="shell">
          <SectionLabel index={n()}>Desktop &amp; mobile</SectionLabel>
          <h2 id="previews-title" className="heading text-h2 mt-6">
            Previews
          </h2>
          {!project.media.desktop && isPending(r, "media") ? (
            <div className="mt-6">
              <AwaitingContent what="Screenshots" />
            </div>
          ) : null}
          <InView className="mt-14 grid items-end gap-6 md:mt-20 md:grid-cols-12">
            <Reveal className="md:col-span-8">
              <BrowserFrame
                address={domain}
                media={project.media.desktop}
                sizes="(min-width: 768px) 62vw, 92vw"
                fallback={<PreviewCover title={project.title} label="Desktop" bg={t.background} fg={t.foreground} accent={t.accent} />}
              />
            </Reveal>
            {/* Two phones while both are placeholders or a second capture exists; one real capture stands alone. */}
            <div className="grid grid-cols-2 gap-4 md:col-span-4 md:gap-6">
              <Reveal delay={0.1} className={project.media.mobile && !project.media.gallery[0] ? "col-span-2 mx-auto w-1/2 md:w-[62%]" : undefined}>
                <PhoneFrame media={project.media.mobile} fallback={<PreviewCover title={project.title} label="Mobile" bg={t.background} fg={t.foreground} accent={t.accent} compact />} />
              </Reveal>
              {project.media.gallery[0] || !project.media.mobile ? (
                <Reveal delay={0.2} className="translate-y-10">
                  <PhoneFrame
                    media={project.media.gallery[0] ?? null}
                    fallback={<PreviewCover title={project.title} label="Mobile" bg={t.background} fg={t.foreground} accent={t.accent} compact pattern />}
                  />
                </Reveal>
              ) : null}
            </div>
          </InView>
        </div>
      </section>

      {/* 8 — Key features */}
      {cs.features.length ? (
        <section data-theme="light" className="py-24 md:py-36" aria-labelledby="features-title">
          <div className="shell">
            <SectionLabel index={n()}>Key features</SectionLabel>
            <SplitReveal id="features-title" className="display text-h2 mt-8 max-w-[14ch]">
              Built in.
            </SplitReveal>
            <Pending review={r} field="caseStudy.features" className="mt-14 block md:mt-20">
              <ul className="grid border-t border-line md:grid-cols-3">
                {cs.features.map((f, i) => (
                  <Reveal as="li" key={`${i}-${f.title}`} delay={i * 0.06} className="border-b border-line py-8 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
                    <span className="label tabular-nums text-mute">{pad(i + 1)}</span>
                    <h3 className="heading text-h4 mt-8">{f.title}</h3>
                    <p className="mt-3 max-w-[32ch] text-mute">{f.body}</p>
                  </Reveal>
                ))}
              </ul>
            </Pending>
          </div>
        </section>
      ) : null}

      {/* 9 & 10 — Technology stack and outcomes (only when confirmed) */}
      {cs.stack.length || cs.outcomes.length || reviewMode ? (
        <section data-theme="light" className="pb-24 md:pb-36" aria-label="Technology and outcomes">
          <div className="shell grid gap-16 md:grid-cols-2">
            <div>
              <SectionLabel index={cs.stack.length ? n() : undefined}>Technology stack</SectionLabel>
              {cs.stack.length ? (
                <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
                  {cs.stack.map((s, i) => (
                    <li key={`${i}-${s}`} className="heading text-h4">
                      {s}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-6">
                  <AwaitingContent what="Technology stack" />
                </div>
              )}
            </div>
            <div>
              <SectionLabel index={cs.outcomes.length ? n() : undefined}>Outcomes</SectionLabel>
              {cs.outcomes.length ? (
                <dl className="mt-8 flex flex-col gap-8">
                  {cs.outcomes.map((o, i) => (
                    <div key={`${i}-${o.title}`}>
                      <dt className="heading text-h3">{o.title}</dt>
                      <dd className="mt-2 text-mute">{o.body}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <div className="mt-6">
                  <AwaitingContent what="Verified outcomes" />
                </div>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* 11 — Live website */}
      {project.liveUrl && domain ? (
        <section data-theme="light" className="border-t border-line py-20 md:py-28" aria-label="Live website">
          <div className="shell">
            <p className="label text-mute">See it live</p>
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group mt-6 flex items-center justify-between gap-6"
            >
              <span className="display min-w-0 break-words text-[clamp(1.75rem,7.4vw,8rem)] transition-transform duration-700 ease-[var(--ease-expo)] group-hover:translate-x-3">
                {/* Allow a line break before the top-level domain rather than mid-word. */}
                {domain.slice(0, domain.lastIndexOf("."))}
                <wbr />
                {domain.slice(domain.lastIndexOf("."))}
              </span>
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-carbon text-neural transition-transform duration-700 ease-[var(--ease-expo)] group-hover:rotate-45 md:h-24 md:w-24">
                <Arrow direction="up-right" className="h-6 w-6 md:h-8 md:w-8" />
              </span>
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        </section>
      ) : null}

      {/* 12 — Next project */}
      {next ? (
        <section data-theme="dark" className="relative isolate overflow-hidden" aria-label="Next project">
          <Link href={`/work/${next.slug}`} className="group block">
            <div className="absolute inset-0 -z-10 opacity-0 transition-opacity duration-1000 group-hover:opacity-100" style={{ backgroundColor: next.theme.background }}>
              <SignatureArt pattern={next.theme.pattern} seed={`${next.slug}-next`} foreground={next.theme.foreground} accent={next.theme.accent} density={0.14} />
            </div>
            <div className="shell py-24 md:py-40">
              <p className="label flex items-center gap-3 text-mute">
                <span className="node-dot" aria-hidden="true" /> Next project
              </p>
              <div className="mt-8 flex items-end justify-between gap-8">
                <span className="display text-display transition-transform duration-1000 ease-[var(--ease-expo)] group-hover:translate-x-4">
                  {next.title}
                </span>
                <Arrow className="mb-[2vw] h-[6vw] w-[6vw] transition-transform duration-700 group-hover:translate-x-2" />
              </div>
              <p className="mt-6 text-mute">{next.category}</p>
            </div>
          </Link>
        </section>
      ) : null}
    </>
  );
}

function PreviewCover({
  title,
  label,
  bg,
  fg,
  accent,
  compact,
  pattern,
}: {
  title: string;
  label: string;
  bg: string;
  fg: string;
  accent: string;
  compact?: boolean;
  pattern?: boolean;
}) {
  return (
    <div
      className="@container absolute inset-0 flex flex-col justify-between"
      style={{
        backgroundColor: bg,
        color: fg,
        backgroundImage: pattern
          ? `repeating-linear-gradient(135deg, ${fg}12 0 1px, transparent 1px 14px)`
          : `linear-gradient(${fg}0f 1px, transparent 1px), linear-gradient(90deg, ${fg}0f 1px, transparent 1px)`,
        backgroundSize: pattern ? undefined : compact ? "20px 20px" : "44px 44px",
      }}
    >
      <span className={compact ? "label p-3 text-[0.5rem]" : "label p-[4%] text-[0.625rem]"} style={{ color: accent }}>
        {label}
      </span>
      <span
        className={compact ? "display p-3 leading-[0.9] [text-wrap:balance]" : "display p-[4%] leading-[0.9] [text-wrap:balance]"}
        style={{
          fontSize: compact
            ? coverTitleSize(title, { fit: 0.84, cap: 18, max: "1.35rem" })
            : coverTitleSize(title, { fit: 0.9, cap: 8, max: "4.5rem" }),
        }}
      >
        {title}
      </span>
    </div>
  );
}
