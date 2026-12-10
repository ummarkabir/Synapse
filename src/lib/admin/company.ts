import "server-only";

import { companySchema, type Company } from "@/lib/content/schema";

import { companyReviewFields, normaliseUrl, type FieldErrors } from "./fields";
import { contentReader, transact, type ContentReader, type Saved } from "./store";
import { AdminInputError, asArray, at, blankToNull, cleanStrings, zodFieldErrors } from "./validation";

/** Synapse's own details: contact information, social profiles and legal entity. */

export async function getCompanyForEdit(content?: ContentReader): Promise<Company> {
  const r = content ?? (await contentReader());
  return r.read("company.json", companySchema);
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function saveCompany(raw: unknown): Promise<Saved<Company>> {
  return transact(async (tx) => {
    const input: unknown = raw;
    const current = await getCompanyForEdit(tx);
    const errors: FieldErrors = {};

    const social = asArray(at(input, "social"))
      .map((s) => ({ label: str(at(s, "label")), url: str(at(s, "url")) }))
      .filter((s) => s.label || s.url)
      .map((s, i) => {
        if (!s.label) errors[`social.${i}.label`] = "Name the profile, for example LinkedIn.";
        return { label: s.label, url: normaliseUrl(s.url) ?? "" };
      });

    const known = new Set(Object.keys(companyReviewFields));
    const pending = Array.from(new Set(cleanStrings(at(input, "review.pending")))).filter((p) => known.has(p) || /^[a-zA-Z0-9.]+$/.test(p));
    const notes = str(at(input, "review.notes"));
    const lastUpdated = str(at(input, "legal.lastUpdated")) || current.legal.lastUpdated;

    for (const [key, label] of [
      ["descriptor", "descriptor"],
      ["tagline", "tagline"],
      ["secondaryTagline", "secondary tagline"],
      ["summary", "summary"],
    ] as const) {
      if (!str(at(input, key))) errors[key] = `Enter the ${label}.`;
    }

    const company = {
      // The brand name is fixed in the site's design and metadata, so it is not editable here.
      name: current.name,
      descriptor: str(at(input, "descriptor")),
      tagline: str(at(input, "tagline")),
      secondaryTagline: str(at(input, "secondaryTagline")),
      summary: str(at(input, "summary")),
      contact: {
        email: blankToNull(at(input, "contact.email"))?.toLowerCase() ?? null,
        phone: blankToNull(at(input, "contact.phone")),
        location: blankToNull(at(input, "contact.location")),
      },
      social,
      legal: {
        entityName: blankToNull(at(input, "legal.entityName")),
        registrationNumber: blankToNull(at(input, "legal.registrationNumber")),
        registeredAddress: blankToNull(at(input, "legal.registeredAddress")),
        jurisdiction: blankToNull(at(input, "legal.jurisdiction")),
        privacyContact: blankToNull(at(input, "legal.privacyContact"))?.toLowerCase() ?? null,
        lastUpdated,
      },
      review: { status: pending.length ? "draft" : "confirmed", pending, ...(notes ? { notes } : {}) },
    };

    const parsed = companySchema.safeParse(company);
    const allErrors = { ...(parsed.success ? {} : zodFieldErrors(parsed.error.issues)), ...errors };
    if (Object.keys(allErrors).length || !parsed.success) throw new AdminInputError(allErrors);
    return tx.write("company.json", companySchema, parsed.data);
  }, { message: () => "Update Synapse details" });
}
