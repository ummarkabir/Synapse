"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { Wordmark } from "@/components/brand/Logo";
import { useLenis } from "@/components/motion/SmoothScroll";
import { Arrow } from "@/components/ui/Arrow";
import { cn } from "@/lib/cn";

type NavItem = { label: string; href: string };

type NavProps = {
  items: NavItem[];
  cta: NavItem;
  secondaryTagline: string;
};

/** Routes that belong to a primary section without sharing its path prefix. */
const SECTION_ALIASES: Record<string, string[]> = {
  "/solutions": ["/ecosystem"],
};

function isActive(pathname: string, href: string) {
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  return (SECTION_ALIASES[href] ?? []).some((alias) => pathname.startsWith(alias));
}

/**
 * Floating navigation.
 * - Reads the surface beneath it (data-theme) and adapts its contrast.
 * - Compacts once the page is scrolled, but never hides.
 * - Collapses to a compact rounded control on small screens that expands in place.
 */
export function Nav({ items, cta, secondaryTagline }: NavProps) {
  const pathname = usePathname();
  const lenis = useLenis();
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [indicator, setIndicator] = useState<{ x: number; w: number; visible: boolean }>({ x: 0, w: 0, visible: false });

  /* ---------------------------------------------------------------- */
  /* Adaptive contrast: sample the surface under the navigation       */
  /* ---------------------------------------------------------------- */
  useEffect(() => {
    let frame = 0;
    const sample = () => {
      frame = 0;
      const nav = navRef.current;
      if (!nav) return;
      const rect = nav.getBoundingClientRect();
      const y = rect.top + Math.min(rect.height, 64) / 2;
      const x = window.innerWidth / 2;
      const stack = document.elementsFromPoint(x, y);
      const surface = stack.find((el) => !el.closest("[data-nav-root]"))?.closest<HTMLElement>("[data-theme]");
      const next = surface?.dataset.theme === "light" ? "light" : "dark";
      setTheme((prev) => (prev === next ? prev : next));
      setScrolled(window.scrollY > 24);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(sample);
    };
    sample();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    // Re-sample after route transitions settle.
    const timeout = window.setTimeout(sample, 700);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      window.clearTimeout(timeout);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pathname]);

  /* ---------------------------------------------------------------- */
  /* Sliding hover indicator                                          */
  /* ---------------------------------------------------------------- */
  const moveIndicatorTo = useCallback((el: HTMLElement | null) => {
    const list = listRef.current;
    if (!list || !el) {
      setIndicator((s) => ({ ...s, visible: false }));
      return;
    }
    const l = list.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setIndicator({ x: r.left - l.left, w: r.width, visible: true });
  }, []);

  const resetIndicator = useCallback(() => {
    setIndicator((s) => ({ ...s, visible: false }));
  }, []);

  /* ---------------------------------------------------------------- */
  /* Mobile menu: close on navigation, Escape, and lock scrolling     */
  /* ---------------------------------------------------------------- */
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    lenis?.stop();
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !navRef.current) return;
      // Keep focus inside the open menu.
      const focusables = Array.from(
        navRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ).filter((el) => el.offsetParent !== null);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      lenis?.start();
      root.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, lenis]);

  // Close the mobile menu if the viewport grows to desktop.
  useLayoutEffect(() => {
    const mql = window.matchMedia("(min-width: 768px)");
    const onChange = () => mql.matches && setOpen(false);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const isLight = theme === "light" && !open;

  return (
    <header data-nav-root className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 md:px-6 md:pt-5">
      <nav
        ref={navRef}
        aria-label="Primary"
        data-state={open ? "open" : "closed"}
        className={cn(
          "pointer-events-auto relative w-full overflow-hidden rounded-[28px] border backdrop-blur-xl backdrop-saturate-150",
          "transition-[background-color,border-color,color,max-width,box-shadow] duration-500 ease-[var(--ease-expo)]",
          "max-w-[30rem] md:w-auto md:max-w-none",
          isLight
            ? "border-carbon/10 bg-offwhite/75 text-carbon shadow-[0_1px_0_rgb(16_17_16/0.04),0_12px_32px_-16px_rgb(16_17_16/0.18)]"
            : "border-offwhite/12 bg-carbon/70 text-offwhite shadow-[0_12px_40px_-18px_rgb(0_0_0/0.6)]",
          open && "max-w-[34rem] bg-carbon/95",
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between gap-6 pl-5 pr-1.5 transition-[height] duration-500 ease-[var(--ease-expo)] md:gap-10 md:pl-6",
            scrolled ? "h-[3.25rem]" : "h-14",
          )}
        >
          <Link
            href="/"
            className="flex h-11 shrink-0 items-center rounded-sm text-[1.1875rem] leading-none"
            aria-label="Synapse, home"
            aria-current={pathname === "/" ? "page" : undefined}
          >
            <Wordmark animated />
          </Link>

          {/* Desktop links */}
          <ul ref={listRef} className="relative hidden items-center md:flex" onMouseLeave={resetIndicator}>
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-1/2 h-9 rounded-full transition-[transform,width,opacity] duration-500 ease-[var(--ease-expo)]",
                isLight ? "bg-carbon/[0.07]" : "bg-offwhite/[0.09]",
                indicator.visible ? "opacity-100" : "opacity-0",
              )}
              style={{ width: indicator.w, transform: `translate(${indicator.x}px, -50%)`, left: 0 }}
            />
            {items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onMouseEnter={(e) => moveIndicatorTo(e.currentTarget)}
                    onFocus={(e) => moveIndicatorTo(e.currentTarget)}
                    onBlur={resetIndicator}
                    className={cn(
                      "relative z-10 flex h-9 items-center gap-2 rounded-full px-4 text-[0.9375rem] tracking-[-0.015em] transition-opacity duration-300",
                      active ? "opacity-100" : "opacity-70 hover:opacity-100",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-[5px] w-[5px] rounded-full bg-neural transition-[transform,opacity] duration-500 ease-[var(--ease-expo)]",
                        isLight && "bg-carbon shadow-[0_0_0_2px_var(--color-neural)]",
                        active ? "scale-100 opacity-100" : "-ml-[13px] scale-0 opacity-0",
                      )}
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-1.5">
            <Link
              href={cta.href}
              aria-current={isActive(pathname, cta.href) ? "page" : undefined}
              className="group/cta relative hidden h-11 items-center gap-2 overflow-hidden rounded-full bg-neural px-5 text-[0.9375rem] font-medium tracking-[-0.015em] text-carbon md:inline-flex"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 translate-y-[101%] rounded-[inherit] bg-carbon transition-transform duration-500 ease-[var(--ease-expo)] group-hover/cta:translate-y-0"
              />
              <span className="relative z-10 transition-colors duration-500 group-hover/cta:text-neural">{cta.label}</span>
              <Arrow className="relative z-10 transition-colors duration-500 group-hover/cta:text-neural" />
            </Link>

            {/* Mobile toggle */}
            <button
              ref={toggleRef}
              type="button"
              className={cn(
                "relative flex h-11 items-center gap-2.5 rounded-full px-4 text-[0.9375rem] font-medium tracking-[-0.015em] md:hidden",
                isLight ? "bg-carbon text-offwhite" : "bg-offwhite/10 text-offwhite",
                open && "bg-neural text-carbon",
              )}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((o) => !o)}
            >
              <span>{open ? "Close" : "Menu"}</span>
              <span aria-hidden="true" className="relative block h-2.5 w-4">
                <span
                  className={cn(
                    "absolute left-0 top-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-[var(--ease-expo)]",
                    open && "translate-y-[4.25px] rotate-45",
                  )}
                />
                <span
                  className={cn(
                    "absolute bottom-0 left-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-[var(--ease-expo)]",
                    open && "-translate-y-[4.25px] -rotate-45",
                  )}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Mobile panel — expands in place */}
        <div
          id={panelId}
          className={cn(
            "grid transition-[grid-template-rows,visibility] duration-700 ease-[var(--ease-expo)] md:hidden",
            open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]",
          )}
          inert={!open}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="px-5 pb-5 pt-6">
              <ul className="flex flex-col">
                {[{ label: "Home", href: "/" }, ...items].map((item, i) => {
                  const active = item.href === "/" ? pathname === "/" : isActive(pathname, item.href);
                  return (
                    <li
                      key={item.href}
                      className={cn(
                        "border-t border-offwhite/10 transition-[transform,opacity] duration-700 ease-[var(--ease-expo)]",
                        open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
                      )}
                      style={{ transitionDelay: open ? `${80 + i * 55}ms` : "0ms" }}
                    >
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className="flex items-center justify-between py-3.5 text-[2rem] font-medium leading-none tracking-[-0.045em]"
                      >
                        <span>{item.label}</span>
                        {active ? <span aria-hidden="true" className="h-2 w-2 rounded-full bg-neural" /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div
                className={cn(
                  "mt-5 flex flex-col gap-4 transition-[transform,opacity] duration-700 ease-[var(--ease-expo)]",
                  open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
                )}
                style={{ transitionDelay: open ? "320ms" : "0ms" }}
              >
                <Link
                  href={cta.href}
                  className="flex h-14 items-center justify-between rounded-full bg-neural px-6 text-base font-medium text-carbon"
                >
                  {cta.label}
                  <Arrow />
                </Link>
                <p className="label text-mute-dark">{secondaryTagline}</p>
              </div>
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
}
