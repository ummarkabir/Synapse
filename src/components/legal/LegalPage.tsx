import type { ReactNode } from "react";

import { RiseTitle } from "@/components/sections/RiseTitle";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { reviewMode } from "@/lib/env";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Long-form legal document: sticky contents list and readable measure. */
export function LegalPage({ label, title, updated, sections }: { label: string; title: string; updated: string; sections: LegalSection[] }) {
  const date = new Date(`${updated}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <>
      <section data-theme="dark" className="relative">
        <div className="shell pb-16 pt-36 md:pb-24 md:pt-48">
          <div className="hero-fade [--d:0.05s]">
            <SectionLabel>{label}</SectionLabel>
          </div>
          <RiseTitle text={title} className="text-h1 mt-8" />
          <p className="label hero-fade mt-10 text-mute [--d:0.4s]">Last updated {date}</p>
          {reviewMode ? (
            <p className="review-flag label mt-6 inline-block px-3 py-2 text-mute">
              Draft for legal review — company details and retention periods must be confirmed before publication
            </p>
          ) : null}
        </div>
      </section>
      <section data-theme="light" className="py-20 md:py-28">
        <div className="shell grid-editorial gap-y-12">
          <nav aria-label="Contents" className="col-span-12 lg:col-span-3">
            <div className="lg:sticky lg:top-28">
              <p className="label text-mute">Contents</p>
              <ol className="mt-5 flex flex-col gap-2 text-[0.9375rem]">
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="group flex gap-3 text-mute transition-colors hover:text-fg">
                      <span className="label pt-[0.2em] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                      <span>{s.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
          <article className="legal col-span-12 lg:col-span-7 lg:col-start-5">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-28 border-t border-line pb-12 pt-8 first:border-t-0 first:pt-0">
                <h2 className="heading text-h4 flex gap-4">
                  <span className="label pt-[0.55em] tabular-nums text-mute">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </h2>
                <div className="mt-5 flex flex-col gap-4 text-[1rem] leading-relaxed text-fg/85">{s.body}</div>
              </section>
            ))}
          </article>
        </div>
      </section>
    </>
  );
}
