"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { SynapseMark } from "@/components/brand/Logo";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";
import { prefersReducedMotion } from "@/lib/motion/hooks";

import { useLenis } from "./SmoothScroll";

type PageTransitionProps = {
  children: ReactNode;
  /** Human-readable names for routes, shown while the transition plays. */
  labels: Record<string, string>;
};

const COVER = "inset(100% 0% 0% 0%)";
const FULL = "inset(0% 0% 0% 0%)";
const UNCOVER = "inset(0% 0% 100% 0%)";

/**
 * Cinematic page transitions for internal navigation.
 *
 * A carbon panel rises over the page, a single impulse crosses it, and the new page is
 * revealed from beneath. The whole sequence is under a second, never blocks modified
 * clicks (new tab, etc.), and is skipped entirely for reduced-motion users.
 */
export function PageTransition({ children, labels }: PageTransitionProps) {
  const router = useRouter();
  const pathname = usePathname();
  const lenis = useLenis();
  const overlayRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const pendingRef = useRef<string | null>(null);
  const fallbackRef = useRef<number>(0);
  const [label, setLabel] = useState("");
  const revealRef = useRef<() => void>(() => {});

  // Intercept internal link clicks (capture phase, before Next's Link handler).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (prefersReducedMotion()) return;
      const anchor = (e.target as Element | null)?.closest?.("a");
      if (!anchor || !anchor.href) return;
      if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      if (anchor.dataset.transition === "off") return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname.startsWith("/api")) return;
      if (url.pathname === window.location.pathname) return; // same page: anchors and filters behave natively
      if (pendingRef.current) {
        e.preventDefault();
        return;
      }

      e.preventDefault();
      const href = url.pathname + url.search + url.hash;
      pendingRef.current = url.pathname;
      setLabel(labels[url.pathname] ?? "");
      router.prefetch(href);

      const overlay = overlayRef.current;
      if (!overlay) {
        router.push(href);
        return;
      }

      gsap.killTweensOf([overlay, lineRef.current]);
      gsap.set(overlay, { clipPath: COVER, visibility: "visible" });
      gsap.set(lineRef.current, { scaleX: 0 });
      gsap
        .timeline()
        .to(overlay, { clipPath: FULL, duration: 0.6, ease: "power4.inOut" })
        .to(lineRef.current, { scaleX: 1, duration: 0.55, ease: "power3.inOut" }, 0.25)
        .add(() => router.push(href, { scroll: false }), 0.6);

      // Safety net: never leave the overlay up if navigation stalls.
      window.clearTimeout(fallbackRef.current);
      fallbackRef.current = window.setTimeout(() => reveal(), 6000);
    };

    const reveal = () => {
      const overlay = overlayRef.current;
      pendingRef.current = null;
      window.clearTimeout(fallbackRef.current);
      if (!overlay) return;
      gsap.to(overlay, {
        clipPath: UNCOVER,
        duration: 0.8,
        ease: "power4.inOut",
        delay: 0.08,
        onComplete: () => {
          gsap.set(overlay, { clipPath: COVER, visibility: "hidden" });
        },
      });
    };

    revealRef.current = reveal;
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router, labels]);

  // New route rendered: reset scroll, re-measure triggers, then uncover.
  useEffect(() => {
    if (!pendingRef.current) return;
    const hash = window.location.hash;
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);

    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      if (hash) {
        const target = document.getElementById(decodeURIComponent(hash.slice(1)));
        target?.scrollIntoView();
      }
      const main = document.getElementById("main");
      main?.focus({ preventScroll: true });
      revealRef.current();
    });
  }, [pathname, lenis]);

  return (
    <>
      {children}
      <div
        ref={overlayRef}
        data-page-transition=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[70] flex flex-col justify-between bg-carbon p-[clamp(1.25rem,4.2vw,3.75rem)] text-offwhite"
        style={{ clipPath: COVER, visibility: "hidden" }}
      >
        <div className="pt-20 text-[1.5rem]">
          <SynapseMark />
        </div>
        <div className="flex flex-col gap-6">
          <span className="relative block h-px w-full overflow-hidden bg-offwhite/15">
            <span ref={lineRef} className="absolute inset-0 origin-left bg-neural" />
          </span>
          <div className="flex items-end justify-between gap-6">
            <span className="display text-h2">{label}</span>
            <span className="label text-mute-dark">Synapse</span>
          </div>
        </div>
      </div>
    </>
  );
}
