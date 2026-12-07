"use client";

import { useEffect, useState, type ReactNode } from "react";

import { ScrollTrigger } from "@/lib/motion/gsap";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";

type Filter = { key: string; label: string; count: number };

/**
 * Category filter for the portfolio. Projects are server-rendered; the filter only
 * toggles visibility, keeps the choice in the URL (?category=) and announces results.
 */
export function WorkFilter({ filters, total, children }: { filters: Filter[]; total: number; children: ReactNode }) {
  const [active, setActive] = useState("all");

  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("category");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from the URL once on mount
    if (c && filters.some((f) => f.key === c)) setActive(c);
  }, [filters]);

  const select = (key: string) => {
    setActive(key);
    const url = new URL(window.location.href);
    if (key === "all") url.searchParams.delete("category");
    else url.searchParams.set("category", key);
    window.history.replaceState(window.history.state, "", url);
    requestAnimationFrame(() => ScrollTrigger.refresh());
    track("work_filter", { category: key });
  };

  const options: Filter[] = [{ key: "all", label: "All", count: total }, ...filters];
  const showing = options.find((o) => o.key === active)?.count ?? total;

  // Visibility rules for each filter key (projects carry data-filters="a b c").
  const css = filters
    .map((f) => `[data-active-filter="${f.key}"] [data-filters]:not([data-filters~="${f.key}"]){display:none}`)
    .join("");

  return (
    <>
      <style>{css}</style>
      <div className="shell flex flex-wrap items-end justify-between gap-6">
        <div role="group" aria-label="Filter projects by category" className="flex flex-wrap items-baseline gap-x-6 gap-y-3">
          {options.map((o) => {
            const isActive = active === o.key;
            return (
              <button
                key={o.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => select(o.key)}
                className={cn(
                  "group inline-flex items-baseline gap-1.5 text-[1.0625rem] font-medium tracking-[-0.02em] transition-colors md:text-[1.25rem]",
                  isActive ? "text-fg" : "text-mute hover:text-fg",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("node-dot mr-1 self-center transition-transform duration-500", isActive ? "scale-100" : "scale-0")}
                />
                {o.label}
                <sup className="label tabular-nums text-mute">{String(o.count).padStart(2, "0")}</sup>
              </button>
            );
          })}
        </div>
        <p className="label text-mute" aria-live="polite">
          Showing {showing} of {total} {total === 1 ? "project" : "projects"}
        </p>
      </div>
      <div data-active-filter={active} className="mt-14 flex flex-col gap-24 md:mt-20 md:gap-36">
        {children}
      </div>
    </>
  );
}
