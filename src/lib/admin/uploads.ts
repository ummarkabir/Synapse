import "server-only";

import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

import { imageInfo } from "./image-info";
import { StoreError } from "./store";

/**
 * Image uploads from the admin area. Files are written to public/uploads/<folder>/ so they
 * are versioned with the rest of the site, and served by /uploads/[...path] when they were
 * added after the last build (Next.js only serves public files that existed at build time).
 */

export const UPLOAD_FOLDERS = ["work", "ecosystem"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 20000;

export const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");

export type UploadedImage = { src: string; width: number; height: number };

function baseName(fileName: string) {
  const stem = path.basename(fileName, path.extname(fileName));
  return (
    stem
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "image"
  );
}

export async function saveUpload(file: File, folder: UploadFolder): Promise<UploadedImage> {
  if (file.size === 0) throw new StoreError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new StoreError("Images must be 10 MB or smaller.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const info = imageInfo(buffer);
  if (!info) throw new StoreError("Upload a JPEG, PNG or WebP image.");
  if (info.width > MAX_DIMENSION || info.height > MAX_DIMENSION) throw new StoreError("That image is too large in pixels.");

  const name = `${baseName(file.name)}-${randomBytes(4).toString("hex")}.${info.extension}`;
  const dir = path.join(UPLOAD_ROOT, folder);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), buffer, { flag: "wx" });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      throw new StoreError("This server can’t store uploads because its files are read-only.");
    }
    throw error;
  }
  return { src: `/uploads/${folder}/${name}`, width: info.width, height: info.height };
}

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

/** Resolves a public /uploads/... path to a file on disk; null for anything unexpected. */
export function readUpload(segments: string[]): { body: Buffer; type: string } | null {
  if (!segments.length || segments.some((s) => !/^[a-z0-9][a-z0-9._-]*$/i.test(s) || s.includes(".."))) return null;
  const type = MIME[path.extname(segments.at(-1)!).toLowerCase()];
  if (!type) return null;
  const full = path.resolve(UPLOAD_ROOT, ...segments);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) return null;
  try {
    return { body: fs.readFileSync(full), type };
  } catch {
    return null;
  }
}
