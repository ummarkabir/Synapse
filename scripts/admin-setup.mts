/**
 * Sets up the admin login: asks for an email address and password, then writes
 * ADMIN_EMAIL, ADMIN_PASSWORD_HASH and ADMIN_SESSION_SECRET to .env.local.
 *
 *   npm run admin:setup
 *
 * The password itself is never stored, only a scrypt hash. Other lines in .env.local are
 * kept. For automation, set ADMIN_SETUP_EMAIL and ADMIN_SETUP_PASSWORD instead of typing.
 * Restart `npm run dev` (or the production server) afterwards.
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

function readEnv(): string[] {
  try {
    return fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/);
  } catch {
    return [];
  }
}

function upsert(lines: string[], key: string, value: string | null) {
  const index = lines.findIndex((l) => l.startsWith(`${key}=`));
  if (value === null) {
    if (index >= 0) lines.splice(index, 1);
    return;
  }
  if (index >= 0) lines[index] = `${key}=${value}`;
  else lines.push(`${key}=${value}`);
}

async function main() {
  console.log("\nSynapse admin setup\n");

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

  const lines = readEnv();
  const hadSecret = lines.some((l) => /^ADMIN_SESSION_SECRET=.{32,}$/.test(l));
  if (!lines.some((l) => l.includes("Synapse admin"))) {
    if (lines.length && lines.at(-1) !== "") lines.push("");
    lines.push("# Synapse admin (written by `npm run admin:setup`; keep this file private)");
  }
  upsert(lines, "ADMIN_EMAIL", email.toLowerCase());
  upsert(lines, "ADMIN_PASSWORD_HASH", hashPassword(password));
  upsert(lines, "ADMIN_PASSWORD", null);
  if (!hadSecret) upsert(lines, "ADMIN_SESSION_SECRET", randomBytes(48).toString("base64url"));

  fs.writeFileSync(ENV_FILE, `${lines.join("\n").replace(/\n+$/, "")}\n`, { mode: 0o600 });
  fs.chmodSync(ENV_FILE, 0o600);

  console.log(`\nSaved to .env.local. Restart the site, then sign in at /admin with ${email.toLowerCase()}.\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
