"use client";

import { useRef, type ElementType, type ReactNode } from "react";

import { gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/motion/gsap";
import { prefersReducedMotion } from "@/lib/motion/hooks";

type RevealProps = {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  /** Seconds before the animation starts once triggered. */
  delay?: number;
  /** Vertical travel in pixels. */
  y?: number;
  /** Animate direct children one after another instead of the block as a whole. */
  stagger?: number;
  /** ScrollTrigger start position. */
  start?: string;
  id?: string;
};

/**
 * Fades and lifts content into place as it enters the viewport.
 * Content is server-rendered and only hidden once JavaScript is confirmed running.
 */
export function Reveal({ as = "div", children, className, delay = 0, y = 36, stagger, start = "top 88%", id }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      if (prefersReducedMotion()) {
        gsap.set(el, { autoAlpha: 1 });
        return;
      }
      const targets = stagger ? Array.from(el.children) : el;
      if (stagger) gsap.set(el, { autoAlpha: 1 });
      gsap.from(targets, {
        autoAlpha: 0,
        y,
        duration: 1.3,
        delay,
        stagger,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start, once: true },
      });
    },
    { scope: ref },
  );

  const Tag = as;
  return (
    <Tag ref={ref} className={className} data-reveal="" id={id}>
      {children}
    </Tag>
  );
}

type SplitRevealProps = {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  delay?: number;
  /** Split into lines (headings) or words (shorter statements). */
  by?: "lines" | "words";
  start?: string;
  stagger?: number;
  id?: string;
};

/**
 * Masked typographic reveal: each line rises from behind its own mask.
 * Re-splits automatically when fonts load or the viewport resizes.
 */
export function SplitReveal({
  as = "h2",
  children,
  className,
  delay = 0,
  by = "lines",
  start = "top 90%",
  stagger,
  id,
}: SplitRevealProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      gsap.set(el, { autoAlpha: 1 });
      if (prefersReducedMotion()) return;

      const split = SplitText.create(el, {
        type: by === "lines" ? "lines" : "words,lines",
        mask: by,
        linesClass: "split-line",
        wordsClass: "split-word",
        autoSplit: true,
        onSplit(self) {
          const targets = by === "lines" ? self.lines : self.words;
          return gsap.from(targets, {
            yPercent: 115,
            duration: 1.35,
            delay,
            stagger: stagger ?? (by === "lines" ? 0.1 : 0.035),
            ease: "expo.out",
            scrollTrigger: { trigger: el, start, once: true },
          });
        },
      });
      return () => split.revert();
    },
    { scope: ref },
  );

  const Tag = as;
  return (
    <Tag ref={ref} className={className} data-reveal="" id={id}>
      {children}
    </Tag>
  );
}

type ScrubWordsProps = {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  start?: string;
  end?: string;
};

/**
 * Words brighten as the reader scrolls through them: progressive disclosure
 * tied to scroll position, without pinning or hijacking the scroll.
 */
export function ScrubWords({ as = "p", children, className, start = "top 82%", end = "bottom 52%" }: ScrubWordsProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      gsap.set(el, { autoAlpha: 1 });
      if (prefersReducedMotion()) return;

      const split = SplitText.create(el, {
        type: "words",
        wordsClass: "split-word",
        autoSplit: true,
        onSplit(self) {
          return gsap.fromTo(
            self.words,
            { opacity: 0.16 },
            {
              opacity: 1,
              ease: "none",
              stagger: 0.08,
              scrollTrigger: { trigger: el, start, end, scrub: 0.6 },
            },
          );
        },
      });
      return () => split.revert();
    },
    { scope: ref },
  );

  const Tag = as;
  return (
    <Tag ref={ref} className={className} data-reveal="">
      {children}
    </Tag>
  );
}

/** Refresh scroll measurements, e.g. after images load. */
export function refreshScroll() {
  ScrollTrigger.refresh();
}
