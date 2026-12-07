/**
 * Capture real screenshots of each project's live website.
 *
 *   npm run capture                  every project with a liveUrl
 *   npm run capture -- uvalid        one project
 *   npm run capture -- --dry-run     capture, but do not update the content files
 *
 * For each project this saves, under public/work/<slug>/:
 *   desktop.jpg  full-page capture at 1440px wide (capped at 9000px tall) — shown
 *                scrolling inside the browser frame
 *   mobile.jpg   first screen at 390×844 (@2x)
 * and writes their paths, dimensions and alt text into content/projects/<slug>.json,
 * replacing the typographic placeholder covers.
 *
 * Captures are of the client's public website, used to present work Synapse delivered.
 * Confirm with the client that their site may be shown before publishing, and review
 * every capture (cookie banners, personal data, test content) before committing.
 *
 * Requires network access to the live sites. Playwright's Chromium must be installed
 * (`npx playwright install chromium`) unless one is already available.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(import.meta.dirname, "..");
const PROJECTS = path.join(ROOT, "content", "projects");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const only = args.filter((a) => !a.startsWith("--"));
const MAX_HEIGHT = 9000;

const projects = fs
  .readdirSync(PROJECTS)
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ file: path.join(PROJECTS, f), data: JSON.parse(fs.readFileSync(path.join(PROJECTS, f), "utf8")) }))
  .filter(({ data }) => data.liveUrl && (!only.length || only.includes(data.slug)));

if (!projects.length) {
  console.log(only.length ? `No project with a live URL matches: ${only.join(", ")}` : "No projects have a liveUrl yet.");
  process.exit(0);
}

/** Scroll the page so lazy-loaded media and scroll-triggered content render. */
async function settle(page) {
  await page.evaluate(async () => {
    const step = Math.max(400, window.innerHeight * 0.7);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);
}

/** Hide common cookie/consent overlays so they do not cover the capture. */
async function hideOverlays(page) {
  await page.addStyleTag({
    content: `[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[aria-label*="cookie" i]{display:none!important}`,
  });
}

const browser = await chromium.launch();
let failures = 0;

for (const { file, data } of projects) {
  const dir = path.join(ROOT, "public", "work", data.slug);
  fs.mkdirSync(dir, { recursive: true });
  console.log(`\n${data.title} — ${data.liveUrl}`);

  try {
    // Desktop, full page.
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    const dp = await desktop.newPage();
    await dp.goto(data.liveUrl, { waitUntil: "networkidle", timeout: 60_000 });
    await hideOverlays(dp);
    await settle(dp);
    const fullHeight = await dp.evaluate(() => document.documentElement.scrollHeight);
    const height = Math.min(fullHeight, MAX_HEIGHT);
    const desktopPath = path.join(dir, "desktop.jpg");
    await dp.screenshot({ path: desktopPath, type: "jpeg", quality: 82, fullPage: true, clip: { x: 0, y: 0, width: 1440, height } });
    await desktop.close();
    console.log(`  desktop.jpg  1440×${height}${fullHeight > MAX_HEIGHT ? ` (cropped from ${fullHeight})` : ""}`);

    // Mobile, first screen.
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const mp = await mobile.newPage();
    await mp.goto(data.liveUrl, { waitUntil: "networkidle", timeout: 60_000 });
    await hideOverlays(mp);
    await settle(mp);
    const mobilePath = path.join(dir, "mobile.jpg");
    await mp.screenshot({ path: mobilePath, type: "jpeg", quality: 85 });
    await mobile.close();
    console.log("  mobile.jpg   780×1688");

    if (!dryRun) {
      data.media.desktop = {
        src: `/work/${data.slug}/desktop.jpg`,
        alt: `The ${data.title} website on desktop.`,
        width: 1440,
        height,
      };
      data.media.mobile = {
        src: `/work/${data.slug}/mobile.jpg`,
        alt: `The ${data.title} website on a mobile phone.`,
        width: 780,
        height: 1688,
      };
      // The images are now real captures; keep "media" pending until someone has reviewed them.
      data.review.pending = Array.from(new Set([...(data.review.pending ?? []), "media"]));
      fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
      console.log(`  updated ${path.relative(ROOT, file)}`);
    }
  } catch (err) {
    failures++;
    console.error(`  ✗ ${err.message.split("\n")[0]}`);
  }
}

await browser.close();
console.log(failures ? `\n${failures} capture(s) failed.` : "\nDone. Review the images, then remove \"media\" from review.pending.");
process.exit(failures ? 1 : 0);
