"use client";

import type { ReactNode } from "react";

import { fieldId } from "@/lib/admin/fields";
import { cn } from "@/lib/cn";

import { ui } from "../styles";
import { getIn, useEditor, usePending } from "./context";

/* -------------------------------------------------------------------------- */
/* Building blocks                                                            */
/* -------------------------------------------------------------------------- */

export function ErrorText({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className={ui.error}>
      <svg viewBox="0 0 16 16" className="mt-[0.2em] size-3.5 shrink-0" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="M8 4.2v4.6M8 10.9v.9" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span>
        <span className="sr-only">Error: </span>
        {children}
      </span>
    </p>
  );
}

/** "To confirm" flag: marks a field as unverified business information. */
export function ConfirmToggle({ field, label }: { field: string; label: string }) {
  const { checked, toggle } = usePending(field);
  return (
    <label
      className={cn(
        "inline-flex min-h-7 shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-full border px-2.5 text-[0.75rem] font-medium transition-colors",
        checked ? "border-[#d48a2c] bg-[#ffe3bf] text-[#6b3a00]" : "border-line text-mute hover:border-carbon/40 hover:text-carbon",
      )}
    >
      <input
        type="checkbox"
        className="size-3.5 accent-[#a35f00]"
        checked={checked}
        onChange={(e) => toggle(e.target.checked)}
        aria-label={`To confirm: ${label}`}
      />
      To confirm
    </label>
  );
}

type ShellProps = {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  confirm?: string;
  children: ReactNode;
  className?: string;
  /** Render the label as plain text (for groups that provide their own labelling). */
  labelAs?: "label" | "span";
};

export function FieldShell({ id, label, hint, error, required, confirm, children, className, labelAs = "label" }: ShellProps) {
  const LabelTag = labelAs;
  return (
    <div className={cn("flex min-w-0 flex-col", className)}>
      <div className="mb-1.5 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <LabelTag {...(labelAs === "label" ? { htmlFor: id } : { id: `${id}-label` })} className={ui.label}>
            {label}
            {required ? (
              <span className="ml-1 text-mute" aria-hidden="true">
                *
              </span>
            ) : null}
          </LabelTag>
          {hint ? (
            <p id={`${id}-hint`} className={ui.hint}>
              {hint}
            </p>
          ) : null}
        </div>
        {confirm ? <ConfirmToggle field={confirm} label={label} /> : null}
      </div>
      {/* Pushed to the bottom so inputs line up across columns whatever the hint length. */}
      <div className="mt-auto">
        {children}
        {error ? <ErrorText id={`${id}-error`}>{error}</ErrorText> : null}
      </div>
    </div>
  );
}

export function describedBy(id: string, { hint, error, extra }: { hint?: unknown; error?: unknown; extra?: string }) {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null, extra ?? null].filter(Boolean).join(" ") || undefined;
}

/* -------------------------------------------------------------------------- */
/* Text                                                                       */
/* -------------------------------------------------------------------------- */

type TextFieldProps = {
  path: string;
  label: string;
  hint?: ReactNode;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  confirm?: string;
  type?: "text" | "email" | "url" | "tel";
  autoComplete?: string;
  className?: string;
  inputClassName?: string;
  onValueChange?: (value: string) => void;
};

export function TextField({
  path,
  label,
  hint,
  placeholder,
  required,
  multiline,
  rows = 3,
  maxLength,
  confirm,
  type = "text",
  autoComplete = "off",
  className,
  inputClassName,
  onValueChange,
}: TextFieldProps) {
  const { draft, set, errors } = useEditor();
  const id = fieldId(path);
  const value = (getIn(draft, path) as string | null | undefined) ?? "";
  const error = errors[path];
  const counterId = maxLength ? `${id}-count` : undefined;
  const common = {
    id,
    value,
    placeholder,
    "aria-invalid": error ? true : undefined,
    "aria-required": required || undefined,
    "aria-describedby": describedBy(id, { hint, error, extra: counterId }),
    onChange: (e: { target: { value: string } }) => {
      set(path, e.target.value);
      onValueChange?.(e.target.value);
    },
    className: cn(ui.input, inputClassName),
  };
  const over = maxLength ? value.length > maxLength : false;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} confirm={confirm} className={className}>
      {multiline ? (
        <textarea {...common} rows={rows} className={cn(common.className, "min-h-20 resize-y leading-relaxed")} />
      ) : (
        <input {...common} type={type} autoComplete={autoComplete} spellCheck={type === "text" ? undefined : false} />
      )}
      {maxLength ? (
        <p id={counterId} className={cn("mt-1 text-right text-[0.75rem] tabular-nums", over ? "font-medium text-[#b3261e]" : "text-mute")}>
          {value.length} / {maxLength} characters
        </p>
      ) : null}
    </FieldShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Choices                                                                    */
/* -------------------------------------------------------------------------- */

export function SwitchField({ path, label, description }: { path: string; label: string; description?: ReactNode }) {
  const { draft, set } = useEditor();
  const id = fieldId(path);
  const checked = getIn(draft, path) === true;
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-line bg-white px-4 py-3.5">
      <div>
        <label htmlFor={id} className={ui.label}>
          {label}
        </label>
        {description ? (
          <p id={`${id}-hint`} className={ui.hint}>
            {description}
          </p>
        ) : null}
      </div>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          aria-describedby={description ? `${id}-hint` : undefined}
          onChange={(e) => set(path, e.target.checked)}
          className="peer h-7 w-12 cursor-pointer appearance-none rounded-full bg-[#c9cbc4] transition-colors checked:bg-carbon"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1 top-1 size-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5 peer-checked:bg-neural"
        />
      </span>
    </div>
  );
}

type Option = { value: string; label: string; description?: string };

export function CheckboxGroup({
  path,
  legend,
  hint,
  options,
  required,
  columns = 2,
}: {
  path: string;
  legend: string;
  hint?: ReactNode;
  options: Option[];
  required?: boolean;
  columns?: 1 | 2;
}) {
  const { draft, set, errors } = useEditor();
  const id = fieldId(path);
  const selected = (getIn(draft, path) as string[] | undefined) ?? [];
  const error = errors[path];
  return (
    <fieldset id={id} tabIndex={-1} aria-describedby={describedBy(id, { hint, error })} className="min-w-0 outline-none">
      <legend className={ui.label}>
        {legend}
        {required ? (
          <span className="ml-1 text-mute" aria-hidden="true">
            *
          </span>
        ) : null}
      </legend>
      {hint ? (
        <p id={`${id}-hint`} className={ui.hint}>
          {hint}
        </p>
      ) : null}
      <div className={cn("mt-3 grid gap-2", columns === 2 && "sm:grid-cols-2")}>
        {options.map((o) => {
          const checked = selected.includes(o.value);
          return (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border bg-white px-3.5 py-3 transition-colors",
                checked ? "border-carbon" : "border-line hover:border-carbon/40",
              )}
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-carbon"
                checked={checked}
                onChange={(e) => set(path, e.target.checked ? [...selected, o.value] : selected.filter((v) => v !== o.value))}
              />
              <span>
                <span className="block text-[0.9375rem] font-medium leading-snug">{o.label}</span>
                {o.description ? <span className="mt-0.5 block text-[0.8125rem] leading-snug text-mute">{o.description}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? <ErrorText id={`${id}-error`}>{error}</ErrorText> : null}
    </fieldset>
  );
}

export function SelectField({
  path,
  label,
  hint,
  options,
  confirm,
  emptyLabel,
}: {
  path: string;
  label: string;
  hint?: ReactNode;
  options: Option[];
  confirm?: string;
  /** Adds a first option for "none", stored as null. */
  emptyLabel?: string;
}) {
  const { draft, set, errors } = useEditor();
  const id = fieldId(path);
  const value = (getIn(draft, path) as string | null) ?? "";
  const error = errors[path];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} confirm={confirm}>
      <select
        id={id}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { hint, error })}
        onChange={(e) => set(path, e.target.value || (emptyLabel ? null : ""))}
        className={cn(ui.input, "appearance-none bg-[length:12px] bg-[right_1rem_center] bg-no-repeat !pr-10")}
        style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%23101110' stroke-width='1.6'/%3E%3C/svg%3E")` }}
      >
        {emptyLabel ? <option value="">{emptyLabel}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {options.find((o) => o.value === value)?.description ? (
        <p className={ui.hint}>{options.find((o) => o.value === value)!.description}</p>
      ) : null}
    </FieldShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Colour                                                                     */
/* -------------------------------------------------------------------------- */

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);

export function ColourField({ path, label, hint }: { path: string; label: string; hint?: ReactNode }) {
  const { draft, set, errors } = useEditor();
  const id = fieldId(path);
  const value = (getIn(draft, path) as string | undefined) ?? "";
  const error = errors[path];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="flex items-stretch gap-2">
        <span className="relative size-11 shrink-0 overflow-hidden rounded-lg border border-line-strong" style={{ background: isHex(value) ? value : "#fff" }}>
          <input
            type="color"
            value={isHex(value) ? value.toLowerCase() : "#000000"}
            onChange={(e) => set(path, e.target.value.toUpperCase())}
            aria-label={`${label}: colour picker`}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
        <input
          id={id}
          type="text"
          value={value}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={error || (value && !isHex(value)) ? true : undefined}
          aria-describedby={describedBy(id, { hint, error })}
          onChange={(e) => set(path, e.target.value.trim())}
          className={cn(ui.input, "font-mono uppercase")}
        />
      </div>
    </FieldShell>
  );
}
