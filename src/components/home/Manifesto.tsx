import Link from "next/link";

import { Reveal, ScrubWords } from "@/components/motion/Reveal";
import { Arrow } from "@/components/ui/Arrow";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Pathway } from "@/components/visuals/Pathway";

const connections: [string, string][] = [
  ["an idea", "its execution."],
  ["technology", "humanity."],
  ["what exists", "what could exist."],
];

/** Section 02 — Philosophy: a scroll-driven manifesto. */
export function Manifesto() {
  return (
    <section id="philosophy" data-theme="dark" className="relative scroll-mt-24 pb-28 pt-20 md:pb-44 md:pt-36" aria-labelledby="philosophy-title">
      <div className="shell">
        <SectionLabel index="01">Philosophy</SectionLabel>
        <h2 id="philosophy-title" className="sr-only">
          Philosophy
        </h2>

        <ScrubWords as="p" className="display text-h1 mt-10 max-w-[15ch] md:mt-14">
          Everything begins with a connection.
        </ScrubWords>

        <div className="mt-20 border-t border-line md:mt-32">
          {connections.map(([from, to]) => (
            <Reveal
              key={from}
              as="p"
              className="grid grid-cols-12 items-center gap-x-4 gap-y-3 border-b border-line py-7 md:py-11"
              start="top 92%"
            >
              <span className="label col-span-12 text-mute md:col-span-2">Between</span>
              <span className="heading text-h3 col-span-12 md:col-span-3">{from}</span>
              <Pathway label="and" className="col-span-12 md:col-span-3" />
              <span className="heading text-h3 col-span-12 md:col-span-4 md:text-right">{to}</span>
            </Reveal>
          ))}
        </div>

        <div className="grid-editorial mt-16 gap-y-8 md:mt-24">
          <Reveal className="col-span-12 md:col-span-7 md:col-start-6 lg:col-span-6 lg:col-start-7">
            <p className="heading text-h4 text-fg">
              Synapse brings these connections to life through design, engineering and intelligent innovation.
            </p>
            <Link href="/about" className="group mt-8 inline-flex items-center gap-3 text-mute transition-colors hover:text-fg">
              <span className="link-underline">More about Synapse</span>
              <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
