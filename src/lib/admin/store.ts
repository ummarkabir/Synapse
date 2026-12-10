import "server-only";

import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { z } from "zod";

import { formatContentJson } from "./json-format";

/**
 * Writes to /content: the same JSON files the website reads, validated by the same
 * schemas, so the admin area can never save something the site cannot render.
 *
 * Saving needs a writable, persistent filesystem: a local machine, a VPS or a host with a
 * persistent disk. On read-only or ephemeral hosts (most serverless platforms) a save
 * fails with a clear message instead of silently disappearing.
 */

const CONTENT_DIR = path.join(process.cwd(), "content");

export class ContentValidationError extends Error {
  constructor(public readonly issues: z.ZodError["issues"]) {
    super("The content did not pass validation.");
  }
}

export class StoreError extends Error {}

function resolve(rel: string) {
  const full = path.resolve(CONTENT_DIR, rel);
  if (!full.startsWith(CONTENT_DIR + path.sep)) throw new StoreError("Invalid content path.");
  return full;
}

function explain(error: unknown): never {
  const code = (error as NodeJS.ErrnoException)?.code;
  if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
    throw new StoreError(
      "This server can’t save changes because its files are read-only. Run the admin area locally or on a host with a persistent disk (see README › Admin).",
    );
  }
  throw error;
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs content changes one at a time, so related files are never written by two saves at once. */
export function withContentLock<T>(task: () => Promise<T> | T): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

export function contentExists(rel: string) {
  return fs.existsSync(resolve(rel));
}

export function readContent<S extends z.ZodType>(rel: string, schema: S): z.output<S> {
  const raw = JSON.parse(fs.readFileSync(resolve(rel), "utf8"));
  const result = schema.safeParse(raw);
  if (!result.success) throw new ContentValidationError(result.error.issues);
  return result.data;
}

/** Every entry in a collection folder, including hidden ones, in file-name order. */
export function readCollection<S extends z.ZodType>(dir: string, schema: S): z.output<S>[] {
  const full = resolve(dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => readContent(path.join(dir, f), schema));
}

/** Validates and writes a content file atomically (temporary file, then rename). */
export function writeContent<S extends z.ZodType>(rel: string, schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) throw new ContentValidationError(result.error.issues);
  const full = resolve(rel);
  const temp = `${full}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(temp, formatContentJson(result.data), "utf8");
    fs.renameSync(temp, full);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    explain(error);
  }
  return result.data;
}

export function deleteContent(rel: string) {
  try {
    fs.rmSync(resolve(rel), { force: true });
  } catch (error) {
    explain(error);
  }
}

export function contentModifiedAt(rel: string): Date | null {
  try {
    return fs.statSync(resolve(rel)).mtime;
  } catch {
    return null;
  }
}
