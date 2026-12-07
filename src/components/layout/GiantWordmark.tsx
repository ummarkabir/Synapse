"use client";

import { useRef } from "react";

import { gsap, SplitText, useGSAP } from "@/lib/motion/gsap";
import { prefersReducedMotion } from "@/lib/motion/hooks";

/** Oversized closing wordmark; letters rise into place as the footer arrives. */
export function GiantWordmark({ text = "Synapse" }: { text?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const split = SplitText.create(el, { type: "chars", charsClass: "inline-block will-change-transform" });
      gsap.fromTo(
        split.chars,
        { yPercent: 65 },
        {
          yPercent: 0,
          ease: "none",
          stagger: 0.04,
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom bottom", scrub: 0.6 },
        },
      );
      return () => split.revert();
    },
    { scope: ref },
  );
  return (
    <p
      ref={ref}
      aria-hidden="true"
      className="display pointer-events-none relative z-10 select-none overflow-hidden whitespace-nowrap text-center text-[23.4vw] leading-[0.78] tracking-[-0.065em]"
    >
      {text}
    </p>
  );
}
