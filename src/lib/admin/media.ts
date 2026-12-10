import "server-only";

import fs from "node:fs";
import path from "node:path";

import type { MediaImage } from "@/lib/content/schema";

import type { FieldErrors } from "./fields";

const PUBLIC_DIR = path.join(process.cwd(), "public");

/** True when a site-relative image path points at a file in public/. */
export function publicFileExists(src: string) {
  if (!src.startsWith("/") || src.includes("..")) return false;
  const full = path.resolve(PUBLIC_DIR, `.${src}`);
  return full.startsWith(PUBLIC_DIR + path.sep) && fs.existsSync(full);
}

/** Normalises an image slot from the editor: blank means "no image". */
export function cleanImage(value: unknown, fieldPath: string, errors: FieldErrors): MediaImage | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<MediaImage>;
  const src = typeof v.src === "string" ? v.src.trim() : "";
  if (!src) return null;
  if (!publicFileExists(src)) {
    errors[`${fieldPath}.src`] = "This image file can’t be found. Upload it again.";
  }
  const alt = typeof v.alt === "string" ? v.alt.trim() : "";
  if (!alt) errors[`${fieldPath}.alt`] = "Describe the image for people who can’t see it.";
  return { src, alt: alt || "-", width: Number(v.width) || 0, height: Number(v.height) || 0 };
}
