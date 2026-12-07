import type { ReactNode } from "react";

import { SectionLabel } from "@/components/ui/SectionLabel";
import { cn } from "@/lib/cn";

import { RiseTitle } from "./RiseTitle";

type PageHeroProps = {
  label: string;
  title: string;
  intro?: ReactNode;
  theme?: "dark" | "light";
  children?: ReactNode;
  /** Decorative layer rendered behind the content. */
  visual?: ReactNode;
  className?: string;
  titleClassName?: string;
};

/** Opening composition for inner pages: label, oversized title, editorial intro. */
export function PageHero({ label, title, intro, theme = "dark", children, visual, className, titleClassName }: PageHeroProps) {
  return (
    <section data-theme={theme} className={cn("relative isolate overflow-hidden", className)}>
      {visual}
      <div className="shell relative z-10 pb-16 pt-36 md:pb-24 md:pt-48">
        <div className="hero-fade [--d:0.05s]">
          <SectionLabel>{label}</SectionLabel>
        </div>
        <RiseTitle text={title} className={cn("text-h1 mt-8 max-w-[16ch] md:mt-10", titleClassName)} />
        {intro ? (
          <div className="grid-editorial mt-12 md:mt-20">
            <div className="hero-fade text-lead col-span-12 max-w-[36ch] text-mute [--d:0.5s] md:col-span-7 md:col-start-6 lg:col-span-5 lg:col-start-8">
              {intro}
            </div>
          </div>
        ) : null}
        {children}
      </div>
    </section>
  );
}
