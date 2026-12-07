"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { Arrow } from "@/components/ui/Arrow";
import { CapabilityGlyph } from "@/components/visuals/CapabilityGlyph";
import type { Capability } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

/**
 * Numbered, expandable capability index with a sticky diagram that redraws for the
 * active discipline. Built on native buttons with aria-expanded/aria-controls.
 */
const noopSubscribe = () => () => {};

export function CapabilitiesAccordion({ capabilities }: { capabilities: Capability[] }) {
  const [open, setOpen] = useState<number>(0);
  // Closed panels only become inert once hydrated; without JavaScript every panel stays
  // readable (see the html:not(.js) rule in globals.css).
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [active, setActive] = useState<number>(0);
  const current = capabilities[active] ?? capabilities[0]!;

  const toggle = (i: number) => {
    setOpen((o) => (o === i ? -1 : i));
    setActive(i);
  };

  return (
    <div className="grid-editorial mt-16 md:mt-24">
      <div className="col-span-12 border-b border-line lg:col-span-7">
        {capabilities.map((c, i) => {
          const isOpen = open === i;
          return (
            <div key={c.id} className="border-t border-line">
              <h3>
                <button
                  type="button"
                  id={`cap-btn-${c.id}`}
                  aria-expanded={isOpen}
                  aria-controls={`cap-panel-${c.id}`}
                  onClick={() => toggle(i)}
                  className="group flex w-full items-baseline gap-5 py-6 text-left md:gap-10 md:py-9"
                >
                  <span className={cn("label w-6 shrink-0 tabular-nums transition-colors", isOpen ? "text-neural" : "text-mute")}>
                    {c.number}
                  </span>
                  <span
                    className={cn(
                      "heading text-h3 flex-1 transition-[opacity,transform] duration-700 ease-[var(--ease-expo)]",
                      isOpen ? "translate-x-0 opacity-100" : "opacity-55 group-hover:translate-x-2 group-hover:opacity-100",
                    )}
                  >
                    {c.title}
                  </span>
                  <span aria-hidden="true" className="relative mt-2 h-4 w-4 shrink-0 self-center">
                    <span className="absolute left-0 top-1/2 h-px w-full bg-current" />
                    <span
                      className={cn(
                        "absolute left-1/2 top-0 h-full w-px bg-current transition-transform duration-500 ease-[var(--ease-expo)]",
                        isOpen && "scale-y-0",
                      )}
                    />
                  </span>
                </button>
              </h3>
              <div
                id={`cap-panel-${c.id}`}
                role="region"
                aria-labelledby={`cap-btn-${c.id}`}
                inert={hydrated ? !isOpen : undefined}
                data-accordion-panel=""
                className={cn(
                  "grid transition-[grid-template-rows] duration-700 ease-[var(--ease-expo)]",
                  isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <div className="min-h-0 overflow-hidden">
                  <div
                    data-accordion-body=""
                    className={cn(
                      "grid gap-8 pb-10 pl-11 transition-opacity duration-700 md:grid-cols-2 md:pl-16",
                      isOpen ? "opacity-100" : "opacity-0",
                    )}
                  >
                    <div className="flex flex-col gap-6">
                      <p className="text-lead text-fg/90">{c.summary}</p>
                      <Link
                        href={`/solutions#${c.id}`}
                        className="group/link inline-flex items-center gap-3 self-start text-[0.9375rem] font-medium text-fg"
                      >
                        <span className="link-underline">See it in detail</span>
                        <span className="sr-only">: {c.title}</span>
                        <Arrow className="transition-transform duration-500 group-hover/link:translate-x-1" />
                      </Link>
                    </div>
                    <ul className="flex flex-col">
                      {c.services.map((s) => (
                        <li key={s.title} className="flex items-center gap-3 border-t border-line py-3 text-[0.9375rem] text-mute first:border-t-0 first:pt-0">
                          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-fg/50" />
                          {s.title}
                        </li>
                      ))}
                    </ul>
                    <div className="aspect-square max-w-[16rem] text-fg md:hidden" aria-hidden="true">
                      {isOpen ? <CapabilityGlyph kind={c.glyph} /> : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="col-span-4 col-start-9 hidden lg:block" aria-hidden="true">
        <div className="sticky top-32">
          <div className="relative aspect-square w-full text-fg">
            <CapabilityGlyph key={current.id} kind={current.glyph} />
          </div>
          <p className="label mt-6 flex justify-between text-mute">
            <span className="tabular-nums text-fg">{current.number}</span>
            <span>{current.title}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
