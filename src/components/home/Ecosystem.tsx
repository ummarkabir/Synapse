import { EcosystemPanel } from "@/components/ecosystem/EcosystemPanel";
import { RelationshipLegend } from "@/components/ecosystem/RelationshipLegend";
import { Reveal, SplitReveal } from "@/components/motion/Reveal";
import { SectionLabel } from "@/components/ui/SectionLabel";
import type { EcosystemEntry } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

/** Section 05 — The Synapse Ecosystem. */
export function Ecosystem({ entries }: { entries: EcosystemEntry[] }) {
  return (
    <section id="ecosystem" data-theme="light" className="relative py-24 md:py-40" aria-labelledby="ecosystem-title">
      <div className="shell">
        <SectionLabel index="04">The Synapse ecosystem</SectionLabel>
        <div className="grid-editorial mt-6 items-end gap-y-8 md:mt-8">
          <SplitReveal id="ecosystem-title" className="display text-h1 col-span-12 max-w-[11ch] lg:col-span-8">
            Technology with purpose.
          </SplitReveal>
          <Reveal className="col-span-12 lg:col-span-4">
            <p className="text-lead max-w-[28ch] text-mute">An evolving ecosystem of platforms, products and technology initiatives.</p>
          </Reveal>
        </div>

        <div className="grid-editorial mt-16 gap-y-6 md:mt-24">
          {entries.map((entry, i) => (
            <Reveal
              key={entry.slug}
              className={cn(
                "col-span-12",
                i % 2 === 0 ? "md:col-span-7" : "md:col-span-5 md:mt-[18%]",
              )}
            >
              <EcosystemPanel entry={entry} className="h-full" />
            </Reveal>
          ))}
        </div>

        <div className="mt-16 md:mt-24">
          <RelationshipLegend entries={entries} />
        </div>
      </div>
    </section>
  );
}
