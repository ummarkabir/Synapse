import Link from "next/link";

import { SplitReveal } from "@/components/motion/Reveal";
import { Arrow } from "@/components/ui/Arrow";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { ProjectExhibit } from "@/components/work/ProjectExhibit";
import type { Project } from "@/lib/content/schema";

/** Section 03 — Selected Work: each project as its own exhibition. */
export function SelectedWork({ projects }: { projects: Project[] }) {
  return (
    <section id="work" data-theme="light" className="relative py-24 md:py-40" aria-labelledby="work-title">
      <div className="shell flex flex-wrap items-end justify-between gap-8">
        <div>
          <SectionLabel index="02">Selected work</SectionLabel>
          <SplitReveal id="work-title" className="display text-h1 mt-6 md:mt-8">
            Ideas made real.
          </SplitReveal>
        </div>
        <Link href="/work" className="group inline-flex items-center gap-3 font-medium tracking-[-0.015em]">
          <span className="link-underline">All work</span>
          <sup className="label -ml-1.5 text-mute">({String(projects.length).padStart(2, "0")})</sup>
          <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="mt-16 flex flex-col gap-24 md:mt-28 md:gap-40">
        {projects.map((project, i) => (
          <ProjectExhibit key={project.slug} project={project} index={i} total={projects.length} mirrored={i % 2 === 1} />
        ))}
      </div>
    </section>
  );
}
