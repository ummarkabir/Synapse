import "server-only";

import { StoreError, storeErrorMessage, type StoreErrorCode } from "./store-errors";

/**
 * Saving to GitHub: a small client for the Git Data API.
 *
 * Every save becomes one commit on the configured branch, however many files it touches,
 * so the repository is always in a state the site can build from. A host that deploys
 * from that branch (Vercel, Netlify, Render…) then rebuilds the live site.
 *
 *   ADMIN_GITHUB_REPO     owner/name, e.g. Aako78/Synapse (a github.com URL also works)
 *   ADMIN_GITHUB_TOKEN    fine-grained token with Contents: Read and write on that repository
 *   ADMIN_GITHUB_BRANCH   the branch the live site deploys from (default: the repository's
 *                         default branch, which is what hosts deploy to production from)
 *   ADMIN_GITHUB_API_URL  only for GitHub Enterprise or testing (default: https://api.github.com)
 */

export type GitHubConfig = {
  repo: string;
  /** Null: the repository's default branch (see branchOf). */
  branch: string | null;
  token: string;
  apiUrl: string;
};

export type GitHubSetting = { ok: true; config: GitHubConfig } | { ok: false; repo: string; branch: string | null; problem: string };

/** Null when GitHub saving is not configured at all (changes are saved to files). */
export function getGitHubSetting(): GitHubSetting | null {
  const rawRepo = process.env.ADMIN_GITHUB_REPO?.trim();
  if (!rawRepo) return null;
  const repo = rawRepo
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");
  const branch = process.env.ADMIN_GITHUB_BRANCH?.trim() || null;
  const token = process.env.ADMIN_GITHUB_TOKEN?.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return { ok: false, repo: rawRepo, branch, problem: "ADMIN_GITHUB_REPO should look like owner/name, for example Aako78/Synapse." };
  }
  if (branch && (!/^[\w./-]+$/.test(branch) || branch.includes(".."))) {
    return { ok: false, repo, branch, problem: "ADMIN_GITHUB_BRANCH is not a valid branch name." };
  }
  if (!token) return { ok: false, repo, branch, problem: "ADMIN_GITHUB_TOKEN is not set, so changes can’t be saved to GitHub." };
  const apiUrl = (process.env.ADMIN_GITHUB_API_URL?.trim() || "https://api.github.com").replace(/\/+$/, "");
  return { ok: true, config: { repo, branch, token, apiUrl } };
}

/* -------------------------------------------------------------------------- */
/* Requests and errors                                                        */
/* -------------------------------------------------------------------------- */

/** The branch moved on since it was read: someone else saved first. Safe to retry. */
export class GitHubConflict extends Error {}

type Method = "GET" | "POST" | "PATCH";

const refPath = (branch: string) => branch.split("/").map(encodeURIComponent).join("/");

const fail = (code: StoreErrorCode, config: GitHubConfig) => new StoreError(storeErrorMessage(code, config), code);

const defaultBranches = new Map<string, { name: string; at: number }>();

/**
 * The branch changes are saved to: ADMIN_GITHUB_BRANCH, or else the repository's default
 * branch, asked of GitHub and remembered for ten minutes.
 */
export async function branchOf(config: GitHubConfig): Promise<string> {
  if (config.branch) return config.branch;
  const key = `${config.apiUrl}/${config.repo}`;
  const known = defaultBranches.get(key);
  if (known && Date.now() - known.at < 10 * 60_000) return known.name;
  const { default_branch: name } = await request<{ default_branch?: string }>(config, "GET", "");
  if (!name) throw fail("github-failed", config);
  defaultBranches.set(key, { name, at: Date.now() });
  return name;
}

type OnBranch = GitHubConfig & { branch: string };

const onBranch = async (config: GitHubConfig): Promise<OnBranch> => ({ ...config, branch: await branchOf(config) });

/** The repository's web address (github.com, or the GitHub Enterprise host). */
export function repoUrl(config: Pick<GitHubConfig, "repo" | "apiUrl">) {
  const web = config.apiUrl === "https://api.github.com" ? "https://github.com" : config.apiUrl.replace(/\/api\/v3$/, "");
  return `${web}/${config.repo}`;
}

export function commitUrl(config: Pick<GitHubConfig, "repo" | "apiUrl">, sha: string) {
  return `${repoUrl(config)}/commit/${sha}`;
}

async function request<T>(config: GitHubConfig, method: Method, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}/repos/${config.repo}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${config.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "synapse-admin",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw fail("github-unavailable", config);
  }
  if (res.ok) return (await res.json()) as T;
  throw await explain(config, res, method, path);
}

async function explain(config: GitHubConfig, res: Response, method: Method, path: string): Promise<Error> {
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  const message = data.message ?? "";
  if (res.status === 401) return fail("github-auth", config);
  if ((res.status === 403 || res.status === 429) && (res.headers.get("x-ratelimit-remaining") === "0" || res.headers.has("retry-after") || /rate limit/i.test(message))) {
    return fail("github-rate", config);
  }
  if (res.status === 422 && path.startsWith("/git/refs/")) {
    if (/fast.?forward/i.test(message)) return new GitHubConflict(message);
    if (/protected/i.test(message)) return fail("github-protected", config);
  }
  if (res.status === 403) return fail("github-access", config);
  if (res.status === 404) {
    // A missing branch and a repository the token can't see both answer 404: tell them apart.
    if (path.startsWith("/git/ref/")) {
      const repoVisible = await fetch(`${config.apiUrl}/repos/${config.repo}`, {
        headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${config.token}`, "User-Agent": "synapse-admin" },
        cache: "no-store",
      }).then((r) => r.ok, () => false);
      if (repoVisible) return fail("github-branch", config);
    }
    return fail("github-access", config);
  }
  if (res.status >= 500) return fail("github-unavailable", config);
  console.error(`[admin] GitHub ${method} ${path} failed: ${res.status} ${message}`);
  return fail("github-failed", config);
}

/* -------------------------------------------------------------------------- */
/* Reading                                                                    */
/* -------------------------------------------------------------------------- */

export type GitTree = { commit: string; tree: string; files: Map<string, string> };

// Commits, trees and blobs never change once created, so they are cached by SHA.
const trees = new Map<string, GitTree>();
const blobs = new Map<string, Buffer>();
let blobBytes = 0;
const MAX_CACHED_BLOB_BYTES = 32 * 1024 * 1024;

function remember<K, V>(map: Map<K, V>, key: K, value: V, limit: number) {
  map.set(key, value);
  while (map.size > limit) map.delete(map.keys().next().value as K);
}

// GitHub can briefly serve the previous branch head right after an update. Remembering
// the commit this server just made keeps the editor from showing the old version.
let lastCommit: { repo: string; branch: string; sha: string; parent: string; at: number } | null = null;

export async function headCommit(settings: GitHubConfig): Promise<string> {
  const config = await onBranch(settings);
  const ref = await request<{ object: { sha: string } }>(config, "GET", `/git/ref/heads/${refPath(config.branch)}`);
  const sha = ref.object.sha;
  if (
    lastCommit &&
    lastCommit.repo === config.repo &&
    lastCommit.branch === config.branch &&
    lastCommit.parent === sha &&
    Date.now() - lastCommit.at < 60_000
  ) {
    return lastCommit.sha;
  }
  return sha;
}

export async function loadTree(config: GitHubConfig, commit: string): Promise<GitTree> {
  const cached = trees.get(`${config.repo}@${commit}`);
  if (cached) return cached;
  const { tree } = await request<{ tree: { sha: string } }>(config, "GET", `/git/commits/${commit}`);
  const listing = await request<{ tree: { path: string; type: string; sha: string }[]; truncated: boolean }>(
    config,
    "GET",
    `/git/trees/${tree.sha}?recursive=1`,
  );
  if (listing.truncated) console.warn("[admin] GitHub returned a truncated file list; very large repositories are not supported.");
  const files = new Map(listing.tree.filter((e) => e.type === "blob").map((e) => [e.path, e.sha]));
  const result = { commit, tree: tree.sha, files };
  remember(trees, `${config.repo}@${commit}`, result, 8);
  return result;
}

export async function readBlob(config: GitHubConfig, sha: string): Promise<Buffer> {
  const cached = blobs.get(sha);
  if (cached) return cached;
  const blob = await request<{ content: string; encoding: string }>(config, "GET", `/git/blobs/${sha}`);
  const buffer = blob.encoding === "base64" ? Buffer.from(blob.content, "base64") : Buffer.from(blob.content, "utf8");
  if (buffer.length < 4 * 1024 * 1024) {
    blobs.set(sha, buffer);
    blobBytes += buffer.length;
    for (const [key, value] of blobs) {
      if (blobBytes <= MAX_CACHED_BLOB_BYTES) break;
      blobs.delete(key);
      blobBytes -= value.length;
    }
  }
  return buffer;
}

/* -------------------------------------------------------------------------- */
/* Writing                                                                    */
/* -------------------------------------------------------------------------- */

export async function createBlob(config: GitHubConfig, content: Buffer): Promise<string> {
  const blob = await request<{ sha: string }>(config, "POST", "/git/blobs", { content: content.toString("base64"), encoding: "base64" });
  return blob.sha;
}

export type GitChange = { path: string; content: string } | { path: string; sha: string } | { path: string; remove: true };

export type CommitResult = { sha: string; url: string };

/** Creates one commit on top of `base` and moves the branch to it, unless the branch has moved. */
export async function commitChanges(settings: GitHubConfig, base: GitTree, changes: GitChange[], message: string): Promise<CommitResult> {
  const config = await onBranch(settings);
  const entries = changes.map((c) =>
    "content" in c
      ? { path: c.path, mode: "100644", type: "blob", content: c.content }
      : "sha" in c
        ? { path: c.path, mode: "100644", type: "blob", sha: c.sha }
        : { path: c.path, mode: "100644", type: "blob", sha: null },
  );
  const tree = await request<{ sha: string }>(config, "POST", "/git/trees", { base_tree: base.tree, tree: entries });
  const commit = await request<{ sha: string; html_url?: string }>(config, "POST", "/git/commits", {
    message,
    tree: tree.sha,
    parents: [base.commit],
  });
  await request(config, "PATCH", `/git/refs/heads/${refPath(config.branch)}`, { sha: commit.sha, force: false });
  lastCommit = { repo: config.repo, branch: config.branch, sha: commit.sha, parent: base.commit, at: Date.now() };
  return { sha: commit.sha, url: commit.html_url ?? commitUrl(config, commit.sha) };
}

/* -------------------------------------------------------------------------- */
/* Public image fallback                                                      */
/* -------------------------------------------------------------------------- */

let publicHead: { key: string; sha: string; at: number } | null = null;

/**
 * Reads a file from the branch for the /uploads route, so an image saved through the admin
 * area shows up before the host has rebuilt. The branch head is looked up at most every
 * 30 seconds, so requests for missing files can't run up GitHub's request limit.
 */
export async function readPublishedFile(config: GitHubConfig, path: string): Promise<Buffer | null> {
  const key = `${config.repo}#${config.branch}`;
  if (!publicHead || publicHead.key !== key || Date.now() - publicHead.at > 30_000) {
    publicHead = { key, sha: await headCommit(config), at: Date.now() };
  }
  const tree = await loadTree(config, publicHead.sha);
  const sha = tree.files.get(path);
  return sha ? readBlob(config, sha) : null;
}
