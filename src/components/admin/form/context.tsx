"use client";

import { createContext, useContext } from "react";

import type { FieldErrors } from "@/lib/admin/fields";

/** Reads a dot path (e.g. caseStudy.overview.company) from a plain object. */
export function getIn(source: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => (value == null ? undefined : (value as Record<string, unknown>)[key]), source);
}

/** Returns a copy of `source` with the value at `path` replaced. */
export function setIn<T>(source: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split(".");
  const key = head!;
  const container = (Array.isArray(source) ? [...source] : { ...(source as object) }) as Record<string, unknown>;
  container[key] = rest.length ? setIn(container[key] ?? {}, rest.join("."), value) : value;
  return container as T;
}

/** An image uploaded while editing: a local preview, and (when saving to GitHub) its signed token. */
export type EditorUpload = { preview: string; token?: string };

export type EditorContextValue = {
  draft: Record<string, unknown>;
  set: (path: string, value: unknown) => void;
  errors: FieldErrors;
  /** Review flags the editor supports ("To confirm"), keyed by field path. */
  reviewFields: Record<string, string>;
  /** Largest image the server accepts, in bytes. */
  uploadLimit: number;
  addUpload: (src: string, upload: EditorUpload) => void;
  /** Where to show an image from: the local copy of a file uploaded in this session, or its address. */
  previewSrc: (src: string) => string;
};

export const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditor() {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error("useEditor must be used inside an editor form.");
  return ctx;
}

export function usePending(field: string | undefined) {
  const { draft, set } = useEditor();
  const pending = (getIn(draft, "review.pending") as string[] | undefined) ?? [];
  const checked = field ? pending.includes(field) : false;
  const toggle = (next: boolean) => {
    if (!field) return;
    set("review.pending", next ? [...pending.filter((p) => p !== field), field] : pending.filter((p) => p !== field));
  };
  return { checked, toggle };
}
