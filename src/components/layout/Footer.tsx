import Link from "next/link";

import { SplitReveal } from "@/components/motion/Reveal";
import { Arrow } from "@/components/ui/Arrow";
import { ButtonLink } from "@/components/ui/Button";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { NeuralField } from "@/components/visuals/NeuralField";
import { getCompany, getSite } from "@/lib/content";

import { BackToTop } from "./BackToTop";
import { FooterCta } from "./FooterCta";
import { GiantWordmark } from "./GiantWordmark";

/**
 * Closing & contact. The conclusion of every page's narrative: a final call to action,
 * an editorial index, and the oversized wordmark.
 */
export function Footer() {
  const company = getCompany();
  const site = getSite();
  const year = new Date().getFullYear();
  const pages = [{ label: "Home", href: "/" }, ...site.navigation, { label: "Contact", href: "/contact" }];

  return (
    <footer data-theme="dark" className="relative overflow-hidden">
      <FooterCta>
        <section className="shell pt-24 md:pt-40" aria-labelledby="closing-title">
          <SectionLabel>What&rsquo;s next</SectionLabel>
          <SplitReveal id="closing-title" className="display text-display mt-8 md:mt-10">
            Let&rsquo;s build what&rsquo;s next.
          </SplitReveal>
          <div className="grid-editorial mt-12 items-end gap-y-10 md:mt-16">
            <p className="text-lead col-span-12 max-w-[32ch] text-mute md:col-span-5">
              Whether you have a defined brief or the first outline of an idea, we would like to hear about it.
            </p>
            <div className="col-span-12 flex flex-wrap items-center gap-x-8 gap-y-5 md:col-span-7 md:justify-end">
              <ButtonLink href="/contact" size="lg">
                Start a conversation
              </ButtonLink>
              <Link href="/contact?enquiry=new-project" className="group inline-flex items-center gap-3 font-medium tracking-[-0.015em]">
                <span className="link-underline">Project enquiry</span>
                <Arrow className="transition-transform duration-500 group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </section>
      </FooterCta>

      <div className="shell mt-24 md:mt-36">
        <div className="grid-editorial gap-y-10 border-t border-line pt-10">
          <nav aria-label="Footer" className="col-span-6 md:col-span-3">
            <p className="label text-mute">Index</p>
            <ul className="mt-4 flex flex-col gap-1.5">
              {pages.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} className="link-underline text-[0.9375rem]">
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="col-span-6 md:col-span-3">
            <p className="label text-mute">Contact</p>
            <ul className="mt-4 flex flex-col gap-1.5 text-[0.9375rem]">
              {company.contact.email ? (
                <li>
                  <a href={`mailto:${company.contact.email}`} className="link-underline">
                    {company.contact.email}
                  </a>
                </li>
              ) : null}
              {company.contact.phone ? (
                <li>
                  <a href={`tel:${company.contact.phone.replace(/\s+/g, "")}`} className="link-underline">
                    {company.contact.phone}
                  </a>
                </li>
              ) : null}
              {company.contact.location ? <li className="text-mute">{company.contact.location}</li> : null}
              <li>
                <Link href="/contact" className="link-underline">
                  Enquiry form
                </Link>
              </li>
            </ul>
          </div>

          {company.social.length ? (
            <div className="col-span-6 md:col-span-3">
              <p className="label text-mute">Elsewhere</p>
              <ul className="mt-4 flex flex-col gap-1.5 text-[0.9375rem]">
                {company.social.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="link-underline">
                      {s.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="col-span-6 md:col-span-3">
              <p className="label text-mute">Synapse</p>
              <p className="mt-4 max-w-[24ch] text-[0.9375rem] text-mute">{company.descriptor}</p>
            </div>
          )}

          <div className="col-span-6 md:col-span-3">
            <p className="label text-mute">Legal</p>
            <ul className="mt-4 flex flex-col gap-1.5 text-[0.9375rem]">
              <li>
                <Link href="/privacy" className="link-underline">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="link-underline">
                  Terms of Use
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="relative mt-16 md:mt-24">
        <NeuralField variant="band" seed={21} className="opacity-70" />
        <GiantWordmark />
      </div>

      <div className="shell relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-line py-6">
        <p className="label text-mute">
          © {year} {company.legal.entityName ?? company.name}
        </p>
        <p className="label hidden text-mute md:block">{company.tagline}</p>
        <BackToTop />
      </div>
    </footer>
  );
}
