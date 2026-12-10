import "server-only";

import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

import { createBlob, readPublishedFile } from "./github";
import { imageInfo } from "./image-info";
import { readSignedPayload, signPayload } from "./session";
import { githubConfig, savesTo, type PendingUpload } from "./store";
import { StoreError, storeErrorMessage } from "./store-errors";

/**
 * Image uploads from the admin area, stored under public/uploads/<folder>/ so they are
 * versioned with the rest of the site.
 *
 * - Saving to files: the image is written straight away and served by /uploads/[...path]
 *   until the next build (Next.js only serves public files that existed at build time).
 * - Saving to GitHub: the image is uploaded to the repository as a blob but not committed.
 *   The browser gets a signed token for it, and the image joins the commit only if the
 *   saved content uses it, so abandoned uploads never reach the repository.
 */

export const UPLOAD_FOLDERS = ["work", "ecosystem"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

const MAX_DIMENSION = 20000;
const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");
const TOKEN_PURPOSE = "upload";
const TOKEN_MAX_AGE = 24 * 60 * 60 * 1000;

/**
 * Largest accepted image. Lower when saving to GitHub, because serverless hosts such as
 * Vercel reject request bodies over about 4.5 MB.
 */
export function maxUploadBytes() {
  return (savesTo() === "github" ? 4 : 10) * 1024 * 1024;
}

export type UploadedImage = { src: string; width: number; height: number; token?: string };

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
  const limit = maxUploadBytes();
  if (file.size === 0) throw new StoreError("The file is empty.", "upload");
  if (file.size > limit) throw new StoreError(`Images must be ${limit / 1024 / 1024} MB or smaller.`, "upload");
  const buffer = Buffer.from(await file.arrayBuffer());
  const info = imageInfo(buffer);
  if (!info) throw new StoreError("Upload a JPEG, PNG or WebP image.", "upload");
  if (info.width > MAX_DIMENSION || info.height > MAX_DIMENSION) throw new StoreError("That image is too large in pixels.", "upload");

  const name = `${baseName(file.name)}-${randomBytes(4).toString("hex")}.${info.extension}`;
  const src = `/uploads/${folder}/${name}`;

  const github = githubConfig();
  if (github) {
    const sha = await createBlob(github, buffer);
    return { src, width: info.width, height: info.height, token: signPayload(TOKEN_PURPOSE, { path: `public${src}`, sha }) };
  }

  const dir = path.join(UPLOAD_ROOT, folder);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), buffer, { flag: "wx" });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      throw new StoreError(storeErrorMessage("read-only"), "read-only");
    }
    throw error;
  }
  return { src, width: info.width, height: info.height };
}

/** The uploads a save may include: tokens this server signed, for image paths it issued. */
export function verifiedUploads(tokens: unknown): PendingUpload[] {
  if (!Array.isArray(tokens)) return [];
  const uploads: PendingUpload[] = [];
  for (const token of tokens.slice(0, 50)) {
    const data = readSignedPayload(TOKEN_PURPOSE, token, TOKEN_MAX_AGE);
    const file = data?.path;
    const sha = data?.sha;
    if (
      typeof file === "string" &&
      typeof sha === "string" &&
      /^public\/uploads\/(?:work|ecosystem)\/[a-z0-9-]+\.(?:jpg|png|webp)$/.test(file) &&
      /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(sha)
    ) {
      uploads.push({ path: file, sha });
    }
  }
  return uploads;
}

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

/**
 * Resolves a public /uploads/... path: the file on disk, or, when saving to GitHub, the
 * file on the branch (so images show before the host has rebuilt). Null for anything else.
 */
export async function readUpload(segments: string[]): Promise<{ body: Buffer; type: string } | null> {
  if (!segments.length || segments.some((s) => !/^[a-z0-9][a-z0-9._-]*$/i.test(s) || s.includes(".."))) return null;
  const type = MIME[path.extname(segments.at(-1)!).toLowerCase()];
  if (!type) return null;
  const full = path.resolve(UPLOAD_ROOT, ...segments);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) return null;
  try {
    return { body: fs.readFileSync(full), type };
  } catch {
    /* not on disk */
  }
  let github;
  try {
    github = githubConfig();
  } catch {
    return null;
  }
  if (!github) return null;
  try {
    const body = await readPublishedFile(github, `public/uploads/${segments.join("/")}`);
    return body ? { body, type } : null;
  } catch {
    return null;
  }
}
