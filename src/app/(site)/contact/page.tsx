import { ContactForm } from "@/components/contact/ContactForm";
import { Pending } from "@/components/content/Pending";
import { RiseTitle } from "@/components/sections/RiseTitle";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { NeuralField } from "@/components/visuals/NeuralField";
import { getCompany, getContactPage } from "@/lib/content";
import { reviewMode } from "@/lib/env";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Contact",
  description: "Start a conversation with Synapse about a new project, partnership or our ecosystem of platforms.",
  path: "/contact",
});

export default function ContactPage() {
  const content = getContactPage();
  const company = getCompany();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Contact", path: "/contact" }])) }}
      />
      <section data-theme="dark" className="relative isolate overflow-hidden">
        <NeuralField variant="band" seed={5} className="opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
        <div className="shell relative z-10 pb-12 pt-36 md:pb-16 md:pt-48">
          <div className="hero-fade [--d:0.05s]">
            <SectionLabel>Contact</SectionLabel>
          </div>
          <RiseTitle text={content.title} className="text-h1 mt-8 max-w-[14ch] md:mt-10" />
        </div>
      </section>

      <section data-theme="dark" className="pb-24 md:pb-36" aria-label="Enquiry">
        <div className="shell grid-editorial gap-y-16">
          <aside className="col-span-12 lg:col-span-4">
            <div className="flex flex-col gap-12 lg:sticky lg:top-28">
              <p className="text-lead hero-fade max-w-[34ch] text-mute [--d:0.4s]">{content.intro}</p>

              <div>
                <p className="label text-mute">What happens next</p>
                <Pending review={content.review} field="steps">
                  <ol className="mt-5 border-t border-line">
                    {content.steps.map((s, i) => (
                      <li key={s.title} className="grid grid-cols-[2.5rem_1fr] border-b border-line py-5">
                        <span className="label pt-1 tabular-nums text-neural">{String(i + 1).padStart(2, "0")}</span>
                        <span>
                          <span className="block font-medium tracking-[-0.015em]">{s.title}</span>
                          <span className="mt-1 block text-[0.9375rem] text-mute">{s.body}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                </Pending>
              </div>

              {company.contact.email || company.contact.phone || company.contact.location ? (
                <div>
                  <p className="label text-mute">Direct</p>
                  <ul className="mt-4 flex flex-col gap-2">
                    {company.contact.email ? (
                      <li>
                        <a href={`mailto:${company.contact.email}`} className="link-underline text-h4 heading">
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
                  </ul>
                </div>
              ) : (
                reviewMode ? (
                  <Pending review={company.review} field="contact.email">
                    <p className="label px-1 py-2 text-mute">Direct email, phone and location — to be supplied in content/company.json</p>
                  </Pending>
                ) : null
              )}
            </div>
          </aside>

          <div className="col-span-12 lg:col-span-7 lg:col-start-6">
            <Pending review={content.review} field="budgets">
              <ContactForm
                enquiryTypes={content.enquiryTypes}
                projectTypes={content.projectTypes}
                budgets={content.budgets}
                fallbackEmail={company.contact.email}
                turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
              />
            </Pending>
          </div>
        </div>
      </section>
    </>
  );
}
