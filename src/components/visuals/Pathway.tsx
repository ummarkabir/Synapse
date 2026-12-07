"use client";

import { useRef } from "react";

import { gsap, useGSAP } from "@/lib/motion/gsap";
import { prefersReducedMotion } from "@/lib/motion/hooks";
import { cn } from "@/lib/cn";

/**
 * A transmission pathway between two terms: a hairline that draws itself with scroll,
 * terminal nodes at each end, and an impulse that travels across once connected.
 */
export function Pathway({ label, className }: { label?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const line = el.querySelector("[data-line]");
      if (prefersReducedMotion()) {
        el.dataset.connected = "true";
        return;
      }
      gsap.fromTo(
        line,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top 85%",
            end: "top 50%",
            scrub: 0.5,
            onLeave: () => (el.dataset.connected = "true"),
            onEnterBack: () => (el.dataset.connected = "false"),
          },
        },
      );
    },
    { scope: ref },
  );

  return (
    <span ref={ref} className={cn("pathway relative flex items-center", className)} data-connected="false">
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full border border-fg/60" />
      <span aria-hidden="true" className="relative mx-1 h-px flex-1 bg-line">
        <span data-line className="absolute inset-0 origin-left bg-fg/70" />
        <span className="pathway-impulse absolute inset-0">
          <span className="absolute -top-[3px] left-0 h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-neural shadow-[0_0_12px_2px_rgb(183_250_116/0.5)]" />
        </span>
      </span>
      {label ? <span className="label relative px-2 text-mute">{label}</span> : null}
      {label ? <span aria-hidden="true" className="h-px flex-1 bg-line" /> : null}
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-fg" />
    </span>
  );
}
