import "server-only";

import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import type { z } from "zod";

import {
  branchOf,
  commitChanges,
  getGitHubSetting,
  GitHubConflict,
  headCommit,
  loadTree,
  readBlob,
  type CommitResult,
  type GitChange,
  type GitHubConfig,
  type GitTree,
} from "./github";
import { formatContentJson } from "./json-format";
import { ContentValidationError, StoreError, storeErrorMessage } from "./store-errors";

export { ContentValidationError, StoreError } from "./store-errors";
export type { CommitResult } from "./github";

/**
 * Where the admin area reads and saves content.
 *
 * The content is always the JSON in /content that the site is built from, validated by
 * the same schemas, so the admin area can never save something the site cannot render.
 * It is kept in one of two places:
 *
 * - **Files** (default): the files on this server's disk. Needs a writable, persistent
 *   disk: a local machine, a VPS or a host with a volume. Changes are live at once.
 * - **GitHub** (when ADMIN_GITHUB_REPO is set): the repository the site deploys from.
 *   Each change becomes one commit, and the host rebuilds the live site from it. Works on
 *   serverless hosts with read-only files, such as Vercel.
 *
 * Changes run as transactions: every file a change touches is staged, then written
 * together (one commit on GitHub). Reads inside a transaction see its staged changes.
 */

const CONTENT_DIR = path.join(process.cwd(), "content");
const PUBLIC_DIR = path.join(process.cwd(), "public");

/* -------------------------------------------------------------------------- */
/* Save target                                                                */
/* -------------------------------------------------------------------------- */

/** Where changes go. `branch` is null when it isn't set and GitHub couldn't be asked. */
export type SaveTarget = { kind: "files" } | { kind: "github"; repo: string; branch: string | null; problem: string | null };

/** Whether changes are saved to this copy's files or to GitHub. */
export const savesTo = (): SaveTarget["kind"] => (getGitHubSetting() ? "github" : "files");

export async function saveTarget(): Promise<SaveTarget> {
  const setting = getGitHubSetting();
  if (!setting) return { kind: "files" };
  if (!setting.ok) return { kind: "github", repo: setting.repo, branch: setting.branch, problem: setting.problem };
  const branch = await branchOf(setting.config).catch(() => null);
  return { kind: "github", repo: setting.config.repo, branch, problem: null };
}

/** The GitHub settings, or null when saving to files. Throws when GitHub is set up wrongly. */
export function githubConfig(): GitHubConfig | null {
  const setting = getGitHubSetting();
  if (!setting) return null;
  if (!setting.ok) throw new StoreError(setting.problem, "github-config");
  return setting.config;
}

/* -------------------------------------------------------------------------- */
/* Snapshots: a consistent view of the repository's files                     */
/* -------------------------------------------------------------------------- */

/** Paths are relative to the project root, e.g. content/company.json or public/uploads/work/x.png. */
interface Snapshot {
  read(file: string): Promise<string | null>;
  exists(file: string): boolean;
  list(dir: string): string[];
}

/** A content/... path on disk. Only the content folder is read or written this way. */
function contentOnDisk(file: string) {
  if (!file.startsWith("content/")) throw new StoreError("Invalid file path.");
  const full = path.join(CONTENT_DIR, file.slice("content/".length));
  if (!full.startsWith(CONTENT_DIR + path.sep)) throw new StoreError("Invalid file path.");
  return full;
}

const filesSnapshot: Snapshot = {
  async read(file) {
    try {
      return fs.readFileSync(contentOnDisk(file), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return null;
      throw error;
    }
  },
  exists(file) {
    if (file.startsWith("public/")) {
      const full = path.join(PUBLIC_DIR, file.slice("public/".length));
      // Not traced into server bundles: images are checked, never served, from here.
      return full.startsWith(PUBLIC_DIR + path.sep) && fs.existsSync(/*turbopackIgnore: true*/ full);
    }
    return fs.existsSync(contentOnDisk(file));
  },
  list(dir) {
    try {
      return fs.readdirSync(contentOnDisk(dir)).map((name) => `${dir}/${name}`);
    } catch {
      return [];
    }
  },
};

function githubSnapshot(config: GitHubConfig, tree: GitTree): Snapshot {
  return {
    async read(file) {
      const sha = tree.files.get(file);
      return sha ? (await readBlob(config, sha)).toString("utf8") : null;
    },
    exists: (file) => tree.files.has(file),
    list: (dir) => [...tree.files.keys()].filter((f) => f.startsWith(`${dir}/`) && !f.slice(dir.length + 1).includes("/")),
  };
}

/* -------------------------------------------------------------------------- */
/* Reading and staging content                                                */
/* -------------------------------------------------------------------------- */

const contentFile = (rel: string) => {
  if (!/^(?:[a-z0-9-]+\/)?[a-z0-9-]+\.json$/.test(rel)) throw new StoreError("Invalid content path.");
  return `content/${rel}`;
};

const contentDir = (dir: string) => {
  if (!/^[a-z0-9-]+$/.test(dir)) throw new StoreError("Invalid content folder.");
  return `content/${dir}`;
};

/** An image uploaded to GitHub that is not yet part of any commit. */
export type PendingUpload = { path: string; sha: string };

export class ContentReader {
  /** Staged file contents: text to write, or null to delete. */
  protected readonly staged = new Map<string, string | null>();

  constructor(
    protected readonly snapshot: Snapshot,
    protected readonly uploads: ReadonlyMap<string, string> = new Map(),
  ) {}

  protected has(file: string) {
    return this.staged.has(file) ? this.staged.get(file) !== null : this.snapshot.exists(file);
  }

  exists(rel: string) {
    return this.has(contentFile(rel));
  }

  async read<S extends z.ZodType>(rel: string, schema: S): Promise<z.output<S>> {
    const file = contentFile(rel);
    const text = this.staged.has(file) ? this.staged.get(file)! : await this.snapshot.read(file);
    if (text === null) throw new StoreError(`The content file ${rel} is missing.`);
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new StoreError(`The content file ${rel} isn’t valid JSON.`);
    }
    const result = schema.safeParse(raw);
    if (!result.success) throw new ContentValidationError(result.error.issues);
    return result.data;
  }

  /** Every entry in a collection folder, including hidden ones, in file-name order. */
  async readCollection<S extends z.ZodType>(dir: string, schema: S): Promise<z.output<S>[]> {
    const folder = contentDir(dir);
    const files = new Set(this.snapshot.list(folder));
    for (const [file, text] of this.staged) {
      if (file.startsWith(`${folder}/`) && !file.slice(folder.length + 1).includes("/")) {
        if (text === null) files.delete(file);
        else files.add(file);
      }
    }
    const names = [...files].filter((f) => f.endsWith(".json")).sort();
    return Promise.all(names.map((f) => this.read(f.slice("content/".length), schema)));
  }

  /** True when a site-relative image path (e.g. /uploads/work/x.png) points at a file in public/. */
  publicFileExists(src: string) {
    if (!/^\/[\w./-]+$/.test(src) || src.includes("..") || src.includes("//")) return false;
    const file = `public${src}`;
    return this.has(file) || this.uploads.has(file);
  }
}

export class ContentTx extends ContentReader {
  /** Validates and stages a content file. Returns the parsed data. */
  write<S extends z.ZodType>(rel: string, schema: S, data: unknown): z.output<S> {
    const result = schema.safeParse(data);
    if (!result.success) throw new ContentValidationError(result.error.issues);
    this.staged.set(contentFile(rel), formatContentJson(result.data));
    return result.data;
  }

  remove(rel: string) {
    const file = contentFile(rel);
    if (this.has(file)) this.staged.set(file, null);
  }

  /** Staged changes, plus any pending uploads that the saved content now refers to. */
  changes(): GitChange[] {
    const changes: GitChange[] = [];
    for (const [file, text] of this.staged) {
      if (text !== null) changes.push({ path: file, content: text });
      else if (this.snapshot.exists(file)) changes.push({ path: file, remove: true });
    }
    const written = [...this.staged.values()].filter((t): t is string => t !== null);
    for (const [file, sha] of this.uploads) {
      const src = JSON.stringify(file.slice("public".length));
      if (!this.snapshot.exists(file) && written.some((text) => text.includes(src))) changes.push({ path: file, sha });
    }
    return changes;
  }
}

/** A read-only view for rendering admin pages, shared by everything in one request. */
export const contentReader = cache(async (): Promise<ContentReader> => {
  const config = githubConfig();
  if (!config) return new ContentReader(filesSnapshot);
  return new ContentReader(githubSnapshot(config, await loadTree(config, await headCommit(config))));
});

/* -------------------------------------------------------------------------- */
/* Transactions                                                               */
/* -------------------------------------------------------------------------- */

let queue: Promise<unknown> = Promise.resolve();

/** Runs content changes on this server one at a time. */
function withContentLock<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

function writeFiles(changes: GitChange[]) {
  for (const change of changes) {
    const full = contentOnDisk(change.path);
    try {
      if ("content" in change) {
        const temp = `${full}.${randomBytes(6).toString("hex")}.tmp`;
        try {
          fs.mkdirSync(path.dirname(full), { recursive: true });
          fs.writeFileSync(temp, change.content, "utf8");
          fs.renameSync(temp, full);
        } finally {
          fs.rmSync(temp, { force: true });
        }
      } else if ("remove" in change) {
        fs.rmSync(full, { force: true });
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
        throw new StoreError(storeErrorMessage("read-only"), "read-only");
      }
      throw error;
    }
  }
}

export type Saved<T> = { value: T; commit: CommitResult | null };

type TransactOptions<T> = {
  /** Commit message (GitHub only), from the result of the change. */
  message: (value: T) => string;
  uploads?: PendingUpload[];
};

/**
 * Runs `work` against the latest content and saves everything it staged in one go. On
 * GitHub, if someone else saved in the meantime, the change is re-run on top of theirs.
 */
export function transact<T>(work: (tx: ContentTx) => Promise<T>, options: TransactOptions<T>): Promise<Saved<T>> {
  return withContentLock(async () => {
    const config = githubConfig();
    if (!config) {
      const tx = new ContentTx(filesSnapshot);
      const value = await work(tx);
      writeFiles(tx.changes());
      return { value, commit: null };
    }
    const uploads = new Map((options.uploads ?? []).map((u) => [u.path, u.sha]));
    for (let attempt = 1; ; attempt++) {
      const tree = await loadTree(config, await headCommit(config));
      const tx = new ContentTx(githubSnapshot(config, tree), uploads);
      const value = await work(tx);
      const changes = tx.changes();
      if (!changes.length) return { value, commit: null };
      try {
        const commit = await commitChanges(config, tree, changes, `${options.message(value)}\n\nSaved from the Synapse admin area.`);
        return { value, commit };
      } catch (error) {
        if (!(error instanceof GitHubConflict)) throw error;
        if (attempt >= 3) {
          throw new StoreError(storeErrorMessage("conflict"), "conflict");
        }
      }
    }
  });
}
