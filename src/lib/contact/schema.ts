import { z } from "zod";

/**
 * Enquiry validation, shared by the browser (instant feedback) and the server
 * (the authority). Option values come from content/contact.json.
 */

export type EnquiryOptions = {
  enquiryTypes: string[];
  projectTypes: string[];
  budgets: string[];
};

const PHONE = /^[+()\d\s.-]{7,25}$/;

export function buildEnquirySchema(options: EnquiryOptions) {
  const oneOf = (values: string[], message: string) =>
    z.string({ error: message }).refine((v) => values.includes(v), { message });

  return z.object({
    name: z.string({ error: "Please enter your full name." }).trim().min(2, "Please enter your full name.").max(120, "Please keep your name under 120 characters."),
    company: z.string({ error: "Please enter your company or organisation, or “Independent”." }).trim().min(1, "Please enter your company or organisation, or “Independent”.").max(160, "Please keep this under 160 characters."),
    email: z.string({ error: "Please enter your email address." }).trim().max(200, "Please use a shorter email address.").pipe(z.email("Please enter a valid email address, like name@company.com.")),
    phone: z
      .string({ error: "Please enter a valid phone number, or leave this blank." })
      .trim()
      .max(25, "Please enter a shorter phone number.")
      .refine((v) => v === "" || PHONE.test(v), "Please enter a valid phone number, or leave this blank.")
      .optional()
      .default(""),
    enquiry: oneOf(options.enquiryTypes, "Please choose the nature of your enquiry."),
    projectType: oneOf(options.projectTypes, "Please choose a project type."),
    budget: z
      .string()
      .optional()
      .default("")
      .refine((v) => v === "" || options.budgets.includes(v), "Please choose a budget from the list, or leave this blank."),
    message: z
      .string({ error: "Please describe your project." })
      .trim()
      .min(20, "Please tell us a little more — at least 20 characters.")
      .max(5000, "Please keep your description under 5,000 characters."),
    consent: z.literal(true, { error: "Please confirm you have read the privacy policy." }),
  });
}

export type Enquiry = z.infer<ReturnType<typeof buildEnquirySchema>>;
export type EnquiryField = keyof Enquiry;

export const ENQUIRY_FIELDS: EnquiryField[] = ["name", "company", "email", "phone", "enquiry", "projectType", "budget", "message", "consent"];

/** Map a Zod error to one message per field. */
export function fieldErrors(error: z.ZodError): Partial<Record<EnquiryField, string>> {
  const out: Partial<Record<EnquiryField, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as EnquiryField | undefined;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
