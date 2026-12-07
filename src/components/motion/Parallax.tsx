"use client";

import { useRef, type ReactNode } from "react";

import { gsap, useGSAP } from "@/lib/motion/gsap";
import { prefersReducedMotion } from "@/lib/motion/hooks";

type ParallaxProps = {
  children: ReactNode;
  className?: string;
  /** Fraction of the viewport height to travel across the scroll range (negative moves up). */
  speed?: number;
  start?: string;
  end?: string;
  /** Fade out across the range. */
  fade?: boolean;
};

/** Scroll-linked drift for layered depth. Disabled for reduced motion. */
export function Parallax({ children, className, speed = -0.12, start = "top bottom", end = "bottom top", fade }: ParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      gsap.to(el, {
        y: () => speed * window.innerHeight,
        ...(fade ? { opacity: 0 } : {}),
        ease: "none",
        scrollTrigger: { trigger: el, start, end, scrub: true, invalidateOnRefresh: true },
      });
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
