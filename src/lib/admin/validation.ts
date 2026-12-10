import "server-only";

import type { z } from "zod";

import type { FieldErrors } from "./fields";

/** Raised for problems the schemas can't express (duplicate addresses, missing titles…). */
export class AdminInputError extends Error {
  constructor(public readonly errors: FieldErrors) {
    super("Some fields need attention.");
  }
}

function friendly(issue: z.ZodError["issues"][number]): string {
  const path = issue.path.join(".");
  switch (issue.code) {
    case "invalid_format":
      if (issue.format === "url") return "Enter a full web address, for example https://example.com.";
      if (issue.format === "email") return "Enter a valid email address.";
      if (issue.format === "regex" && /(theme|identity)\./.test(path)) return "Use a colour such as #1A2B3C.";
      if (issue.format === "regex" && path.endsWith("slug")) return "Use lower-case letters, numbers and hyphens only.";
      if (issue.format === "starts_with") return "Upload the image again.";
      return "This isn’t in the expected format.";
    case "too_small":
      if (issue.origin === "array") return "Choose at least one.";
      if (issue.origin === "string") return "This field is required.";
      return issue.message;
    case "too_big":
      if (issue.origin === "string") return `Keep this to ${issue.maximum} characters or fewer.`;
      return issue.message;
    case "invalid_value":
      return "Choose one of the options.";
    case "invalid_type":
      return "This field is required.";
    default:
      return issue.message;
  }
}

export function zodFieldErrors(issues: z.ZodError["issues"]): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.join(".") || "form";
    errors[key] ??= friendly(issue);
  }
  return errors;
}

/** Reads a dot path from untrusted editor input; anything missing comes back undefined. */
export function at(source: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined), source);
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Trims every string in a JSON-like value. */
export function trimDeep<T>(value: T): T {
  if (typeof value === "string") return value.trim() as T;
  if (Array.isArray(value)) return value.map(trimDeep) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, trimDeep(v)])) as T;
  }
  return value;
}

export function blankToNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

type Pair = { title: string; body: string };

/** Drops empty rows from a list of title/body pairs and flags half-filled ones. */
export function cleanPairs(list: unknown, path: string, errors: FieldErrors): Pair[] {
  if (!Array.isArray(list)) return [];
  const rows = list.map((item) => ({
    title: typeof item?.title === "string" ? item.title.trim() : "",
    body: typeof item?.body === "string" ? item.body.trim() : "",
  }));
  const kept: Pair[] = [];
  rows.forEach((row) => {
    if (!row.title && !row.body) return;
    const index = kept.length;
    if (!row.title) errors[`${path}.${index}.title`] = "Add a title, or clear this row.";
    kept.push(row);
  });
  return kept;
}

export function cleanStrings(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list.map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean);
}

export function truncate(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trimEnd()}…`;
}
