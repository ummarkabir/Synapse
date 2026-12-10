"use client";

import Link from "next/link";
import { useRef, type CSSProperties, type ReactNode } from "react";

import { gsap, ScrollTrigger, useGSAP } from "@/lib/motion/gsap";
import { isFinePointer, prefersReducedMotion } from "@/lib/motion/hooks";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";

type StageMotionProps = {
  /**
   * Optional link target. The stage is a large pointer/touch shortcut that duplicates the
   * project's title link, so it is kept out of the tab order and accessibility tree.
   */
  href?: string;
  background: string;
  children: ReactNode;
  className?: string;
  /** Clip-path reveal tied to scroll (exhibits); off for page heroes. */
  reveal?: boolean;
  cursorLabel?: string;
  /** No scroll-linked movement (e.g. the admin preview); the art is drawn straight away. */
  still?: boolean;
};

/**
 * The exhibition stage: a scroll-revealed surface with layered device previews.
 * On desktop a "View case study" marker follows the pointer inside the stage;
 * on touch devices the same call to action is always visible.
 */
export function StageMotion({ href, background, children, className, reveal = true, cursorLabel = "View case study", still = false }: StageMotionProps) {
  const ref = useRef<HTMLAnchorElement & HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;

      const play = () => el.setAttribute("data-art-play", "on");
      ScrollTrigger.create({ trigger: el, start: "top 75%", once: true, onEnter: play });

      if (still || prefersReducedMotion()) {
        play();
        return;
      }

      if (reveal) {
        gsap.fromTo(
          el,
          { clipPath: "inset(7% 6% 7% 6% round 1.25rem)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 1.25rem)",
            ease: "none",
            scrollTrigger: { trigger: el, start: "top bottom", end: "top 25%", scrub: 0.6 },
          },
        );
      }
      const desktop = el.querySelector("[data-stage-desktop]");
      const phone = el.querySelector("[data-stage-phone]");
      if (desktop)
        gsap.fromTo(desktop, { y: 70 }, { y: -30, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
      if (phone)
        gsap.fromTo(phone, { y: 150 }, { y: -90, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });

      // Pointer-following marker (desktop only).
      const cursor = cursorRef.current;
      if (!cursor || !href || !isFinePointer()) return;
      gsap.set(cursor, { xPercent: -50, yPercent: -50, scale: 0.4, autoAlpha: 0 });
      const xTo = gsap.quickTo(cursor, "x", { duration: 0.6, ease: "expo.out" });
      const yTo = gsap.quickTo(cursor, "y", { duration: 0.6, ease: "expo.out" });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        xTo(e.clientX - r.left);
        yTo(e.clientY - r.top);
      };
      const enter = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        gsap.set(cursor, { x: e.clientX - r.left, y: e.clientY - r.top });
        gsap.to(cursor, { scale: 1, autoAlpha: 1, duration: 0.5, ease: "expo.out" });
      };
      const leave = () => gsap.to(cursor, { scale: 0.4, autoAlpha: 0, duration: 0.4, ease: "expo.out" });
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointerleave", leave);
      };
    },
    { scope: ref },
  );

  const style: CSSProperties = { backgroundColor: background };
  const classes = cn(
    "group/stage relative block overflow-hidden rounded-[var(--radius-stage)] text-offwhite",
    href && "cursor-pointer md:cursor-none",
    className,
  );

  const inner = (
    <>
      {children}
      {href ? (
        <>
          {/* Desktop pointer marker */}
          <span
            ref={cursorRef}
            aria-hidden="true"
            className="label pointer-events-none invisible absolute left-0 top-0 z-20 hidden h-28 w-28 items-center justify-center rounded-full bg-neural text-center text-[0.625rem] leading-tight text-carbon opacity-0 [@media(hover:hover)_and_(pointer:fine)]:flex"
          >
            {cursorLabel}
          </span>
          {/* Touch affordance */}
          <span
            aria-hidden="true"
            className="label absolute bottom-4 left-4 z-20 inline-flex items-center gap-2 rounded-full bg-neural px-3.5 py-2 text-carbon md:bottom-6 md:left-6 [@media(hover:hover)_and_(pointer:fine)]:opacity-0"
          >
            {cursorLabel} →
          </span>
        </>
      ) : null}
    </>
  );

  if (!href) {
    return (
      <div ref={ref} className={classes} style={style} data-theme="dark" data-art-play="">
        {inner}
      </div>
    );
  }

  return (
    <Link
      ref={ref}
      href={href}
      tabIndex={-1}
      aria-hidden="true"
      className={classes}
      style={style}
      data-theme="dark"
      data-art-play=""
      onClick={() => track("case_study_open", { from: "stage", href })}
    >
      {inner}
    </Link>
  );
}
