"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { Arrow } from "@/components/ui/Arrow";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import { buildEnquirySchema, ENQUIRY_FIELDS, fieldErrors, type EnquiryField } from "@/lib/contact/schema";
import type { ContactOption } from "@/lib/content/schema";

type Props = {
  enquiryTypes: ContactOption[];
  projectTypes: ContactOption[];
  budgets: ContactOption[];
  fallbackEmail: string | null;
  turnstileSiteKey?: string;
};

type Values = {
  name: string;
  company: string;
  email: string;
  phone: string;
  enquiry: string;
  projectType: string;
  budget: string;
  message: string;
  consent: boolean;
};

const EMPTY: Values = { name: "", company: "", email: "", phone: "", enquiry: "", projectType: "", budget: "", message: "", consent: false };

/** Capability ids (from /solutions links) mapped to project types. */
const SERVICE_TO_PROJECT: Record<string, string> = {
  "web-digital-experiences": "website",
  "software-engineering": "software",
  "intelligence-automation": "automation",
  "product-design-strategy": "product-strategy",
};

const LABELS: Record<EnquiryField, string> = {
  name: "Full name",
  company: "Company",
  email: "Email address",
  phone: "Phone number",
  enquiry: "Nature of enquiry",
  projectType: "Project type",
  budget: "Indicative budget",
  message: "Project description",
  consent: "Privacy consent",
};

type Status = { state: "idle" } | { state: "submitting" } | { state: "success"; reference: string; name: string } | { state: "error"; message: ReactNode };

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
    };
  }
}

export function ContactForm({ enquiryTypes, projectTypes, budgets, fallbackEmail, turnstileSiteKey }: Props) {
  const uid = useId();
  const id = (f: string) => `${uid}-${f}`;
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<EnquiryField, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<EnquiryField, boolean>>>({});
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [summary, setSummary] = useState<EnquiryField[]>([]);
  const tokenRef = useRef<string>("");
  const honeypotRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const turnstileRef = useRef<HTMLDivElement>(null);
  const turnstileId = useRef<string | undefined>(undefined);
  const [turnstileToken, setTurnstileToken] = useState("");

  const schema = buildEnquirySchema({
    enquiryTypes: enquiryTypes.map((o) => o.value),
    projectTypes: projectTypes.map((o) => o.value),
    budgets: budgets.map((o) => o.value),
  });

  const fetchToken = useCallback(async () => {
    try {
      const res = await fetch("/api/contact", { cache: "no-store" });
      const data = (await res.json()) as { token?: string };
      tokenRef.current = data.token ?? "";
    } catch {
      tokenRef.current = "";
    }
  }, []);

  // Form timing token + prefill from the URL (?enquiry=…, ?service=…).
  useEffect(() => {
    void fetchToken();
    const params = new URLSearchParams(window.location.search);
    const enquiry = params.get("enquiry");
    const service = params.get("service");
    const projectType = service ? SERVICE_TO_PROJECT[service] : undefined;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off sync from the URL on mount
    setValues((v) => ({
      ...v,
      enquiry: enquiry && enquiryTypes.some((o) => o.value === enquiry) ? enquiry : service ? "new-project" : v.enquiry,
      projectType: projectType ?? v.projectType,
    }));
  }, [fetchToken, enquiryTypes]);

  // Optional Cloudflare Turnstile.
  useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current) return;
    const el = turnstileRef.current;
    const render = () => {
      if (!window.turnstile || turnstileId.current) return;
      turnstileId.current = window.turnstile.render(el, {
        sitekey: turnstileSiteKey,
        theme: "dark",
        callback: (t: string) => setTurnstileToken(t),
        "expired-callback": () => setTurnstileToken(""),
        "error-callback": () => setTurnstileToken(""),
      });
    };
    if (window.turnstile) return render();
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);
  }, [turnstileSiteKey]);

  const validate = (next: Values) => {
    const result = schema.safeParse(next);
    return result.success ? {} : fieldErrors(result.error);
  };

  const update = <K extends keyof Values>(field: K, value: Values[K]) => {
    const next = { ...values, [field]: value };
    setValues(next);
    if (touched[field as EnquiryField] || summary.length) {
      const all = validate(next);
      setErrors((e) => ({ ...e, [field]: all[field as EnquiryField] }));
    }
  };

  const blur = (field: EnquiryField) => {
    setTouched((t) => ({ ...t, [field]: true }));
    const all = validate(values);
    setErrors((e) => ({ ...e, [field]: all[field] }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status.state === "submitting") return;

    const all = validate(values);
    const invalid = ENQUIRY_FIELDS.filter((f) => all[f]);
    setErrors(all);
    setTouched(Object.fromEntries(ENQUIRY_FIELDS.map((f) => [f, true])));
    if (invalid.length) {
      setSummary(invalid);
      setStatus({ state: "idle" });
      requestAnimationFrame(() => summaryRef.current?.focus());
      track("enquiry_validation_error", { fields: invalid.join(",") });
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      setStatus({ state: "error", message: "Please complete the security check above the send button." });
      return;
    }
    setSummary([]);
    setStatus({ state: "submitting" });
    track("enquiry_submit_attempt");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          website: honeypotRef.current?.value ?? "",
          token: tokenRef.current,
          turnstileToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reference?: string;
        error?: string;
        fields?: Partial<Record<EnquiryField, string>>;
        retryAfter?: number;
      };

      if (res.ok && data.ok && data.reference) {
        setStatus({ state: "success", reference: data.reference, name: values.name.trim().split(/\s+/)[0] ?? "" });
        track("enquiry_submitted", { enquiry: values.enquiry, projectType: values.projectType });
        requestAnimationFrame(() => successRef.current?.focus());
        return;
      }

      track("enquiry_error", { error: data.error ?? String(res.status) });
      if (data.error === "validation" && data.fields) {
        setErrors(data.fields);
        const keys = ENQUIRY_FIELDS.filter((f) => data.fields?.[f]);
        setSummary(keys);
        setStatus({ state: "idle" });
        requestAnimationFrame(() => summaryRef.current?.focus());
        return;
      }
      setStatus({ state: "error", message: errorMessage(data.error, data.retryAfter, fallbackEmail) });
    } catch {
      track("enquiry_error", { error: "network" });
      setStatus({
        state: "error",
        message: "We could not reach our server. Please check your connection and try again — your message has not been lost.",
      });
    } finally {
      void fetchToken();
      if (turnstileId.current) {
        window.turnstile?.reset(turnstileId.current);
        setTurnstileToken("");
      }
    }
  };

  /* ------------------------------------------------------------------ */
  /* Success                                                            */
  /* ------------------------------------------------------------------ */
  if (status.state === "success") {
    return (
      <div role="status" className="rounded-[var(--radius-stage)] border border-line bg-raised p-8 md:p-12">
        <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-neural text-carbon">
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 10.5 8 14.5 16 6" />
          </svg>
        </span>
        <h2 ref={successRef} tabIndex={-1} className="heading text-h3 mt-8 outline-none">
          Thank you{status.name ? `, ${status.name}` : ""}. Your enquiry is with us.
        </h2>
        <p className="mt-4 max-w-[44ch] text-mute">
          We have received your message and will reply to {values.email}. Please keep your reference for any follow-up.
        </p>
        <p className="label mt-8 text-mute">
          Reference <span className="ml-2 text-fg">{status.reference}</span>
        </p>
        <button
          type="button"
          onClick={() => {
            setValues(EMPTY);
            setTouched({});
            setErrors({});
            setStatus({ state: "idle" });
          }}
          className="link-underline mt-10 font-medium"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Form                                                               */
  /* ------------------------------------------------------------------ */
  const submitting = status.state === "submitting";
  const describedBy = (f: EnquiryField, hint?: boolean) =>
    [hint ? id(`${f}-hint`) : null, errors[f] && touched[f] ? id(`${f}-error`) : null].filter(Boolean).join(" ") || undefined;
  const invalid = (f: EnquiryField) => Boolean(errors[f] && touched[f]);

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={submitting} className="flex flex-col gap-10" aria-label="Project enquiry">
      {summary.length ? (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-[var(--radius-panel)] border border-signal/60 bg-signal/[0.08] p-5 outline-none md:p-6">
          <p className="font-medium">Please check {summary.length === 1 ? "one field" : `${summary.length} fields`} before sending:</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[0.9375rem]">
            {summary.map((f) => (
              <li key={f}>
                <a href={`#${id(f === "enquiry" || f === "projectType" ? `${f}-0` : f)}`} className="link-inline text-signal">
                  {LABELS[f]}: {errors[f]}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="label text-mute">Fields marked * are required</p>

      <div className="grid gap-x-8 gap-y-10 md:grid-cols-2">
        <TextField id={id("name")} label="Full name" required autoComplete="name" value={values.name} onChange={(v) => update("name", v)} onBlur={() => blur("name")} error={invalid("name") ? errors.name : undefined} describedBy={describedBy("name")} errorId={id("name-error")} />
        <TextField id={id("company")} label="Company" required autoComplete="organization" value={values.company} onChange={(v) => update("company", v)} onBlur={() => blur("company")} error={invalid("company") ? errors.company : undefined} describedBy={describedBy("company", true)} errorId={id("company-error")} hint="Or “Independent” if it does not apply." hintId={id("company-hint")} />
        <TextField id={id("email")} label="Email address" type="email" required autoComplete="email" inputMode="email" value={values.email} onChange={(v) => update("email", v)} onBlur={() => blur("email")} error={invalid("email") ? errors.email : undefined} describedBy={describedBy("email")} errorId={id("email-error")} />
        <TextField id={id("phone")} label="Phone number" type="tel" autoComplete="tel" inputMode="tel" value={values.phone} onChange={(v) => update("phone", v)} onBlur={() => blur("phone")} error={invalid("phone") ? errors.phone : undefined} describedBy={describedBy("phone")} errorId={id("phone-error")} optional />
      </div>

      <ChoiceGroup
        name="enquiry"
        idBase={id("enquiry")}
        legend="Nature of enquiry"
        options={enquiryTypes}
        value={values.enquiry}
        onChange={(v) => {
          update("enquiry", v);
          setTouched((t) => ({ ...t, enquiry: true }));
        }}
        error={invalid("enquiry") ? errors.enquiry : undefined}
        errorId={id("enquiry-error")}
      />

      <ChoiceGroup
        name="projectType"
        idBase={id("projectType")}
        legend="Project type"
        options={projectTypes}
        value={values.projectType}
        onChange={(v) => {
          update("projectType", v);
          setTouched((t) => ({ ...t, projectType: true }));
        }}
        error={invalid("projectType") ? errors.projectType : undefined}
        errorId={id("projectType-error")}
      />

      <div className="flex flex-col gap-3">
        <label htmlFor={id("budget")} className="flex items-baseline gap-2 text-[0.9375rem] font-medium">
          Indicative budget <span className="label text-mute">Optional</span>
        </label>
        <div className="relative">
          <select
            id={id("budget")}
            value={values.budget}
            onChange={(e) => update("budget", e.target.value)}
            onBlur={() => blur("budget")}
            aria-invalid={invalid("budget") || undefined}
            aria-describedby={describedBy("budget")}
            className="h-14 w-full appearance-none rounded-[var(--radius-panel)] border border-fg/40 bg-transparent px-4 pr-12 text-[1.0625rem] outline-none transition-colors focus:border-neural focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neural [&>option]:bg-carbon"
          >
            <option value="">Prefer not to say</option>
            {budgets.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
          <Arrow direction="down" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-mute" />
        </div>
        {invalid("budget") ? <FieldError id={id("budget-error")}>{errors.budget}</FieldError> : null}
      </div>

      <div className="flex flex-col gap-3">
        <label htmlFor={id("message")} className="text-[0.9375rem] font-medium">
          Project description <span aria-hidden="true">*</span>
        </label>
        <p id={id("message-hint")} className="-mt-1 text-[0.875rem] text-mute">
          What are you trying to achieve, and by when? Links and context are welcome.
        </p>
        <textarea
          id={id("message")}
          value={values.message}
          onChange={(e) => update("message", e.target.value)}
          onBlur={() => blur("message")}
          required
          rows={7}
          maxLength={5000}
          aria-invalid={invalid("message") || undefined}
          aria-describedby={describedBy("message", true)}
          className={cn(
            "w-full resize-y rounded-[var(--radius-panel)] border bg-transparent p-4 text-[1.0625rem] leading-relaxed outline-none transition-colors placeholder:text-mute focus:border-neural focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neural",
            invalid("message") ? "border-signal" : "border-fg/40",
          )}
        />
        <div className="flex items-start justify-between gap-4">
          {invalid("message") ? <FieldError id={id("message-error")}>{errors.message}</FieldError> : <span />}
          <span className="label shrink-0 tabular-nums text-mute">{values.message.length} / 5000</span>
        </div>
      </div>

      {/* Honeypot: hidden from people and assistive technology */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={id("website")}>Website</label>
        <input ref={honeypotRef} id={id("website")} name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className="flex flex-col gap-3">
        <div className="relative flex items-start gap-4">
          <input
            id={id("consent")}
            type="checkbox"
            checked={values.consent}
            onChange={(e) => {
              update("consent", e.target.checked);
              setTouched((t) => ({ ...t, consent: true }));
            }}
            required
            aria-invalid={invalid("consent") || undefined}
            aria-describedby={describedBy("consent")}
            className="peer mt-0.5 h-5 w-5 shrink-0 cursor-pointer appearance-none rounded-[4px] border border-fg/50 bg-transparent transition-colors checked:border-neural checked:bg-neural focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neural"
          />
          <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute mt-0.5 h-5 w-5 text-carbon opacity-0 peer-checked:opacity-100" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M5 10.5 8.5 14 15 6.5" />
          </svg>
          <label htmlFor={id("consent")} className="text-[0.9375rem] leading-snug">
            I agree that Synapse may use the information I have provided to respond to my enquiry, as described in the{" "}
            <Link href="/privacy" className="link-inline" target="_blank">
              Privacy Policy
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
            . <span aria-hidden="true">*</span>
          </label>
        </div>
        {invalid("consent") ? <FieldError id={id("consent-error")}>{errors.consent}</FieldError> : null}
      </div>

      {turnstileSiteKey ? <div ref={turnstileRef} className="min-h-[65px]" /> : null}

      {status.state === "error" ? (
        <div role="alert" className="rounded-[var(--radius-panel)] border border-signal/60 bg-signal/[0.08] p-5 text-[0.9375rem]">
          {status.message}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-6">
        <button
          type="submit"
          disabled={submitting}
          className="group/btn relative inline-flex h-16 items-center gap-3 overflow-hidden rounded-full bg-neural px-9 text-[1.0625rem] font-medium tracking-[-0.015em] text-carbon disabled:cursor-progress"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 translate-y-[101%] rounded-[inherit] bg-offwhite transition-transform duration-700 ease-[var(--ease-expo)] group-hover/btn:translate-y-0 group-disabled/btn:translate-y-[101%]"
          />
          <span className="relative z-10 inline-flex items-center gap-3">
            {submitting ? (
              <>
                <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-carbon/30 border-t-carbon" />
                Sending…
              </>
            ) : (
              <>
                Send enquiry <Arrow />
              </>
            )}
          </span>
        </button>
        <p className="max-w-[34ch] text-[0.875rem] text-mute">Your details are sent securely and used only to respond to you.</p>
      </div>
    </form>
  );
}

function errorMessage(code: string | undefined, retryAfter: number | undefined, email: string | null): ReactNode {
  const alt = email ? (
    <>
      {" "}
      You can also email us at{" "}
      <a href={`mailto:${email}`} className="link-inline">
        {email}
      </a>
      .
    </>
  ) : null;
  switch (code) {
    case "rate_limited":
      return `You have sent several enquiries in a short time. Please try again in ${Math.ceil((retryAfter ?? 600) / 60)} minutes.`;
    case "spam_check":
      return "We could not verify this submission. Please wait a moment, refresh the page and try again.";
    case "verification":
      return "The security check did not complete. Please try it again.";
    case "not_configured":
      return <>Our enquiry service is temporarily unavailable, so your message has not been sent. Please try again later.{alt}</>;
    case "delivery_failed":
      return <>Your message could not be delivered just now and has not been sent. Please try again in a few minutes.{alt}</>;
    default:
      return <>Something went wrong and your message has not been sent. Please try again.{alt}</>;
  }
}

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-2 text-[0.875rem] text-signal">
      <span aria-hidden="true" className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-current text-[0.5625rem] font-bold">
        !
      </span>
      <span>
        <span className="sr-only">Error: </span>
        {children}
      </span>
    </p>
  );
}

type TextFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  error?: string;
  errorId: string;
  describedBy?: string;
  required?: boolean;
  optional?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: "email" | "tel" | "text";
  hint?: string;
  hintId?: string;
};

function TextField({ id, label, value, onChange, onBlur, error, errorId, describedBy, required, optional, type = "text", autoComplete, inputMode, hint, hintId }: TextFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="flex items-baseline gap-2 text-[0.9375rem] font-medium">
        {label}
        {required ? <span aria-hidden="true">*</span> : null}
        {optional ? <span className="label text-mute">Optional</span> : null}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        required={required}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-14 border-b bg-transparent text-[1.25rem] tracking-[-0.015em] outline-none transition-colors focus:border-neural focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neural",
          error ? "border-signal" : "border-fg/45",
        )}
      />
      {hint && hintId ? (
        <p id={hintId} className="text-[0.875rem] text-mute">
          {hint}
        </p>
      ) : null}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
}

type ChoiceGroupProps = {
  name: string;
  idBase: string;
  legend: string;
  options: ContactOption[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
  errorId: string;
};

function ChoiceGroup({ name, idBase, legend, options, value, onChange, error, errorId }: ChoiceGroupProps) {
  return (
    <fieldset aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined}>
      <legend className="text-[0.9375rem] font-medium">
        {legend} <span aria-hidden="true">*</span>
      </legend>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {options.map((o, i) => {
          const checked = value === o.value;
          return (
            <label
              key={o.value}
              htmlFor={`${idBase}-${i}`}
              className={cn(
                "flex min-h-14 cursor-pointer items-center gap-3 rounded-[var(--radius-panel)] border px-4 py-3 text-[0.9375rem] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-neural",
                checked ? "border-neural bg-neural text-carbon" : error ? "border-signal/70 hover:border-fg" : "border-fg/30 hover:border-fg/70",
              )}
            >
              <input
                id={`${idBase}-${i}`}
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                onChange={() => onChange(o.value)}
                className="sr-only"
                required
              />
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                  checked ? "border-carbon" : "border-current opacity-60",
                )}
              >
                {checked ? <span className="h-2 w-2 rounded-full bg-carbon" /> : null}
              </span>
              {o.label}
            </label>
          );
        })}
      </div>
      {error ? (
        <div className="mt-3">
          <FieldError id={errorId}>{error}</FieldError>
        </div>
      ) : null}
    </fieldset>
  );
}
