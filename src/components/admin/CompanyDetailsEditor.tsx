"use client";

import { flushSync } from "react-dom";

import { saveCompanyAction } from "@/lib/admin/actions";
import { companyReviewFields, fieldId } from "@/lib/admin/fields";
import type { Company } from "@/lib/content/schema";
import { cn } from "@/lib/cn";

import { getIn, useEditor } from "./form/context";
import { EditorForm, EditorSection } from "./form/editor";
import { ConfirmToggle, ErrorText, TextField } from "./form/fields";
import { ReviewFields } from "./form/review";
import { ui } from "./styles";

const labels: Record<string, string> = {
  descriptor: "Descriptor",
  tagline: "Tagline",
  secondaryTagline: "Secondary tagline",
  summary: "Summary",
  "contact.email": "Email",
  "contact.phone": "Phone",
  "contact.location": "Location",
  social: "Social profiles",
  "legal.entityName": "Legal entity name",
  "legal.registrationNumber": "Registration number",
  "legal.registeredAddress": "Registered address",
  "legal.jurisdiction": "Jurisdiction",
  "legal.privacyContact": "Privacy contact",
  "legal.lastUpdated": "Legal pages last updated",
};

type Link = { label: string; url: string };

function SocialLinks() {
  const { draft, set, errors } = useEditor();
  const links = (getIn(draft, "social") as Link[] | undefined) ?? [];
  const update = (i: number, key: keyof Link, value: string) => set("social", links.map((l, j) => (j === i ? { ...l, [key]: value } : l)));
  return (
    <fieldset id={fieldId("social")} tabIndex={-1} aria-labelledby="social-legend" className="outline-none">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p id="social-legend" className={ui.label}>
            Social profiles
          </p>
          <p className={ui.hint}>Shown in the footer and listed for search engines. Leave empty until the profiles exist.</p>
        </div>
        <ConfirmToggle field="social" label="Social profiles" />
      </div>
      {links.length ? (
        <ol className="space-y-3">
          {links.map((link, i) => {
            const labelId = fieldId(`social.${i}.label`);
            const urlId = fieldId(`social.${i}.url`);
            const labelError = errors[`social.${i}.label`];
            const urlError = errors[`social.${i}.url`];
            return (
              <li key={i} className="grid gap-3 rounded-lg border border-line bg-white/60 p-3 sm:grid-cols-[12rem_1fr_auto] sm:items-start">
                <div>
                  <label htmlFor={labelId} className="mb-1 block text-[0.75rem] font-medium text-mute">
                    Network
                  </label>
                  <input id={labelId} value={link.label} aria-invalid={labelError ? true : undefined} onChange={(e) => update(i, "label", e.target.value)} className={ui.input} />
                  {labelError ? <ErrorText>{labelError}</ErrorText> : null}
                </div>
                <div>
                  <label htmlFor={urlId} className="mb-1 block text-[0.75rem] font-medium text-mute">
                    Profile address
                  </label>
                  <input id={urlId} type="url" value={link.url} aria-invalid={urlError ? true : undefined} onChange={(e) => update(i, "url", e.target.value)} className={ui.input} />
                  {urlError ? <ErrorText>{urlError}</ErrorText> : null}
                </div>
                <button
                  type="button"
                  className={cn(ui.buttonSmallDanger, "self-end sm:mb-0.5")}
                  onClick={() => set("social", links.filter((_, j) => j !== i))}
                  aria-label={`Remove social profile ${i + 1}`}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rounded-lg border border-dashed border-line-strong px-4 py-3 text-[0.875rem] text-mute">No social profiles yet.</p>
      )}
      <button
        type="button"
        className={cn(ui.buttonSmall, "mt-3")}
        onClick={() => {
          flushSync(() => set("social", [...links, { label: "", url: "" }]));
          document.getElementById(fieldId(`social.${links.length}.label`))?.focus();
        }}
      >
        <span aria-hidden="true">+</span> Add a social profile
      </button>
    </fieldset>
  );
}

export function CompanyDetailsEditor({ company }: { company: Company }) {
  return (
    <EditorForm
      action={saveCompanyAction}
      initial={company as unknown as Record<string, unknown>}
      reviewFields={companyReviewFields}
      labels={labels}
      saveLabel="Save changes"
    >
      <EditorSection id="identity" title="Positioning" description="Shown in the hero, navigation and footer.">
        <div className="grid gap-6 md:grid-cols-2">
          <TextField path="descriptor" label="Descriptor" required />
          <TextField path="tagline" label="Tagline" required />
          <TextField path="secondaryTagline" label="Secondary tagline" required />
          <div className="md:col-span-2">
            <TextField path="summary" label="Summary" required multiline rows={2} hint="The introduction under the home page headline." />
          </div>
        </div>
      </EditorSection>

      <EditorSection id="contact" title="Contact details" description="Empty fields are hidden on the website. Only add details that are ready to be public.">
        <div className="grid gap-6 md:grid-cols-2">
          <TextField path="contact.email" label="Email" type="email" confirm="contact.email" hint="Shown on the contact page and in the footer." />
          <TextField path="contact.phone" label="Phone" type="tel" confirm="contact.phone" />
          <div className="md:col-span-2">
            <TextField path="contact.location" label="Location" confirm="contact.location" hint="A city or region, for example “Lagos, Nigeria”." />
          </div>
        </div>
        <SocialLinks />
      </EditorSection>

      <EditorSection id="legal" title="Legal entity" description="Used on the Privacy Policy and Terms of Use. Confirm these with the business before publishing.">
        <div className="grid gap-6 md:grid-cols-2">
          <TextField path="legal.entityName" label="Legal entity name" confirm="legal.entityName" />
          <TextField path="legal.registrationNumber" label="Registration number" confirm="legal.registrationNumber" />
          <div className="md:col-span-2">
            <TextField path="legal.registeredAddress" label="Registered address" multiline rows={2} confirm="legal.registeredAddress" />
          </div>
          <TextField path="legal.jurisdiction" label="Jurisdiction" confirm="legal.jurisdiction" hint="For example “England and Wales” or “Nigeria”." />
          <TextField path="legal.privacyContact" label="Privacy contact" type="email" confirm="legal.privacyContact" hint="Where people send data protection requests." />
          <TextField path="legal.lastUpdated" label="Legal pages last updated" hint="A date in the form YYYY-MM-DD." inputClassName="font-mono" />
        </div>
      </EditorSection>

      <EditorSection id="review" title="Review">
        <ReviewFields fields={companyReviewFields} />
      </EditorSection>
    </EditorForm>
  );
}
