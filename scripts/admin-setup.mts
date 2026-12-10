/**
 * Sets up the admin area:
 *   1. the login: asks for an email address and password, then writes ADMIN_EMAIL,
 *      ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET to .env.local;
 *   2. optionally, saving to GitHub: asks for the repository and an access token, checks
 *      them with GitHub, then writes ADMIN_GITHUB_REPO, ADMIN_GITHUB_TOKEN and (only if a
 *      branch other than the repository's default is chosen) ADMIN_GITHUB_BRANCH.
 *
 *   npm run admin:setup
 *
 * Run it again to change either; whatever is already set up can be kept. The password
 * itself is never stored, only a scrypt hash. Other lines in .env.local are kept.
 * For automation, set ADMIN_SETUP_EMAIL and ADMIN_SETUP_PASSWORD (and optionally
 * ADMIN_SETUP_GITHUB_REPO, ADMIN_SETUP_GITHUB_TOKEN, ADMIN_SETUP_GITHUB_BRANCH) instead of
 * typing. Restart `npm run dev` (or the production server) afterwards.
 */

import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";

import { hashPassword } from "../src/lib/admin/password.ts";

const ENV_FILE = path.join(process.cwd(), ".env.local");
const MIN_LENGTH = 12;

async function askVisible(prompt: string) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(prompt)).trim();
  } finally {
    rl.close();
  }
}

function askHidden(prompt: string): Promise<string> {
  const stdin = process.stdin;
  process.stdout.write(prompt);
  if (!stdin.isTTY) return askVisible("");
  return new Promise((resolve) => {
    let value = "";
    const done = (result: string | null) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      process.stdout.write("\n");
      if (result === null) process.exit(130);
      resolve(result);
    };
    const onData = (chunk: string) => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") return done(value);
        if (c === "\u0003") return done(null);
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else if (c >= " ") value += c;
      }
    };
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function askYesNo(prompt: string, otherwise: boolean) {
  for (;;) {
    const answer = (await askVisible(prompt)).toLowerCase();
    if (!answer) return otherwise;
    if (["y", "yes"].includes(answer)) return true;
    if (["n", "no"].includes(answer)) return false;
    console.log("  Please answer y or n.");
  }
}

function readEnv(): string[] {
  try {
    return fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/);
  } catch {
    return [];
  }
}

const valueOf = (lines: string[], key: string) => lines.find((l) => l.startsWith(`${key}=`))?.slice(key.length + 1).trim() || null;

function upsert(lines: string[], key: string, value: string | null) {
  const index = lines.findIndex((l) => l.startsWith(`${key}=`));
  if (value === null) {
    if (index >= 0) lines.splice(index, 1);
    return;
  }
  if (index >= 0) lines[index] = `${key}=${value}`;
  else lines.push(`${key}=${value}`);
}

/* -------------------------------------------------------------------------- */
/* Saving to GitHub                                                           */
/* -------------------------------------------------------------------------- */

type GitHubAnswer = { repo: string; token: string; branch: string | null; defaultBranch: string | null };
type Check = { ok: true; defaultBranch: string } | { ok: false; field: "repo" | "token" | null; message: string };

// ADMIN_GITHUB_API_URL: only for GitHub Enterprise or testing, as in the app.
const API = (process.env.ADMIN_GITHUB_API_URL?.trim() || "https://api.github.com").replace(/\/+$/, "");

async function github(pathname: string, token: string) {
  return fetch(`${API}${pathname}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "synapse-admin-setup",
    },
    signal: AbortSignal.timeout(15_000),
  });
}

const repoName = (value: string) =>
  value
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");

/** Checks the token can see the repository, and finds its default branch. Nothing is changed. */
async function checkRepo(repo: string, token: string): Promise<Check> {
  try {
    const res = await github(`/repos/${repo}`, token);
    if (res.ok) {
      const data = (await res.json()) as { default_branch?: string };
      return { ok: true, defaultBranch: data.default_branch ?? "main" };
    }
    if (res.status === 401) return { ok: false, field: "token", message: "GitHub didn’t accept that token. Check you copied all of it, and that it hasn’t expired." };
    if (res.status === 404 || res.status === 403) {
      return { ok: false, field: "repo", message: `The token can’t see ${repo}. Check the name, and that the token was given access to this repository.` };
    }
    return { ok: false, field: null, message: `GitHub answered ${res.status}, so the details couldn’t be checked.` };
  } catch {
    return { ok: false, field: null, message: "GitHub couldn’t be reached, so the details couldn’t be checked." };
  }
}

async function branchExists(repo: string, branch: string, token: string) {
  try {
    const res = await github(`/repos/${repo}/branches/${branch.split("/").map(encodeURIComponent).join("/")}`, token);
    return res.ok ? true : res.status === 404 ? false : null;
  } catch {
    return null;
  }
}

async function askGitHub(current: string | null): Promise<GitHubAnswer | null> {
  console.log(
    [
      "",
      "Saving to GitHub (optional)",
      "  Changes made in the admin area can be saved straight to your GitHub repository, one",
      "  commit per change. A host that deploys from it (such as Vercel) then updates the live",
      "  website by itself. You need a fine-grained access token for the repository with",
      "  “Contents” set to “Read and write” (README › Saving to GitHub explains how).",
      "",
    ].join("\n"),
  );
  const wanted = current
    ? await askYesNo(`Keep saving changes to ${current}? (Y/n) `, true).then((keep) => (keep ? "keep" : "change"))
    : (await askYesNo("Save changes straight to GitHub? (y/N) ", false))
      ? "change"
      : "skip";
  if (wanted === "keep") return null;
  if (wanted === "skip") return null;

  let repo = "";
  let token = "";
  let defaultBranch: string | null = null;
  for (;;) {
    while (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
      const answer = await askVisible(`Repository (owner/name, for example Aako78/Synapse${current ? "; leave empty to stop saving to GitHub" : ""}): `);
      if (!answer && current) return { repo: "", token: "", branch: null, defaultBranch: null };
      repo = repoName(answer);
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) console.log("  That should look like owner/name, or be the repository’s github.com address.");
    }
    while (!token) {
      token = (await askHidden("Access token (it won’t show as you type or paste): ")).trim();
      if (/\s/.test(token)) {
        console.log("  A token has no spaces. Try pasting it again.");
        token = "";
      }
    }
    process.stdout.write("  Checking with GitHub… ");
    const check = await checkRepo(repo, token);
    if (check.ok) {
      console.log(`done: ${repo} can be reached, and its default branch is ${check.defaultBranch}.`);
      defaultBranch = check.defaultBranch;
      break;
    }
    console.log(`\n  ${check.message}`);
    if (check.field === null) {
      if (await askYesNo("  Save these details anyway? (y/N) ", false)) break;
    }
    if (check.field !== "token") repo = "";
    token = "";
  }

  let branch: string | null = null;
  for (;;) {
    const answer = await askVisible(
      `Branch your live site deploys from (press Enter for ${defaultBranch ? `the default, ${defaultBranch}` : "the repository’s default branch"}): `,
    );
    if (!answer || answer === defaultBranch) break;
    if (!/^[\w./-]+$/.test(answer) || answer.includes("..")) {
      console.log("  That isn’t a valid branch name.");
      continue;
    }
    const exists = await branchExists(repo, answer, token);
    if (exists === false) {
      console.log(`  There’s no ${answer} branch in ${repo}.`);
      continue;
    }
    branch = answer;
    break;
  }
  return { repo, token, branch, defaultBranch };
}

/* -------------------------------------------------------------------------- */

async function main() {
  console.log("\nSynapse admin setup\n");
  const automated = Boolean(process.env.ADMIN_SETUP_EMAIL && process.env.ADMIN_SETUP_PASSWORD);
  const lines = readEnv();
  const currentEmail = valueOf(lines, "ADMIN_EMAIL");
  const keepLogin =
    !automated && Boolean(currentEmail && valueOf(lines, "ADMIN_PASSWORD_HASH")) && (await askYesNo(`Keep signing in as ${currentEmail}? (Y/n) `, true));
  if (!keepLogin) await askLogin(lines);

  let saving: GitHubAnswer | null = null;
  if (automated) {
    const repo = repoName(process.env.ADMIN_SETUP_GITHUB_REPO ?? "");
    const token = process.env.ADMIN_SETUP_GITHUB_TOKEN?.trim() ?? "";
    if (repo && token) saving = { repo, token, branch: process.env.ADMIN_SETUP_GITHUB_BRANCH?.trim() || null, defaultBranch: null };
  } else {
    saving = await askGitHub(valueOf(lines, "ADMIN_GITHUB_REPO"));
  }
  if (saving) {
    upsert(lines, "ADMIN_GITHUB_REPO", saving.repo || null);
    upsert(lines, "ADMIN_GITHUB_TOKEN", saving.token || null);
    upsert(lines, "ADMIN_GITHUB_BRANCH", saving.branch);
  }

  if (!lines.some((l) => l.includes("Synapse admin"))) {
    const at = lines.findIndex((l) => l.startsWith("ADMIN_"));
    lines.splice(at < 0 ? lines.length : at, 0, "# Synapse admin (written by `npm run admin:setup`; keep this file private)");
  }
  fs.writeFileSync(ENV_FILE, `${lines.join("\n").replace(/^\n+/, "").replace(/\n+$/, "")}\n`, { mode: 0o600 });
  fs.chmodSync(ENV_FILE, 0o600);

  const email = valueOf(lines, "ADMIN_EMAIL");
  const repo = valueOf(lines, "ADMIN_GITHUB_REPO");
  const branch = valueOf(lines, "ADMIN_GITHUB_BRANCH") ?? saving?.defaultBranch ?? null;
  console.log(`\nSaved to .env.local. Restart the site, then sign in at /admin with ${email}.`);
  if (!repo) {
    console.log("Changes made in the admin area are saved to this copy’s files.\n");
    return;
  }
  console.log(`Changes made in the admin area are saved to GitHub, in ${repo}${branch ? ` on the ${branch} branch` : ""}.`);
  const names = ["ADMIN_EMAIL", "ADMIN_PASSWORD_HASH", "ADMIN_SESSION_SECRET", "ADMIN_GITHUB_REPO", "ADMIN_GITHUB_TOKEN", "ADMIN_GITHUB_BRANCH"].filter((k) =>
    valueOf(lines, k),
  );
  console.log(
    [
      "",
      "To use the admin area on your live website too, add these to your host’s environment",
      "variables (on Vercel: your project › Settings › Environment Variables), then redeploy:",
      ...names.map((k) => `  ${k}`),
    ].join("\n"),
  );
  if (!automated && (await askYesNo("\nShow their values now, to copy across? They include your token: don’t share them. (y/N) ", false))) {
    console.log(`\n${names.map((k) => `${k}=${valueOf(lines, k)}`).join("\n")}`);
  }
  console.log("");
}

async function askLogin(lines: string[]) {
  let email = process.env.ADMIN_SETUP_EMAIL?.trim() ?? "";
  while (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    if (email) console.log("  That doesn’t look like an email address.");
    email = await askVisible("Email address you will sign in with: ");
  }

  let password = process.env.ADMIN_SETUP_PASSWORD ?? "";
  if (password && password.length < MIN_LENGTH) {
    console.error(`ADMIN_SETUP_PASSWORD must be at least ${MIN_LENGTH} characters.`);
    process.exit(1);
  }
  while (!password) {
    const first = await askHidden(`Choose a password (at least ${MIN_LENGTH} characters): `);
    if (first.length < MIN_LENGTH) {
      console.log(`  Too short. Use at least ${MIN_LENGTH} characters; a few unrelated words work well.`);
      continue;
    }
    const second = await askHidden("Type the password again: ");
    if (first !== second) {
      console.log("  The passwords didn’t match. Try again.");
      continue;
    }
    password = first;
  }

  const hadSecret = lines.some((l) => /^ADMIN_SESSION_SECRET=.{32,}$/.test(l));
  if (!lines.some((l) => l.includes("Synapse admin"))) {
    if (lines.length && lines.at(-1) !== "") lines.push("");
    lines.push("# Synapse admin (written by `npm run admin:setup`; keep this file private)");
  }
  upsert(lines, "ADMIN_EMAIL", email.toLowerCase());
  upsert(lines, "ADMIN_PASSWORD_HASH", hashPassword(password));
  upsert(lines, "ADMIN_PASSWORD", null);
  if (!hadSecret) upsert(lines, "ADMIN_SESSION_SECRET", randomBytes(48).toString("base64url"));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
