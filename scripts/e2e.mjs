/**
 * End-to-end checks for the whole site.
 *
 *   npm run build && npm run test:e2e
 *
 * Starts the production server (or uses E2E_BASE_URL), then:
 *   • crawls every internal link from the home page and checks each page loads without
 *     console errors, has one h1, a title, description and canonical, valid JSON-LD and
 *     no horizontal overflow at desktop, tablet and mobile widths;
 *   • checks every internal link and on-page anchor resolves, and external links are safe;
 *   • runs axe-core (WCAG 2.2 A/AA) on every page at each width;
 *   • exercises navigation, the mobile menu, the work filter, the capabilities accordion,
 *     the skip link, back-to-top, reduced motion, JavaScript-off rendering and the
 *     enquiry form (validation, prefill and a real submission);
 *   • saves full-page screenshots to test-results/screens for visual review;
 *   • tests the admin area: sign-in, access control, accessibility of every admin screen,
 *     and (on the server it starts) editing, adding, showing, reordering and deleting a
 *     company, uploading a screenshot, and editing an ecosystem profile and the contact
 *     details, checking each change reaches the public pages. content/ and public/uploads
 *     are copied first and put back afterwards, even if a check fails;
 *   • tests saving to GitHub against a mock of the GitHub API (scripts/github-mock.mjs):
 *     one commit per change, uploads, concurrent commits, refusals, and no local writes.
 *
 * Environment:
 *   E2E_BASE_URL          test an already-running server instead of starting one
 *   E2E_EXPECT_DELIVERY=1 the server has a delivery provider configured — expect a
 *                         confirmed submission with a reference; otherwise expect the
 *                         form to report honestly that the message was not sent
 *   E2E_SCREENSHOTS=0     skip screenshots
 *   E2E_ADMIN_EMAIL /     sign-in details for the admin checks when testing E2E_BASE_URL
 *   E2E_ADMIN_PASSWORD    (read-only there: nothing is edited on a server this script
 *                         did not start)
 */
import { spawn } from "node:child_process";
import { createHash, randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { startGitHubMock } from "./github-mock.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const ROOT = path.resolve(import.meta.dirname, "..");
const SHOTS = path.join(ROOT, "test-results", "screens");
const PORT = 3100;
const expectDelivery = process.env.E2E_EXPECT_DELIVERY === "1";
const takeScreens = process.env.E2E_SCREENSHOTS !== "0";

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 } },
  tablet: { viewport: { width: 834, height: 1112 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
};

const failures = [];
const warnings = [];
let passed = 0;

const fail = (where, msg) => failures.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
function check(cond, where, msg) {
  if (cond) passed++;
  else fail(where, msg);
  return cond;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Admin sign-in for the run. On a server this script starts, a throwaway login is
 * injected through the environment (it takes precedence over .env.local).
 */
const ADMIN = process.env.E2E_BASE_URL
  ? process.env.E2E_ADMIN_EMAIL && process.env.E2E_ADMIN_PASSWORD
    ? { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD, canWrite: false }
    : null
  : { email: "e2e-admin@example.com", password: randomBytes(18).toString("base64url"), canWrite: true };

/** Same format as src/lib/admin/password.ts. */
function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return ["scrypt", 16384, 8, 1, salt.toString("base64url"), hash.toString("base64url")].join(":");
}

/* ------------------------------------------------------------------------ */
/* Server                                                                   */
/* ------------------------------------------------------------------------ */

/**
 * Starts `next start` with a throwaway admin login. Saving to GitHub is switched off unless
 * `github` is given, so a GitHub setup in .env.local can never receive test edits.
 */
async function startServer({ port = PORT, github = null } = {}) {
  if (process.env.E2E_BASE_URL) return { base: process.env.E2E_BASE_URL.replace(/\/$/, ""), stop: async () => {} };
  if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    console.error("No production build found. Run `npm run build` first, or set E2E_BASE_URL.");
    process.exit(1);
  }
  const inUse = await fetch(`http://localhost:${port}/`).then(() => true, () => false);
  if (inUse) {
    console.error(`Port ${port} is already in use. Stop that server, or set E2E_BASE_URL to test it instead.`);
    process.exit(1);
  }
  const child = spawn(path.join(ROOT, "node_modules", ".bin", "next"), ["start", "-p", String(port)], {
    cwd: ROOT,
    env: {
      CONTACT_RATE_LIMIT: "100",
      ...process.env,
      NODE_ENV: "production",
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD_HASH: hashPassword(ADMIN.password),
      ADMIN_SESSION_SECRET: randomBytes(32).toString("base64url"),
      ADMIN_LOGIN_RATE_LIMIT: "100",
      // Set (even when empty) so values in .env.local are ignored.
      ADMIN_GITHUB_REPO: github?.repo ?? "",
      ADMIN_GITHUB_TOKEN: github?.token ?? "",
      ADMIN_GITHUB_BRANCH: "", // unset: the admin area uses the repository's default branch
      ADMIN_GITHUB_API_URL: github?.url ?? "",
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true, // own process group, so stopping it also stops the next-server child
  });
  const exited = new Promise((resolve) => child.once("exit", resolve));
  const stop = async () => {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      /* already exited */
    }
    await Promise.race([exited, wait(5000)]);
  };
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(base + "/robots.txt");
      if (res.ok) return { base, stop, log: () => log };
    } catch {
      /* not ready yet */
    }
    await wait(500);
  }
  stop();
  console.error("Server did not start:\n" + log);
  process.exit(1);
}

/* ------------------------------------------------------------------------ */
/* Helpers                                                                  */
/* ------------------------------------------------------------------------ */

function watchErrors(page, where, { allow = [] } = {}) {
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !allow.some((re) => re.test(m.text()))) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return () => {
    for (const e of errors) fail(where, `console error — ${e.slice(0, 300)}`);
    if (!errors.length) passed++;
    errors.length = 0;
  };
}

const slugFor = (route) => (route === "/" ? "home" : route.replace(/^\//, "").replace(/[/?=&]/g, "_"));

async function runAxe(page, where) {
  await page.addScriptTag({ content: axeSource });
  const result = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    });
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      tags: v.tags,
      help: v.help,
      nodes: v.nodes.slice(0, 4).map((n) => `${n.target.join(" ")} — ${n.failureSummary?.split("\n").slice(1, 2).join(" ").trim()}`),
    }));
  });
  for (const v of result) {
    const wcag = v.tags.some((t) => /^wcag\d/.test(t));
    const line = `axe ${v.id} (${v.impact}) ${v.help}\n      ${v.nodes.join("\n      ")}`;
    if (wcag) fail(where, line);
    else warn(where, line);
  }
  if (!result.some((v) => v.tags.some((t) => /^wcag\d/.test(t)))) passed++;
}

/** Scroll the whole page so scroll-triggered content and lazy images settle. */
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
}

/* ------------------------------------------------------------------------ */
/* Crawl + per-page checks                                                  */
/* ------------------------------------------------------------------------ */

async function crawl(browser, base) {
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const flush = watchErrors(page, "crawl");

  const queue = ["/"];
  const seen = new Set(queue);
  const routes = [];
  const titles = new Map();
  const externals = new Set();
  const variants = new Set();

  while (queue.length) {
    const route = queue.shift();
    const res = await page.goto(base + route, { waitUntil: "networkidle" });
    if (!check(res?.status() === 200, route, `status ${res?.status()}`)) continue;
    routes.push(route);

    const info = await page.evaluate(() => {
      const meta = (sel) => document.querySelector(sel)?.getAttribute("content") ?? null;
      const links = [...document.querySelectorAll("a[href]")].map((a) => ({
        href: a.getAttribute("href"),
        abs: a.href,
        target: a.getAttribute("target"),
        rel: a.getAttribute("rel") ?? "",
        text: (a.textContent || a.getAttribute("aria-label") || "").trim(),
      }));
      const jsonLd = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => {
        try {
          JSON.parse(s.textContent || "");
          return true;
        } catch {
          return false;
        }
      });
      return {
        title: document.title,
        lang: document.documentElement.lang,
        description: meta('meta[name="description"]'),
        ogImage: meta('meta[property="og:image"]'),
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
        h1: [...document.querySelectorAll("h1")].map((h) => h.textContent?.trim()),
        links,
        jsonLd,
        ids: [...document.querySelectorAll("[id]")].map((e) => e.id),
      };
    });

    check(Boolean(info.title), route, "missing <title>");
    check(info.lang === "en-GB", route, `html lang is "${info.lang}"`);
    check(Boolean(info.description), route, "missing meta description");
    check(Boolean(info.canonical), route, "missing canonical link");
    check(Boolean(info.ogImage), route, "missing og:image");
    check(info.h1.length === 1, route, `expected one h1, found ${info.h1.length}`);
    check(info.jsonLd.every(Boolean), route, "invalid JSON-LD");
    if (titles.has(info.title)) fail(route, `duplicate title with ${titles.get(info.title)}: "${info.title}"`);
    titles.set(info.title, route);

    for (const l of info.links) {
      if (!l.href) continue;
      if (l.href.startsWith("#")) {
        check(l.href === "#" ? false : info.ids.includes(decodeURIComponent(l.href.slice(1))), route, `anchor ${l.href} has no target`);
        continue;
      }
      if (/^(mailto|tel):/.test(l.href)) continue;
      const url = new URL(l.abs);
      if (url.origin !== new URL(base).origin) {
        externals.add(url.href);
        if (l.target === "_blank") check(/noopener|noreferrer/.test(l.rel), route, `external link ${url.href} opens a new tab without rel=noopener`);
        continue;
      }
      if (!l.text) fail(route, `link to ${url.pathname} has no accessible text`);
      // Query-string variants (e.g. /contact?service=…) are the same page: check they resolve, crawl once.
      if (url.search) variants.add(url.pathname + url.search);
      if (!seen.has(url.pathname)) {
        seen.add(url.pathname);
        queue.push(url.pathname);
      }
    }
  }

  for (const v of variants) {
    const res = await fetch(base + v);
    check(res.status === 200, v, `status ${res.status}`);
  }

  flush();
  await ctx.close();
  return { routes, externals };
}

async function pageChecks(browser, base, routes) {
  for (const [name, opts] of Object.entries(VIEWPORTS)) {
    // Reduced motion: every reveal is static, so axe sees final colours and screenshots are complete.
    const ctx = await browser.newContext({ ...opts, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    for (const route of routes) {
      const where = `${route} [${name}]`;
      const flush = watchErrors(page, where);
      await page.goto(base + route, { waitUntil: "networkidle" });
      await scrollThrough(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(overflow <= 1, where, `horizontal overflow of ${overflow}px`);
      const smallTargets = await page.evaluate(() =>
        [...document.querySelectorAll("a, button, input, select, textarea, [role=button]")]
          .filter((el) => {
            // A labelled control's hit area includes its label.
            const label = el.labels?.[0];
            const r = label ? label.getBoundingClientRect() : el.getBoundingClientRect();
            if (!r.width || !r.height) return false;
            const s = getComputedStyle(el);
            if (s.visibility === "hidden" || el.closest("[inert], [aria-hidden=true]") || el.getAttribute("tabindex") === "-1") return false;
            // Inline links within text are exempt from WCAG 2.5.8.
            if (el.tagName === "A" && s.display === "inline") return false;
            return r.width < 24 || r.height < 24;
          })
          .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}" ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`),
      );
      for (const t of smallTargets) warn(where, `target smaller than 24×24: ${t}`);
      await runAxe(page, where);
      if (takeScreens) {
        fs.mkdirSync(path.join(SHOTS, name), { recursive: true });
        await page.screenshot({ path: path.join(SHOTS, name, `${slugFor(route)}.png`), fullPage: true });
      }
      flush();
    }
    await ctx.close();
  }
}

async function statusChecks(base, routes) {
  const expect = async (p, status, type) => {
    const res = await fetch(base + p, { redirect: "manual" });
    check(res.status === status, p, `expected ${status}, got ${res.status}`);
    if (type) check((res.headers.get("content-type") ?? "").includes(type), p, `expected ${type}, got ${res.headers.get("content-type")}`);
    return res;
  };
  await expect("/this-connection-does-not-exist", 404);
  await expect("/work/not-a-project", 404);
  await expect("/ecosystem/not-an-entry", 404);
  await expect("/robots.txt", 200, "text/plain");
  await expect("/manifest.webmanifest", 200, "manifest");
  await expect("/icon.svg", 200, "svg");
  await expect("/apple-icon", 200, "image/png");
  // Social images live in a route group, so Next gives their URLs a hash suffix:
  // read each page's og:image tag and fetch whatever it points to.
  for (const r of ["/", "/about", "/solutions", "/work", "/contact", "/work/fairmont-shark", "/work/uvalid", "/work/stark", "/ecosystem/stark", "/ecosystem/uvalid"]) {
    const html = await (await fetch(base + r)).text();
    const og = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    if (!check(Boolean(og), r, "missing og:image")) continue;
    const { pathname, search } = new URL(og.replaceAll("&amp;", "&"));
    await expect(pathname + search, 200, "image/png");
  }
  const sitemap = await (await expect("/sitemap.xml", 200, "xml")).text();
  for (const r of routes) {
    check(sitemap.includes(`${r === "/" ? "" : r}</loc>`) || sitemap.includes(`${r}</loc>`), "/sitemap.xml", `missing ${r}`);
  }

  // Sections that are switched off must not be published.
  const site = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "site.json"), "utf8"));
  for (const [section, enabled] of Object.entries(site.sections)) {
    if (!enabled && fs.existsSync(path.join(ROOT, "src", "app", "(site)", section))) await expect(`/${section}`, 404);
  }

  const headers = (await fetch(base + "/")).headers;
  for (const h of ["content-security-policy", "x-content-type-options", "referrer-policy", "x-frame-options", "permissions-policy"]) {
    check(headers.has(h), "headers", `missing ${h}`);
  }
  check(!headers.has("x-powered-by"), "headers", "x-powered-by is exposed");
}

/* ------------------------------------------------------------------------ */
/* Interactions                                                             */
/* ------------------------------------------------------------------------ */

async function navigation(browser, base) {
  const ctx = await browser.newContext(VIEWPORTS.desktop);
  const page = await ctx.newPage();
  const flush = watchErrors(page, "navigation");
  await page.goto(base + "/", { waitUntil: "networkidle" });
  const nav = page.getByRole("navigation", { name: "Primary" });

  for (const [label, href] of [
    ["About", "/about"],
    ["Solutions", "/solutions"],
    ["Our Work", "/work"],
    ["Get in touch", "/contact"],
  ]) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await page.waitForURL(base + href);
    await page.waitForTimeout(1300); // let the transition overlay leave
    const current = await nav.locator('[aria-current="page"]').allTextContents();
    check(current.some((t) => t.includes(label)), `nav → ${href}`, `aria-current not on "${label}" (got ${JSON.stringify(current)})`);
    const blocking = await page.evaluate(() => {
      const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return Boolean(el?.closest("[data-page-transition]"));
    });
    check(!blocking, `nav → ${href}`, "transition overlay still covers the page");
    check(await page.locator("h1").isVisible(), `nav → ${href}`, "h1 not visible after navigation");
    const focused = await page.evaluate(() => document.activeElement?.id);
    check(focused === "main", `nav → ${href}`, `focus not moved to main after navigation (on #${focused})`);
  }
  await nav.getByRole("link", { name: "Synapse, home" }).click();
  await page.waitForURL(base + "/");

  // Browser back/forward still work with the transition layer.
  await page.goBack();
  await page.waitForURL(base + "/contact");
  check(true, "history", "back");

  // Adaptive nav contrast: over a light section the nav turns light.
  await page.goto(base + "/about", { waitUntil: "networkidle" });
  const colourOver = async (theme) => {
    const found = await page.evaluate((t) => {
      const el = document.querySelector(`main [data-theme="${t}"]`);
      if (!el) return false;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 10);
      return true;
    }, theme);
    if (!found) return null;
    await page.waitForTimeout(900);
    return nav.evaluate((n) => getComputedStyle(n).color);
  };
  const onLight = await colourOver("light");
  const onDark = await colourOver("dark");
  if (onLight && onDark) {
    check(onLight !== onDark, "nav contrast", `nav colour does not adapt (light: ${onLight}, dark: ${onDark})`);
  } else warn("nav contrast", "page lacks a light or dark section to compare");

  // Skip link is the first tab stop and moves focus to the main content.
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
  check(first === "Skip to content", "skip link", `first tab stop is "${first}"`);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  check((await page.evaluate(() => document.activeElement?.id)) === "main", "skip link", "focus did not move to main");

  // Back to top.
  await page.goto(base + "/about", { waitUntil: "networkidle" });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: /back to top/i }).click();
  await page.waitForTimeout(2200);
  check((await page.evaluate(() => window.scrollY)) < 5, "back to top", "page did not return to the top");

  flush();
  await ctx.close();
}

async function mobileMenu(browser, base) {
  const ctx = await browser.newContext(VIEWPORTS.mobile);
  const page = await ctx.newPage();
  const flush = watchErrors(page, "mobile menu");
  await page.goto(base + "/", { waitUntil: "networkidle" });
  const nav = page.getByRole("navigation", { name: "Primary" });
  const toggle = nav.getByRole("button", { name: "Menu" });
  check(await toggle.isVisible(), "mobile menu", "toggle not visible");
  check((await toggle.getAttribute("aria-expanded")) === "false", "mobile menu", "starts expanded");
  check(!(await nav.getByRole("link", { name: "About", exact: true }).isVisible()), "mobile menu", "links visible while closed");

  await toggle.click();
  const close = nav.getByRole("button", { name: "Close" });
  check((await close.getAttribute("aria-expanded")) === "true", "mobile menu", "aria-expanded not true when open");
  await page.waitForTimeout(800);
  check(await nav.getByRole("link", { name: "About", exact: true }).isVisible(), "mobile menu", "links not visible when open");

  // Focus stays inside the menu.
  let escaped = false;
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    escaped ||= await page.evaluate(() => !document.activeElement?.closest("nav"));
  }
  check(!escaped, "mobile menu", "focus escaped the open menu");

  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check((await toggle.getAttribute("aria-expanded")) === "false", "mobile menu", "Escape did not close");
  check(await toggle.evaluate((el) => el === document.activeElement), "mobile menu", "focus not returned to toggle");

  // Navigate from the menu.
  await toggle.click();
  await page.waitForTimeout(700);
  await nav.getByRole("link", { name: "Our Work", exact: true }).click();
  await page.waitForURL(base + "/work");
  await page.waitForTimeout(1300);
  check((await nav.getByRole("button", { name: "Menu" }).getAttribute("aria-expanded")) === "false", "mobile menu", "menu stays open after navigating");
  check(await page.locator("h1").isVisible(), "mobile menu", "h1 hidden after navigating");

  flush();
  await ctx.close();
}

async function workFilter(browser, base) {
  const ctx = await browser.newContext(VIEWPORTS.desktop);
  const page = await ctx.newPage();
  const flush = watchErrors(page, "work filter");
  await page.goto(base + "/work", { waitUntil: "networkidle" });
  const group = page.getByRole("group", { name: "Filter projects by category" });
  const buttons = group.getByRole("button");
  const count = await buttons.count();
  check(count >= 2, "work filter", "no filter buttons");
  const total = await page.locator("[data-filters]").count();

  for (let i = 1; i < count; i++) {
    const btn = buttons.nth(i);
    const label = (await btn.textContent())?.replace(/\d+$/, "").trim();
    const expected = Number((await btn.locator("sup").textContent())?.trim());
    await btn.click();
    await page.waitForTimeout(250);
    check((await btn.getAttribute("aria-pressed")) === "true", `filter ${label}`, "not pressed after click");
    const visible = await page.locator("[data-filters]").evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== "none").length);
    check(visible === expected, `filter ${label}`, `${visible} projects visible, expected ${expected}`);
    check(/category=/.test(page.url()), `filter ${label}`, "URL not updated");
    const live = await page.getByText(/^Showing \d+ of \d+/).textContent();
    check(live?.includes(`Showing ${expected} of ${total}`), `filter ${label}`, `live count reads "${live}"`);
  }
  await buttons.first().click();
  await page.waitForTimeout(250);
  check(!/category=/.test(page.url()), "filter all", "URL still filtered");

  // Deep links restore the filter.
  await page.goto(base + "/work?category=digital-platforms", { waitUntil: "networkidle" });
  const pressed = await group.locator('[aria-pressed="true"]').textContent();
  check(/Digital Platforms/.test(pressed ?? ""), "filter deep link", `pressed filter is "${pressed}"`);

  flush();
  await ctx.close();
}

async function accordion(browser, base) {
  const ctx = await browser.newContext(VIEWPORTS.desktop);
  const page = await ctx.newPage();
  const flush = watchErrors(page, "accordion");
  await page.goto(base + "/", { waitUntil: "networkidle" });
  const triggers = page.locator('button[aria-controls^="cap-panel-"]');
  const n = await triggers.count();
  check(n === 4, "accordion", `expected 4 capabilities, found ${n}`);
  for (let i = n - 1; i >= 0; i--) {
    const t = triggers.nth(i);
    const before = await t.getAttribute("aria-expanded");
    await t.focus();
    await page.keyboard.press(i % 2 ? "Space" : "Enter");
    await page.waitForTimeout(150);
    const after = await t.getAttribute("aria-expanded");
    const panelId = await t.getAttribute("aria-controls");
    check(before === "false" ? after === "true" : true, "accordion", `item ${i + 1} did not open from the keyboard`);
    check(await page.locator(`#${panelId}`).count(), "accordion", `panel #${panelId} missing`);
    if (after === "true") {
      const others = await triggers.evaluateAll((els, idx) => els.filter((e, j) => j !== idx && e.getAttribute("aria-expanded") === "true").length, i);
      check(others === 0, "accordion", "more than one item open at once");
    }
  }
  flush();
  await ctx.close();
}

async function motionModes(browser, base) {
  // Reduced motion: no hidden reveal content, no transition overlay.
  {
    const ctx = await browser.newContext({ ...VIEWPORTS.desktop, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(base + "/", { waitUntil: "networkidle" });
    check(await page.evaluate(() => document.documentElement.classList.contains("reduced-motion")), "reduced motion", "class not applied");
    const hidden = await page.evaluate(() =>
      [...document.querySelectorAll("[data-reveal]")].filter((el) => Number(getComputedStyle(el).opacity) < 0.99).length,
    );
    check(hidden === 0, "reduced motion", `${hidden} reveal elements are hidden`);
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "About", exact: true }).click();
    await page.waitForURL(base + "/about");
    const covering = await page.evaluate(() => getComputedStyle(document.querySelector("[data-page-transition]")).visibility);
    check(covering === "hidden", "reduced motion", "transition overlay shown despite reduced motion");
    await ctx.close();
  }
  // JavaScript off: content must still be readable.
  {
    const ctx = await browser.newContext({ ...VIEWPORTS.desktop, javaScriptEnabled: false });
    const page = await ctx.newPage();
    for (const route of ["/", "/work", "/work/fairmont-shark", "/about"]) {
      await page.goto(base + route);
      await page.waitForTimeout(2500); // CSS intro animations finish without JS
      const hidden = await page.evaluate(() =>
        [...document.querySelectorAll("h1, h2, h3, p, li, dd")].filter((el) => {
          const r = el.getBoundingClientRect();
          if (!r.height || el.closest("[aria-hidden=true]")) return false;
          let opacity = 1;
          for (let e = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
          return opacity < 0.3 || getComputedStyle(el).visibility === "hidden";
        }).length,
      );
      check(hidden === 0, `no-js ${route}`, `${hidden} text elements are invisible without JavaScript`);
    }
    await ctx.close();
  }
}

async function contactForm(browser, base) {
  const ctx = await browser.newContext(VIEWPORTS.desktop);
  const page = await ctx.newPage();
  // Without a delivery provider the API answers 503, which the browser logs; that is the expected path.
  const flush = watchErrors(page, "contact form", { allow: expectDelivery ? [] : [/status of 503/] });

  // Prefill from links elsewhere on the site.
  await page.goto(base + "/contact?service=software-engineering", { waitUntil: "networkidle" });
  check(await page.getByRole("radio", { name: /New project/i }).isChecked(), "contact prefill", "enquiry not prefilled from ?service");
  check(await page.getByRole("radio", { name: /^Software/i }).isChecked(), "contact prefill", "project type not prefilled from ?service");
  await page.goto(base + "/contact?enquiry=partnership", { waitUntil: "networkidle" });
  check(await page.getByRole("radio", { name: /Partnership/i }).isChecked(), "contact prefill", "enquiry not prefilled from ?enquiry");

  await page.goto(base + "/contact", { waitUntil: "networkidle" });
  const loadedAt = Date.now();
  const form = page.getByRole("form", { name: "Project enquiry" });
  const submit = form.getByRole("button", { name: /send/i });

  // Empty submission → error summary, focused, fields flagged.
  await submit.click();
  const summary = form.getByRole("alert");
  await summary.waitFor();
  check(await summary.evaluate((el) => el === document.activeElement), "contact validation", "error summary not focused");
  const invalid = await form.locator('[aria-invalid="true"]').count();
  check(invalid >= 5, "contact validation", `only ${invalid} fields marked invalid`);
  check(await form.getByLabel(/Full name/).evaluate((el) => Boolean(el.getAttribute("aria-describedby"))), "contact validation", "error not linked to field");

  // Error summary links move focus to the field.
  await summary.getByRole("link").first().click();
  check(await form.getByLabel(/Full name/).evaluate((el) => el === document.activeElement), "contact validation", "summary link does not focus field");

  // Inline validation on blur.
  await form.getByLabel(/Email address/).fill("not-an-email");
  await form.getByLabel(/Email address/).blur();
  check((await form.getByLabel(/Email address/).getAttribute("aria-invalid")) === "true", "contact validation", "invalid email accepted");

  // Valid submission.
  await form.getByLabel(/Full name/).fill("Test Person");
  await form.getByLabel(/^Company/).fill("Independent");
  await form.getByLabel(/Email address/).fill("test@example.com");
  // Choices are styled labels over visually hidden radios: click the label as a user would.
  await form.getByText("General enquiry", { exact: true }).click();
  await form.getByText("Not applicable", { exact: true }).click();
  check(await form.getByRole("radio", { name: /General/i }).isChecked(), "contact radios", "clicking a choice does not select it");
  await form.getByLabel(/project|message|tell us/i).last().fill("This is an automated end-to-end test of the enquiry form. Please ignore.");
  await form.getByRole("checkbox").check();
  check((await form.locator('[aria-invalid="true"]').count()) === 0, "contact validation", "valid form still shows errors");

  const elapsed = Date.now() - loadedAt;
  if (elapsed < 3500) await page.waitForTimeout(3500 - elapsed);
  const response = page.waitForResponse((r) => r.url().endsWith("/api/contact") && r.request().method() === "POST");
  await submit.click();
  check((await form.getAttribute("aria-busy")) === "true" || (await submit.isDisabled()), "contact submit", "no loading state while sending");
  const res = await response;
  const body = await res.json();

  if (expectDelivery) {
    check(res.status() === 200 && body.ok === true, "contact submit", `expected delivery, got ${res.status()} ${JSON.stringify(body)}`);
    const status = page.getByRole("status").filter({ hasText: "Thank you" });
    await status.waitFor({ timeout: 5000 }).catch(() => {});
    check(await status.isVisible(), "contact submit", "no confirmation shown");
    check(/SYN-\d{6}-[A-Z0-9]{5}/.test((await status.textContent()) ?? ""), "contact submit", "confirmation has no reference");
  } else {
    check(res.status() === 503 && body.error === "not_configured", "contact submit", `expected 503 not_configured, got ${res.status()} ${JSON.stringify(body)}`);
    const msg = page.getByText(/has not been sent/);
    await msg.waitFor({ timeout: 5000 }).catch(() => {});
    check(await msg.isVisible(), "contact submit", "unconfigured delivery is not reported to the user");
    check(!(await page.getByText("Thank you").isVisible()), "contact submit", "shows success without delivery");
  }

  flush();
  await ctx.close();
}

async function apiChecks(base) {
  const origin = { Origin: base, "Content-Type": "application/json" };
  const token = (await (await fetch(base + "/api/contact")).json()).token;
  const valid = {
    name: "Test Person",
    company: "Independent",
    email: "test@example.com",
    phone: "",
    enquiry: "general",
    projectType: "not-applicable",
    budget: "",
    message: "This is an automated end-to-end test of the enquiry endpoint.",
    consent: true,
    website: "",
    token,
  };
  const post = (body, headers = origin) => fetch(base + "/api/contact", { method: "POST", headers, body: JSON.stringify(body) });

  let res = await post({ ...valid, website: "https://spam.example" });
  check(res.status === 422 && (await res.json()).error === "spam_check", "api honeypot", `got ${res.status}`);
  res = await post(valid);
  check(res.status === 422 && (await res.json()).error === "spam_check", "api timing", `instant submission accepted (${res.status})`);
  res = await post({ ...valid, token: "forged.token" });
  check(res.status === 422, "api token", `forged token got ${res.status}`);
  await wait(3200); // past the minimum fill time
  res = await post({ ...valid, email: "nope" });
  const v = await res.json();
  check(res.status === 400 && v.error === "validation" && v.fields?.email, "api validation", `got ${res.status} ${JSON.stringify(v)}`);
  res = await post(valid, { "Content-Type": "application/json", Origin: "https://evil.example" });
  check(res.status === 403, "api origin", `cross-origin post got ${res.status}`);
  res = await fetch(base + "/api/contact", { method: "POST", headers: origin, body: "x".repeat(70_000) });
  check(res.status === 413 || res.status === 400, "api size", `oversized body got ${res.status}`);
}

/* ------------------------------------------------------------------------ */
/* Admin                                                                    */
/* ------------------------------------------------------------------------ */

const ADMIN_PAGES = [
  "/admin",
  "/admin/companies",
  "/admin/companies/fairmont-shark",
  "/admin/companies/new",
  "/admin/ecosystem",
  "/admin/ecosystem/uvalid",
  "/admin/ecosystem/new",
  "/admin/details",
];

function listFiles(dir) {
  return fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => path.join(d.parentPath, d.name));
}

/**
 * Copies content/ and the server's cache of regenerated pages, and notes public/uploads;
 * the returned function puts all three back. Call it once the server has stopped: pages
 * regenerated while testing are kept in .next/server/route-cache across restarts, and
 * would otherwise still show the test edits (and images that no longer exist).
 */
function snapshotContent() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "synapse-e2e-"));
  const content = path.join(ROOT, "content");
  const uploads = path.join(ROOT, "public", "uploads");
  const pageCache = path.join(ROOT, ".next", "server", "route-cache");
  fs.cpSync(content, path.join(tmp, "content"), { recursive: true });
  const hadPageCache = fs.existsSync(pageCache);
  if (hadPageCache) fs.cpSync(pageCache, path.join(tmp, "route-cache"), { recursive: true });
  const uploadsBefore = fs.existsSync(uploads) ? new Set(listFiles(uploads)) : null;
  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    fs.rmSync(content, { recursive: true, force: true });
    fs.cpSync(path.join(tmp, "content"), content, { recursive: true });
    fs.rmSync(pageCache, { recursive: true, force: true });
    if (hadPageCache) fs.cpSync(path.join(tmp, "route-cache"), pageCache, { recursive: true });
    if (!uploadsBefore) fs.rmSync(uploads, { recursive: true, force: true });
    else for (const f of listFiles(uploads)) if (!uploadsBefore.has(f)) fs.rmSync(f);
    fs.rmSync(tmp, { recursive: true, force: true });
  };
}

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, "content", rel), "utf8"));

/** Polls until fn() is truthy (or the time runs out) and returns its last value. */
async function until(fn, timeout = 10_000) {
  const end = Date.now() + timeout;
  let value = await fn();
  while (!value && Date.now() < end) {
    await wait(200);
    value = await fn();
  }
  return value;
}

async function adminSignIn(page, base) {
  await page.goto(base + "/admin/login", { waitUntil: "networkidle" });
  await page.fill("#email", ADMIN.email);
  await page.fill("#password", ADMIN.password);
  await page.click("form button[type=submit]");
  await page.waitForURL(base + "/admin", { timeout: 15_000 });
}

/** Access control that holds with no session at all. */
async function adminGuards(base) {
  const get = (p) => fetch(base + p, { redirect: "manual" });
  for (const p of ["/admin", "/admin/companies", "/admin/companies/fairmont-shark", "/admin/details"]) {
    const res = await get(p);
    check(res.status === 307 && (res.headers.get("location") ?? "").includes("/admin/login"), `admin guard ${p}`, `signed-out visit got ${res.status} ${res.headers.get("location")}`);
  }
  const login = await get("/admin/login");
  const html = await login.text();
  check(login.status === 200, "/admin/login", `expected 200, got ${login.status}`);
  check(/<meta name="robots" content="noindex, nofollow/.test(html), "/admin/login", "missing noindex robots meta");
  const robots = await (await get("/robots.txt")).text();
  // Local and preview builds disallow everything; the live site disallows /admin.
  check(/^Disallow: \/(admin)?$/m.test(robots), "/robots.txt", "does not disallow /admin");

  const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
  const upload = (headers) => {
    const form = new FormData();
    form.set("folder", "work");
    form.set("file", new Blob([png], { type: "image/png" }), "x.png");
    return fetch(base + "/admin/upload", { method: "POST", headers, body: form });
  };
  let res = await upload({ Origin: base });
  check(res.status === 401, "admin upload", `signed-out upload got ${res.status}`);
  res = await upload({ Origin: "https://evil.example" });
  check(res.status === 403, "admin upload", `cross-origin upload got ${res.status}`);
  res = await upload({});
  check(res.status === 403, "admin upload", `upload without an Origin got ${res.status}`);

  for (const p of ["/uploads/%2e%2e/%2e%2e/package.json", "/uploads/..%2f..%2fpackage.json", "/uploads/work/nothing-here.png", "/uploads/work/notes.txt"]) {
    res = await get(p);
    check(res.status === 404 || res.status === 400, `uploads ${p}`, `expected 404, got ${res.status}`);
  }
}

/** Sign-in, then every admin screen at desktop and mobile: console, axe, overflow, noindex. */
async function adminScreens(browser, base) {
  for (const [name, opts] of [["desktop", VIEWPORTS.desktop], ["mobile", VIEWPORTS.mobile]]) {
    const ctx = await browser.newContext({ ...opts, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    page.on("dialog", (d) => d.accept());
    const where = `admin login (${name})`;
    const flush = watchErrors(page, where);
    await page.goto(base + "/admin/login", { waitUntil: "networkidle" });
    await runAxe(page, where);
    if (name === "desktop") {
      await page.fill("#email", ADMIN.email);
      await page.fill("#password", "not the password");
      await page.click("form button[type=submit]");
      const alert = page.locator("form [role=alert]");
      await alert.waitFor({ timeout: 10_000 });
      check(/don’t match/.test(await alert.innerText()), where, "wrong password did not show an error");
      check(page.url().endsWith("/admin/login"), where, `wrong password navigated to ${page.url()}`);
      check(await page.evaluate(() => document.activeElement?.getAttribute("role") === "alert"), where, "error message not focused");
    }
    flush();
    await adminSignIn(page, base);

    for (const p of ADMIN_PAGES) {
      const w = `${p} (${name})`;
      const f = watchErrors(page, w);
      const res = await page.goto(base + p, { waitUntil: "networkidle" });
      check(res?.status() === 200, w, `expected 200, got ${res?.status()}`);
      check((await page.locator("h1").count()) === 1, w, "expected one h1");
      check(
        (await page.locator('meta[name="robots"]').getAttribute("content"))?.includes("noindex"),
        w,
        "missing noindex robots meta",
      );
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(overflow <= 1, w, `horizontal overflow of ${overflow}px`);
      await runAxe(page, w);
      if (takeScreens) await page.screenshot({ path: path.join(SHOTS, `admin_${p.replace(/^\/admin\/?/, "").replace(/\//g, "_") || "dashboard"}-${name}.png`), fullPage: true });
      f();
    }
    await ctx.close();
  }
}

/** Editing on a server this script started: changes must reach the public pages. */
async function adminEditing(browser, base) {
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  const pub = await ctx.newPage();
  const flush = watchErrors(page, "admin editing");
  const save = () => page.locator('aside[aria-label="Save and preview"] button[type=submit]').click();
  const pageHtml = async (p) => {
    const res = await pub.goto(base + p, { waitUntil: "domcontentloaded" });
    return { status: res?.status(), html: await pub.content() };
  };

  // A real screenshot to upload.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "synapse-e2e-img-"));
  const image = path.join(tmp, "e2e-desktop.png");
  await pub.goto(base + "/work", { waitUntil: "networkidle" });
  await pub.screenshot({ path: image });

  // The share image is drawn in the company's colours, so it must change with the accent.
  const ogImage = async () => {
    const html = await (await fetch(base + "/work/fairmont-shark")).text();
    const url = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    if (!url) return null;
    const { pathname, search } = new URL(url.replaceAll("&amp;", "&"));
    return Buffer.from(await (await fetch(base + pathname + search)).arrayBuffer());
  };
  const ogBefore = await ogImage();

  await adminSignIn(page, base);

  // 1. Edit Fairmont Shark: summary, accent and a desktop screenshot.
  const summary = "End-to-end test summary for Fairmont Shark.";
  await page.goto(base + "/admin/companies/fairmont-shark", { waitUntil: "networkidle" });
  await page.fill("#field-summary", summary);
  await page.fill("#field-theme-accent", "#FFAA00");
  const [up] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/admin/upload")),
    page.setInputFiles("#field-media-desktop input[type=file]", image),
  ]);
  const uploaded = await up.json().catch(() => ({}));
  check(up.status() === 200 && /^\/uploads\/work\/.+\.png$/.test(uploaded.src ?? ""), "admin upload", `got ${up.status()} ${JSON.stringify(uploaded)}`);
  await page.locator("#field-media-desktop-alt").waitFor();
  await save();
  const summaryBox = page.locator('[role=alert][aria-labelledby="error-summary-title"]');
  await summaryBox.waitFor({ timeout: 10_000 });
  check(/Not saved yet/.test(await summaryBox.innerText()), "admin validation", "missing alt text was not reported");
  check(await page.evaluate(() => document.activeElement?.getAttribute("aria-labelledby") === "error-summary-title"), "admin validation", "error summary not focused");
  await summaryBox.locator("a").first().click();
  check(await page.evaluate(() => document.activeElement?.id === "field-media-desktop-alt"), "admin validation", "error link did not focus the alt text field");
  check(readJson("projects/fairmont-shark.json").summary !== summary, "admin validation", "invalid form was saved");
  await page.fill("#field-media-desktop-alt", "Fairmont Shark website on a desktop screen");
  await save();
  await page.waitForURL(/\/admin\/companies\/fairmont-shark\?saved=1/, { timeout: 15_000 });
  check(/Changes saved/.test(await page.locator("main [role=status]").first().innerText()), "admin save", "no saved message");
  const fairmont = readJson("projects/fairmont-shark.json");
  check(fairmont.summary === summary && fairmont.theme.accent === "#FFAA00" && fairmont.media.desktop?.src === uploaded.src, "admin save", `file not updated: ${JSON.stringify({ summary: fairmont.summary, accent: fairmont.theme.accent, desktop: fairmont.media.desktop })}`);

  const file = await fetch(base + uploaded.src);
  check(file.status === 200 && file.headers.get("content-type") === "image/png", "admin upload", `uploaded file served with ${file.status} ${file.headers.get("content-type")}`);
  check((await pageHtml("/")).html.includes(summary), "admin save", "home page did not update");
  const ogAfter = await ogImage();
  check(Boolean(ogBefore && ogAfter && !ogBefore.equals(ogAfter)), "admin save", "Open Graph image did not change with the colours");
  await pub.goto(base + "/work/fairmont-shark", { waitUntil: "networkidle" });
  await scrollThrough(pub);
  await pub.waitForLoadState("networkidle");
  const shown = await pub.locator("img").evaluateAll((imgs, src) => imgs.filter((i) => decodeURIComponent(i.currentSrc).includes(src)).map((i) => i.naturalWidth), uploaded.src);
  check(shown.length > 0 && shown.every((w) => w > 0), "admin save", `case study did not show the uploaded screenshot (${JSON.stringify(shown)})`);

  // 2. Add a company: starts hidden, then shown, moved and deleted.
  const name = "E2E Test Company";
  const slug = "e2e-test-company";
  await page.goto(base + "/admin/companies/new", { waitUntil: "networkidle" });
  await save();
  await summaryBox.waitFor();
  const missing = await summaryBox.locator("li").allInnerTexts();
  check(missing.length >= 3 && /Company name/.test(missing[0] ?? ""), "admin new company", `unexpected required-field errors ${JSON.stringify(missing)}`);
  await page.fill("#field-client", name);
  check((await page.inputValue("#field-slug")) === slug, "admin new company", "page address did not follow the name");
  await page.fill("#field-category", "Web Development");
  await page.fill("#field-summary", "A company added by the end-to-end tests.");
  await page.getByRole("checkbox", { name: "Websites", exact: true }).check();
  await save();
  await page.waitForURL(new RegExp(`/admin/companies/${slug}\\?saved=new`), { timeout: 15_000 });
  check(readJson(`projects/${slug}.json`).published === false, "admin new company", "new company is not hidden");
  check((await pageHtml(`/work/${slug}`)).status === 404, "admin new company", "hidden company has a public page");

  await page.goto(base + "/admin/companies", { waitUntil: "networkidle" });
  const row = page.locator("li", { hasText: name });
  await row.getByRole("button", { name: /^Show/ }).click();
  await row.getByRole("button", { name: /^Hide/ }).waitFor({ timeout: 10_000 });
  check((await pageHtml(`/work/${slug}`)).status === 200, "admin show", "shown company has no public page");
  check((await pageHtml("/work")).html.includes(name), "admin show", "Our Work does not list the company");
  check((await (await fetch(base + "/sitemap.xml")).text()).includes(`/work/${slug}</loc>`), "admin show", "sitemap does not list the company");

  await page.getByRole("button", { name: `Move ${name} up` }).click();
  const headings = page.locator('ol[aria-label^="Companies"] h2');
  const order = await until(async () => {
    const names = await headings.allInnerTexts();
    return names.indexOf(name) === names.length - 2 ? names : null;
  });
  check(Boolean(order), "admin move", `unexpected order ${(await headings.allInnerTexts()).join(", ")}`);
  const work = (await pageHtml("/work")).html;
  check(work.indexOf(name) < work.indexOf("Stark Microfinance Bank"), "admin move", "Our Work order did not change");

  await page.goto(base + `/admin/companies/${slug}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: `Delete ${name}…` }).click();
  await page.getByRole("button", { name: "Yes, delete permanently" }).click();
  await page.waitForURL(/\/admin\/companies\?saved=deleted/, { timeout: 15_000 });
  check(!fs.existsSync(path.join(ROOT, "content", "projects", `${slug}.json`)), "admin delete", "file still exists");
  check((await pageHtml(`/work/${slug}`)).status === 404, "admin delete", "deleted company still has a page");
  check(!(await (await fetch(base + "/sitemap.xml")).text()).includes(`/work/${slug}<`), "admin delete", "sitemap still lists the company");

  // 3. Ecosystem profile and Synapse details.
  const eco = "End-to-end test summary for UValid.";
  await page.goto(base + "/admin/ecosystem/uvalid", { waitUntil: "networkidle" });
  await page.fill("#field-summary", eco);
  await save();
  await page.waitForURL(/\/admin\/ecosystem\/uvalid\?saved=1/, { timeout: 15_000 });
  check((await pageHtml("/ecosystem/uvalid")).html.includes(eco), "admin ecosystem", "profile page did not update");

  await page.goto(base + "/admin/details", { waitUntil: "networkidle" });
  await page.fill("#field-contact-email", "E2E@Example.com");
  await save();
  await page.waitForURL(/\/admin\/details\?saved=1/, { timeout: 15_000 });
  check(readJson("company.json").contact.email === "e2e@example.com", "admin details", "email not saved in lower case");
  check((await pageHtml("/about")).html.includes("mailto:e2e@example.com"), "admin details", "footer did not show the new email");

  // 4. Sign out.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/admin\/login\?signedOut=1/, { timeout: 15_000 });
  await page.goto(base + "/admin/companies");
  check(page.url().includes("/admin/login"), "admin sign out", "still signed in after signing out");

  flush();
  await ctx.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}


/** Fingerprint of everything the admin area could write on this machine. */
function localFingerprint() {
  const hash = createHash("sha1");
  for (const dir of ["content", path.join("public", "uploads")]) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const f of listFiles(full).sort()) hash.update(f).update(fs.readFileSync(f));
  }
  return hash.digest("hex");
}

/**
 * Saving to GitHub, against the mock API (scripts/github-mock.mjs): one commit per change,
 * uploads joining the commit only when used, re-applying on top of a concurrent commit,
 * clear messages when GitHub refuses, and nothing written to this machine's files.
 */
async function adminGitHub(browser, base, mock) {
  const ctx = await browser.newContext({ ...VIEWPORTS.desktop, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  const flush = watchErrors(page, "admin (GitHub)");
  const save = () => page.locator('aside[aria-label="Save and preview"] button[type=submit]').click();
  const json = (file) => JSON.parse(mock.file(file)?.toString("utf8") ?? "null");
  const committed = async (pattern) => {
    const previous = page.url();
    await page.waitForURL((u) => u.href !== previous && pattern.test(u.href) && /^[0-9a-f]{40}$/.test(u.searchParams.get("commit") ?? ""), {
      timeout: 20_000,
    });
    return new URL(page.url()).searchParams.get("commit");
  };
  const before = localFingerprint();

  // Two real images to upload.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "synapse-e2e-gh-"));
  const imageA = path.join(tmp, "first-try.png");
  const imageB = path.join(tmp, "kept.png");
  const shots = await ctx.newPage();
  await shots.goto(base + "/work", { waitUntil: "networkidle" });
  await shots.screenshot({ path: imageA });
  await shots.goto(base + "/about", { waitUntil: "networkidle" });
  await shots.screenshot({ path: imageB });
  await shots.close();

  await adminSignIn(page, base);

  // 1. The dashboard and sidebar say where changes go.
  await page.goto(base + "/admin", { waitUntil: "networkidle" });
  const dashboard = await page.locator("main").innerText();
  check(dashboard.includes("Changes are saved to GitHub") && dashboard.includes(mock.repo), "github dashboard", "does not say changes go to GitHub");
  check((await page.locator("header").first().innerText()).includes(`GitHub · ${mock.branch}`), "github dashboard", "sidebar does not show the default branch");
  check(dashboard.includes(`on the ${mock.branch} branch`), "github dashboard", "dashboard does not name the default branch");
  await runAxe(page, "/admin (GitHub)");

  // 2. Edit Fairmont Shark and upload twice: one commit, holding only the image kept.
  const head0 = mock.head();
  const summary = "Saved to GitHub by the end-to-end tests.";
  await page.goto(base + "/admin/companies/fairmont-shark", { waitUntil: "networkidle" });
  await page.fill("#field-summary", summary);
  const upload = async (file) => {
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/admin/upload")),
      page.setInputFiles("#field-media-desktop input[type=file]", file),
    ]);
    return res.json().catch(() => ({}));
  };
  const first = await upload(imageA);
  const kept = await upload(imageB);
  check(typeof kept.token === "string" && /^\/uploads\/work\/kept-[0-9a-f]{8}\.png$/.test(kept.src ?? ""), "github upload", `unexpected response ${JSON.stringify(kept)}`);
  check(mock.head() === head0, "github upload", "uploading made a commit before saving");
  check((await page.locator("#field-media-desktop img").getAttribute("src"))?.startsWith("blob:"), "github upload", "preview is not the local copy");
  check((await page.locator('aside[aria-label="Save and preview"] img[src^="blob:"]').count()) > 0, "github upload", "stage preview does not show the new image");
  await page.fill("#field-media-desktop-alt", "Fairmont Shark website (test image)");
  await save();
  const sha = await committed(/\/admin\/companies\/fairmont-shark\?saved=1/);
  check(mock.head() === sha, "github save", "the branch does not point at the new commit");
  check(mock.log()[0].message.startsWith("Update company: Fairmont Shark"), "github save", `commit message: ${mock.log()[0].message}`);
  check(mock.log()[1].sha === head0, "github save", "more than one commit for one save");
  const fairmont = json("content/projects/fairmont-shark.json");
  check(fairmont?.summary === summary && fairmont?.media.desktop?.src === kept.src, "github save", "the commit does not hold the change");
  check(Boolean(mock.file(`public${kept.src}`)?.equals(fs.readFileSync(imageB))), "github save", "the uploaded image is not in the commit");
  check(!mock.file(`public${first.src}`), "github save", "the replaced upload was committed");
  const flash = page.locator("main [role=status]").first();
  check(/Saved to GitHub/.test(await flash.innerText()), "github save", "no GitHub confirmation");
  check(((await flash.locator("a").getAttribute("href")) ?? "").endsWith(`/commit/${sha}`), "github save", "no link to the commit");
  check((await page.inputValue("#field-summary")) === summary, "github save", "the editor does not show what was saved");
  const served = await fetch(base + kept.src);
  check(served.status === 200 && served.headers.get("content-type") === "image/png", "github save", `saved image served with ${served.status}`);
  await page.reload({ waitUntil: "networkidle" });
  check((await page.locator("#field-media-desktop img").evaluate((img) => img.naturalWidth)) > 0, "github save", "saved image does not load in the editor");

  // 3. Someone else commits at the same moment: the change is re-applied on top of theirs.
  mock.raceNextRefUpdate({ "notes/e2e-race.txt": "a concurrent change\n" });
  await page.goto(base + "/admin/companies", { waitUntil: "networkidle" });
  const row = page.locator('ol[aria-label^="Companies"] > li', { hasText: "UValid" });
  await row.getByRole("button", { name: /^Hide/ }).click();
  await committed(/\/admin\/companies\?saved=1/);
  check(json("content/projects/uvalid.json")?.published === false, "github conflict", "the change was lost when re-applied");
  check(mock.file("notes/e2e-race.txt")?.toString() === "a concurrent change\n", "github conflict", "the other change was overwritten");
  check(mock.log()[1].message === "Someone else’s change", "github conflict", "not re-applied on top of the other commit");
  check(/Saved to GitHub/.test(await page.locator("main [role=status]").first().innerText()), "github conflict", "no confirmation on the list");
  await row.getByRole("button", { name: /^Show/ }).click();
  await committed(/\/admin\/companies\?saved=1/);
  check(json("content/projects/uvalid.json")?.published === true, "github conflict", "could not show the company again");

  // 4. Add a company, then delete it.
  const name = "GitHub Test Company";
  const slug = "github-test-company";
  await page.goto(base + "/admin/companies/new", { waitUntil: "networkidle" });
  await page.fill("#field-client", name);
  await page.fill("#field-category", "Web Development");
  await page.fill("#field-summary", "A company added by the end-to-end tests, saved to GitHub.");
  await page.getByRole("checkbox", { name: "Websites", exact: true }).check();
  await save();
  await committed(new RegExp(`/admin/companies/${slug}\\?saved=new`));
  check(json(`content/projects/${slug}.json`)?.published === false, "github add", "new company missing from the commit, or not hidden");
  check(mock.log()[0].message.startsWith(`Add company: ${name}\n`), "github add", `commit message: ${mock.log()[0].message}`);
  await page.getByRole("button", { name: `Delete ${name}…` }).click();
  await page.getByRole("button", { name: "Yes, delete permanently" }).click();
  await committed(/\/admin\/companies\?saved=deleted/);
  check(!mock.file(`content/projects/${slug}.json`), "github delete", "file still in the repository");
  check(mock.log()[0].message.startsWith(`Delete company: ${name}\n`), "github delete", `commit message: ${mock.log()[0].message}`);

  // 5. When GitHub refuses, the reason is explained and nothing changes.
  let head = mock.head();
  mock.failNext({ method: "POST", path: /\/git\/trees$/, status: 403, message: "Resource not accessible by personal access token" });
  await page.goto(base + "/admin/details", { waitUntil: "networkidle" });
  await page.fill("#field-contact-email", "github@example.com");
  await save();
  const alert = page.locator('[role=alert][aria-labelledby="error-summary-title"]');
  await alert.waitFor({ timeout: 15_000 });
  check(/didn’t let the access token use synapse-test\/site/.test(await alert.innerText()), "github errors", "permission problem not explained");
  check(mock.head() === head, "github errors", "a refused save changed the branch");

  mock.failNext({ method: "PATCH", status: 401, message: "Bad credentials" });
  await page.goto(base + "/admin/companies", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Move UValid down" }).click();
  await page.waitForURL(/\/admin\/companies\?error=github-auth/, { timeout: 15_000 });
  check(/didn’t accept the access token/.test(await page.locator("main [role=alert]").first().innerText()), "github errors", "token problem not explained");
  check(mock.head() === head, "github errors", "a refused change moved the branch");

  mock.failNext({ method: "GET", path: /\/git\/ref\/heads\//, status: 404, message: "Not Found" });
  await page.goto(base + "/admin", { waitUntil: "networkidle" });
  const problem = await page.locator("main").innerText();
  check(/Changes can’t be saved/.test(problem) && problem.includes(`There is no ${mock.branch} branch in ${mock.repo}`), "github errors", "missing branch not explained on the dashboard");
  await runAxe(page, "/admin (GitHub problem)");
  flush();

  // A page that can't load shows the error screen, and recovers.
  const errorPage = await ctx.newPage(); // same context, so already signed in
  mock.failNext({ method: "GET", path: /\/git\/ref\/heads\//, status: 502, message: "Bad Gateway" });
  await errorPage.goto(base + "/admin/companies", { waitUntil: "networkidle" });
  check(/This page couldn’t be loaded/.test(await errorPage.locator("main").innerText()), "github errors", "no error screen when GitHub fails");
  await runAxe(errorPage, "/admin/companies (GitHub unreachable)");
  await errorPage.getByRole("button", { name: "Try again" }).click();
  await errorPage.getByRole("heading", { level: 1, name: "Companies" }).waitFor({ timeout: 15_000 });
  passed++;

  // 6. Nothing on this machine changed.
  check(localFingerprint() === before, "github mode", "files on this machine were changed");

  await ctx.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

/* ------------------------------------------------------------------------ */

if (takeScreens) fs.rmSync(SHOTS, { recursive: true, force: true });
const server = await startServer();
let restoreContent = null;
process.once("SIGINT", () => {
  server.stop().finally(() => {
    restoreContent?.();
    process.exit(130);
  });
});
const browser = await chromium.launch();
const started = Date.now();
try {
  console.log(`Testing ${server.base}\n`);
  const { routes, externals } = await crawl(browser, server.base);
  console.log(`  crawled ${routes.length} pages: ${routes.join(", ")}`);
  console.log(`  external links: ${[...externals].join(", ") || "none"}`);
  await statusChecks(server.base, routes);
  console.log("  ✓ status codes, sitemap, headers");
  await pageChecks(browser, server.base, routes);
  console.log("  ✓ per-page checks + axe (desktop, tablet, mobile)");
  await navigation(browser, server.base);
  console.log("  ✓ navigation");
  await mobileMenu(browser, server.base);
  console.log("  ✓ mobile menu");
  await workFilter(browser, server.base);
  console.log("  ✓ work filter");
  await accordion(browser, server.base);
  console.log("  ✓ accordion");
  await motionModes(browser, server.base);
  console.log("  ✓ reduced motion, no-JS");
  await contactForm(browser, server.base);
  console.log("  ✓ contact form");
  await apiChecks(server.base);
  console.log("  ✓ contact API");
  await adminGuards(server.base);
  console.log("  ✓ admin access control");
  if (ADMIN) {
    await adminScreens(browser, server.base);
    console.log("  ✓ admin sign-in + screens + axe (desktop, mobile)");
  } else {
    warn("admin", "set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to test the signed-in admin screens");
  }
  if (ADMIN?.canWrite) {
    restoreContent = snapshotContent();
    await adminEditing(browser, server.base);
    console.log("  ✓ admin editing reaches the public site");
  }
} catch (err) {
  fail("runner", err.stack || String(err));
} finally {
  await server.stop();
  restoreContent?.();
}

if (ADMIN?.canWrite) {
  const mock = await startGitHubMock({ root: ROOT, branch: "site/live" }); // a default branch with a slash, like claude/…
  const githubServer = await startServer({ port: PORT + 1, github: mock });
  try {
    await adminGitHub(browser, githubServer.base, mock);
    console.log("  ✓ admin saving to GitHub (mock GitHub API)");
  } catch (err) {
    fail("GitHub runner", err.stack || String(err));
  } finally {
    await githubServer.stop();
    await mock.stop();
  }
}
await browser.close();

if (warnings.length) {
  console.log(`\nWarnings (${warnings.length})`);
  for (const w of warnings) console.log(`  ! ${w}`);
}
if (failures.length) {
  console.log(`\nFailures (${failures.length})`);
  for (const f of failures) console.log(`  ✗ ${f}`);
}
console.log(`\n${passed} checks passed, ${failures.length} failed, ${warnings.length} warnings in ${((Date.now() - started) / 1000).toFixed(1)}s`);
if (takeScreens) console.log(`Screenshots: ${path.relative(ROOT, SHOTS)}/`);
process.exit(failures.length ? 1 : 0);
