"use client";

import { useRef } from "react";

import { gsap, useGSAP } from "@/lib/motion/gsap";
import { prefersReducedMotion } from "@/lib/motion/hooks";

type Step = { title: string; body: string };

/**
 * Sequential process on a single transmission line. As the reader scrolls,
 * the line fills and each node is activated in turn.
 */
export function ProcessPathway({ steps }: { steps: Step[] }) {
  const ref = useRef<HTMLOListElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const fill = el.querySelector("[data-fill]");
      const nodes = gsap.utils.toArray<HTMLElement>("[data-node]", el);
      if (prefersReducedMotion()) {
        nodes.forEach((n) => (n.dataset.active = "true"));
        gsap.set(fill, { scaleX: 1, scaleY: 1 });
        return;
      }
      const vertical = window.matchMedia("(max-width: 767px)").matches;
      gsap.fromTo(
        fill,
        vertical ? { scaleY: 0 } : { scaleX: 0 },
        {
          ...(vertical ? { scaleY: 1 } : { scaleX: 1 }),
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top 75%",
            end: vertical ? "bottom 60%" : "top 25%",
            scrub: 0.5,
            onUpdate: (self) => {
              nodes.forEach((n, i) => {
                const at = steps.length > 1 ? i / (steps.length - 1) : 0;
                n.dataset.active = self.progress >= at - 0.001 ? "true" : "false";
              });
            },
          },
        },
      );
    },
    { scope: ref },
  );

  return (
    <ol ref={ref} className="relative grid gap-10 pl-8 md:grid-cols-[repeat(var(--n),minmax(0,1fr))] md:gap-6 md:pl-0 md:pt-12" style={{ ["--n" as string]: steps.length }}>
      {/* Line */}
      <span aria-hidden="true" className="absolute bottom-0 left-[5px] top-0 w-px bg-line md:bottom-auto md:left-0 md:right-0 md:top-[5px] md:h-px md:w-auto">
        <span data-fill className="process-fill absolute inset-0 origin-top bg-neural md:origin-left" />
      </span>
      {steps.map((step, i) => (
        <li key={`${i}-${step.title}`} className="relative">
          <span
            data-node
            data-active="false"
            aria-hidden="true"
            className="process-node absolute -left-8 top-1 h-[11px] w-[11px] rounded-full border border-line-strong bg-bg md:-top-12 md:left-0"
          />
          <p className="label tabular-nums text-mute">{String(i + 1).padStart(2, "0")}</p>
          <h3 className="heading text-h4 mt-3">{step.title}</h3>
          <p className="mt-3 max-w-[30ch] text-[0.9375rem] leading-relaxed text-mute">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
