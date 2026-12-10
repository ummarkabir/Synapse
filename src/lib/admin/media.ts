import "server-only";

import type { MediaImage } from "@/lib/content/schema";

import type { FieldErrors } from "./fields";
import type { ContentReader } from "./store";

/** Normalises an image slot from the editor: blank means "no image". */
export function cleanImage(value: unknown, fieldPath: string, errors: FieldErrors, content: ContentReader): MediaImage | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<MediaImage>;
  const src = typeof v.src === "string" ? v.src.trim() : "";
  if (!src) return null;
  if (!content.publicFileExists(src)) {
    errors[`${fieldPath}.src`] = "This image file can’t be found. Upload it again.";
  }
  const alt = typeof v.alt === "string" ? v.alt.trim() : "";
  if (!alt) errors[`${fieldPath}.alt`] = "Describe the image for people who can’t see it.";
  return { src, alt: alt || "-", width: Number(v.width) || 0, height: Number(v.height) || 0 };
}
