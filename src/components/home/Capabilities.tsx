import { Pending } from "@/components/content/Pending";
import { Reveal, SplitReveal } from "@/components/motion/Reveal";
import { SectionLabel } from "@/components/ui/SectionLabel";
import type { CapabilitiesFile } from "@/lib/content/schema";

import { CapabilitiesAccordion } from "./CapabilitiesAccordion";

/** Section 04 — Capabilities. */
export function Capabilities({ data }: { data: CapabilitiesFile }) {
  return (
    <section id="capabilities" data-theme="dark" className="relative py-24 md:py-40" aria-labelledby="capabilities-title">
      <div className="shell">
        <SectionLabel index="03">Capabilities</SectionLabel>
        <div className="grid-editorial mt-6 items-end gap-y-8 md:mt-8">
          <SplitReveal id="capabilities-title" className="display text-h1 col-span-12 max-w-[12ch] lg:col-span-8">
            Built for what comes next.
          </SplitReveal>
          <Reveal className="col-span-12 lg:col-span-4">
            <p className="text-lead max-w-[30ch] text-mute">{data.intro}</p>
          </Reveal>
        </div>
        <Pending review={data.review} field="capabilities">
          <CapabilitiesAccordion capabilities={data.capabilities} />
        </Pending>
      </div>
    </section>
  );
}
