import { Parallax } from "@/components/motion/Parallax";
import { ButtonLink } from "@/components/ui/Button";
import { NeuralField } from "@/components/visuals/NeuralField";
import type { Company } from "@/lib/content/schema";

/**
 * Section 01 — Hero.
 * The headline animates with CSS from first paint (no JavaScript needed, so it never
 * delays the largest contentful paint); the neural field is layered behind it.
 */
export function Hero({ company }: { company: Company }) {
  return (
    <section data-theme="dark" className="relative isolate min-h-[100svh] overflow-hidden" aria-labelledby="hero-title">
      <NeuralField variant="hero" scrollFade className="hero-fade [--d:0.2s]" />

      {/* Soft vignette keeps the headline legible over the network */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_100%,rgb(16_17_16/0.92)_0%,rgb(16_17_16/0.55)_42%,transparent_70%)]"
      />

      <div className="shell relative z-10 flex min-h-[100svh] flex-col justify-between pb-6 pt-24 md:pb-10 md:pt-32">
        <div className="hero-fade flex items-start justify-between gap-8 [--d:0.55s]">
          <p className="label max-w-[26ch] text-mute">{company.descriptor}</p>
          <p className="label hidden max-w-[24ch] text-right text-mute md:block">{company.secondaryTagline}</p>
        </div>

        <Parallax speed={-0.14} start="top top" end="bottom top">
          <h1 id="hero-title" className="display text-display mt-[28vh] md:mt-0">
            <span className="hero-line block">
              <span style={{ ["--i" as string]: 0 }}>Intelligence</span>
            </span>
            <span className="hero-line block pl-[0.62em] md:pl-[1.3em]">
              <span style={{ ["--i" as string]: 1 }}>by design.</span>
            </span>
          </h1>

          <div className="grid-editorial mt-8 items-end gap-y-8 md:mt-12">
            <p className="hero-fade text-lead col-span-12 max-w-[30ch] text-fg/85 [--d:0.85s] md:col-span-6 lg:col-span-4">
              {company.summary}
            </p>
            <div className="hero-fade col-span-12 flex items-end justify-between gap-6 [--d:1s] md:col-span-6 md:col-start-7 lg:col-span-5 lg:col-start-8">
              <ButtonLink href="/work" size="lg">
                Explore our work
              </ButtonLink>
              <a
                href="#philosophy"
                className="group/scroll flex flex-col items-center gap-3 text-mute transition-colors hover:text-fg"
                aria-label="Scroll to the next section"
                data-transition="off"
              >
                <span className="label">Scroll</span>
                <span aria-hidden="true" className="relative block h-14 w-px overflow-hidden bg-offwhite/15">
                  <span className="scroll-cue absolute left-0 top-0 h-5 w-px bg-neural" />
                </span>
              </a>
            </div>
          </div>
        </Parallax>
      </div>
    </section>
  );
}
