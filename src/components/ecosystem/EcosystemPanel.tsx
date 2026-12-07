import Link from "next/link";

import { Pending } from "@/components/content/Pending";
import { InView } from "@/components/motion/InView";
import { Arrow } from "@/components/ui/Arrow";
import { SignatureArt } from "@/components/visuals/SignatureArt";
import { relationshipTypes, type EcosystemEntry } from "@/lib/content/schema";
import { isLightColour } from "@/lib/color";
import { cn } from "@/lib/cn";

/** An ecosystem entry presented in its own visual identity. */
export function EcosystemPanel({ entry, className, headingLevel = "h3" }: { entry: EcosystemEntry; className?: string; headingLevel?: "h2" | "h3" }) {
  const id = entry.identity;
  const light = isLightColour(id.background);
  const Heading = headingLevel;
  return (
    <Pending review={entry.review} field="identity" className={className}>
      <InView
        className="group relative isolate h-full overflow-hidden rounded-[var(--radius-stage)]"
        style={{ backgroundColor: id.background, color: id.foreground }}
        data-theme={light ? "light" : "dark"}
      >
        <SignatureArt
          pattern={id.pattern}
          seed={`eco-${entry.slug}`}
          foreground={id.foreground}
          accent={id.accent}
          density={light ? 0.14 : 0.2}
          className="transition-transform duration-[1.6s] ease-[var(--ease-expo)] group-hover:scale-[1.04]"
        />
        <div className="relative z-10 flex h-full min-h-[26rem] flex-col justify-between gap-16 p-6 md:min-h-[34rem] md:p-10">
          <div className="label flex items-start justify-between gap-4">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: id.accent }} />
              {relationshipTypes[entry.relationship.type].label}
            </span>
            {entry.category ? <span className="opacity-70">{entry.category}</span> : null}
          </div>
          <div>
            <Heading className="display text-h1">
              <Link
                href={`/ecosystem/${entry.slug}`}
                className="after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-none"
              >
                {entry.name}
              </Link>
            </Heading>
            <p className="mt-4 max-w-[34ch] text-[1.0625rem] leading-snug opacity-80">{entry.summary}</p>
            <span className="mt-8 inline-flex items-center gap-3 text-[0.9375rem] font-medium" aria-hidden="true">
              <span className="link-underline">View profile</span>
              <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
            </span>
          </div>
        </div>
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-inset ring-transparent transition-shadow",
            "group-has-[:focus-visible]:ring-current",
          )}
        />
      </InView>
    </Pending>
  );
}
