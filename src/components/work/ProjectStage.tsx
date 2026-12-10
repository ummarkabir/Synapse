import type { Project } from "@/lib/content/schema";
import { cn } from "@/lib/cn";
import { coverTitleSize } from "@/lib/visuals/cover";

import { SignatureArt } from "@/components/visuals/SignatureArt";
import { BrowserFrame, PhoneFrame } from "@/components/visuals/DeviceFrames";

import { StageMotion } from "./StageMotion";

export function displayDomain(url: string | null) {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * Typographic cover shown inside device frames until real screenshots are captured.
 * It is presented as a Synapse cover, not as an imitation of the client's interface.
 */
function ProjectCover({ project, compact }: { project: Project; compact?: boolean }) {
  const t = project.theme;
  return (
    <div
      // The phone bleeds off the bottom of the stage, so its title sits at the top of the screen.
      className={cn("@container absolute inset-0 flex flex-col overflow-hidden", compact ? "justify-start" : "justify-between")}
      style={{
        backgroundColor: t.background,
        color: t.foreground,
        backgroundImage: `linear-gradient(${t.foreground}0f 1px, transparent 1px), linear-gradient(90deg, ${t.foreground}0f 1px, transparent 1px)`,
        backgroundSize: compact ? "22px 22px" : "48px 48px",
      }}
    >
      <div className={cn("flex items-center justify-between", compact ? "p-3" : "p-[5%]")}>
        <span className={cn("label", compact ? "text-[min(0.4375rem,5cqw)]" : "text-[0.5625rem] md:text-[0.6875rem]")} style={{ color: t.accent }}>
          {project.category}
        </span>
      </div>
      <div className={compact ? "px-3 pt-1" : "p-[5%]"}>
        <span
          // The phone frame overlaps the right of the desktop cover, so its title stays in the left 60%.
          className={cn("display block leading-[0.9] [text-wrap:balance]", !compact && "max-w-[60%]")}
          style={{
            fontSize: compact
              ? coverTitleSize(project.title, { fit: 0.84, cap: 20, max: "1.6rem" })
              : coverTitleSize(project.title, { fit: 0.58, cap: 9, max: "5.5rem" }),
          }}
        >
          {project.title}
        </span>
        {project.industry && !compact ? (
          <span className="mt-3 block max-w-[28ch] text-[clamp(0.625rem,1vw,0.9375rem)] opacity-70">{project.industry}</span>
        ) : null}
      </div>
    </div>
  );
}

type ProjectStageProps = {
  project: Project;
  href?: string;
  priority?: boolean;
  reveal?: boolean;
  className?: string;
  /** Override the stage aspect ratio. */
  aspect?: string;
  /** Disable scroll-linked motion (admin preview). */
  still?: boolean;
};

/** Layered exhibition of a project: signature art, desktop and mobile previews. */
export function ProjectStage({ project, href, priority, reveal = true, className, aspect = "aspect-[4/5] sm:aspect-[16/11] lg:aspect-[16/9]", still }: ProjectStageProps) {
  const t = project.theme;
  const domain = displayDomain(project.liveUrl);
  return (
    <StageMotion
      href={href}
      background={t.background}
      reveal={reveal}
      still={still}
      className={cn(aspect, className)}
    >
      <SignatureArt pattern={t.pattern} seed={project.slug} foreground={t.foreground} accent={t.accent} />
      <div
        data-stage-desktop
        className="absolute left-[7%] top-[14%] w-[86%] sm:left-[8%] sm:top-[13%] sm:w-[68%] lg:left-[9%] lg:w-[62%]"
      >
        <BrowserFrame
          address={domain}
          media={project.media.desktop}
          priority={priority}
          fallback={<ProjectCover project={project} />}
        />
      </div>
      <div
        data-stage-phone
        className="absolute bottom-[6%] right-[7%] w-[38%] sm:bottom-[-4%] sm:right-[8%] sm:w-[22%] lg:right-[10%] lg:w-[17%]"
      >
        <PhoneFrame media={project.media.mobile} fallback={<ProjectCover project={project} compact />} />
      </div>
    </StageMotion>
  );
}
