import Link from "next/link";

import { Pending } from "@/components/content/Pending";
import { Reveal, SplitReveal } from "@/components/motion/Reveal";
import { Arrow } from "@/components/ui/Arrow";
import { ExternalLink } from "@/components/ui/Button";
import type { Project } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

import { displayDomain, ProjectStage } from "./ProjectStage";

type ProjectExhibitProps = {
  project: Project;
  index: number;
  total: number;
  /** Mirror the header layout on alternate exhibits. */
  mirrored?: boolean;
  headingLevel?: "h2" | "h3";
};

const pad = (n: number) => String(n).padStart(2, "0");

/** A single project presented as an exhibition: title, credentials and stage. */
export function ProjectExhibit({ project, index, total, mirrored, headingLevel = "h3" }: ProjectExhibitProps) {
  const href = `/work/${project.slug}`;
  const domain = displayDomain(project.liveUrl);

  return (
    <article className="shell" aria-labelledby={`project-${project.slug}`}>
      <div className={cn("grid-editorial items-end gap-y-8 border-t border-line pt-6 md:pt-8")}>
        <p className={cn("label col-span-12 tabular-nums text-mute md:col-span-2", mirrored && "md:order-3 md:text-right")}>
          {pad(index + 1)} / {pad(total)}
        </p>

        <div className={cn("col-span-12 md:col-span-6", mirrored && "md:order-2")}>
          <Link href={href} className="group inline-block">
            <SplitReveal as={headingLevel} id={`project-${project.slug}`} className="display text-h1">
              {project.title}
            </SplitReveal>
          </Link>
        </div>

        <Reveal
          as="dl"
          className={cn(
            "col-span-12 grid grid-cols-2 gap-x-6 gap-y-5 md:col-span-4",
            mirrored ? "md:order-1" : "md:col-start-9",
          )}
          stagger={0.06}
        >
          {project.industry ? (
            <div>
              <dt className="label text-mute">Industry</dt>
              <dd className="mt-1.5 text-[0.9375rem] leading-snug">{project.industry}</dd>
            </div>
          ) : null}
          <div>
            <dt className="label text-mute">Project</dt>
            <dd className="mt-1.5 text-[0.9375rem] leading-snug">{project.category}</dd>
          </div>
          {domain && project.liveUrl ? (
            <div className="col-span-2">
              <dt className="label text-mute">Live website</dt>
              <dd className="mt-1.5 text-[0.9375rem]">
                <ExternalLink href={project.liveUrl} className="link-underline">
                  {domain}
                </ExternalLink>
              </dd>
            </div>
          ) : null}
        </Reveal>
      </div>

      <Pending review={project.review} field="media" className="mt-8 block md:mt-12">
        <ProjectStage project={project} href={href} />
      </Pending>

      <div className="mt-6 flex flex-col items-start gap-5 md:mt-8 md:flex-row md:justify-between md:gap-6">
        <Pending review={project.review} field="summary">
          <p className="max-w-[44ch] text-mute">{project.summary}</p>
        </Pending>
        <Link
          href={href}
          className="group inline-flex shrink-0 items-center gap-3 font-medium tracking-[-0.015em]"
        >
          <span className="link-underline">Read the case study</span>
          <span className="sr-only">: {project.title}</span>
          <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
        </Link>
      </div>
    </article>
  );
}
