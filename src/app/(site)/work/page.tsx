import Link from "next/link";

import { Reveal, SplitReveal } from "@/components/motion/Reveal";
import { PageHero } from "@/components/sections/PageHero";
import { Arrow } from "@/components/ui/Arrow";
import { ExternalLink } from "@/components/ui/Button";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { ProjectExhibit } from "@/components/work/ProjectExhibit";
import { displayDomain } from "@/components/work/ProjectStage";
import { WorkFilter } from "@/components/work/WorkFilter";
import { getProjects } from "@/lib/content";
import { projectFilters, type ProjectFilter } from "@/lib/content/schema";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Our Work",
  description: "Selected websites and digital platforms designed and developed by Synapse, presented in full.",
  path: "/work",
});

export default function WorkPage() {
  const projects = getProjects();
  const filters = (Object.keys(projectFilters) as ProjectFilter[])
    .map((key) => ({ key, label: projectFilters[key], count: projects.filter((p) => p.filters.includes(key)).length }))
    .filter((f) => f.count > 0);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Our Work", path: "/work" }])) }}
      />

      <PageHero
        label="Our Work"
        title="Selected work."
        titleClassName="text-display"
        intro={
          <p>
            A focused body of work across websites and digital platforms. Each project is presented in full, with the context behind
            it.
          </p>
        }
      />

      <section data-theme="light" className="py-20 md:py-32" aria-label="Projects">
        <WorkFilter filters={filters} total={projects.length}>
          {projects.map((project, i) => (
            <div key={project.slug} data-filters={project.filters.join(" ")}>
              <ProjectExhibit project={project} index={i} total={projects.length} mirrored={i % 2 === 1} headingLevel="h2" />
            </div>
          ))}
        </WorkFilter>
      </section>

      <section data-theme="dark" className="py-24 md:py-36" aria-labelledby="index-title">
        <div className="shell">
          <SectionLabel>Index</SectionLabel>
          <SplitReveal id="index-title" className="display text-h2 mt-8">
            Every project, at a glance.
          </SplitReveal>
          <Reveal className="relative mt-14 overflow-x-auto md:mt-20">
            <table className="w-full min-w-[40rem] border-collapse text-left">
              <thead>
                <tr className="label text-mute">
                  <th scope="col" className="border-b border-line pb-4 pr-6 font-normal">
                    Project
                  </th>
                  <th scope="col" className="border-b border-line pb-4 pr-6 font-normal">
                    Industry
                  </th>
                  <th scope="col" className="border-b border-line pb-4 pr-6 font-normal">
                    Discipline
                  </th>
                  <th scope="col" className="border-b border-line pb-4 font-normal">
                    Live website
                  </th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => {
                  const domain = displayDomain(p.liveUrl);
                  return (
                    <tr key={p.slug} className="group border-b border-line">
                      <th scope="row" className="py-6 pr-6 font-normal">
                        <Link href={`/work/${p.slug}`} className="heading inline-flex items-center gap-3 py-1 text-h4">
                          <span className="transition-transform duration-700 ease-[var(--ease-expo)] group-hover:translate-x-2">{p.title}</span>
                          <Arrow className="opacity-0 transition-opacity group-hover:opacity-100" />
                        </Link>
                      </th>
                      <td className="py-6 pr-6 text-[0.9375rem] text-mute">{p.industry ?? "—"}</td>
                      <td className="py-6 pr-6 text-[0.9375rem] text-mute">{p.category}</td>
                      <td className="py-6 text-[0.9375rem]">
                        {domain && p.liveUrl ? (
                          <ExternalLink href={p.liveUrl} className="link-underline">
                            {domain}
                          </ExternalLink>
                        ) : (
                          <span className="text-mute">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Reveal>
        </div>
      </section>
    </>
  );
}
