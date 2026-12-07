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
 *   • saves full-page screenshots to test-results/screens for visual review.
 *
 * Environment:
 *   E2E_BASE_URL          test an already-running server instead of starting one
 *   E2E_EXPECT_DELIVERY=1 the server has a delivery provider configured — expect a
 *                         confirmed submission with a reference; otherwise expect the
 *                         form to report honestly that the message was not sent
 *   E2E_SCREENSHOTS=0     skip screenshots
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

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

/* ------------------------------------------------------------------------ */
/* Server                                                                   */
/* ------------------------------------------------------------------------ */

async function startServer() {
  if (process.env.E2E_BASE_URL) return { base: process.env.E2E_BASE_URL.replace(/\/$/, ""), stop: () => {} };
  if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    console.error("No production build found. Run `npm run build` first, or set E2E_BASE_URL.");
    process.exit(1);
  }
  const inUse = await fetch(`http://localhost:${PORT}/`).then(() => true, () => false);
  if (inUse) {
    console.error(`Port ${PORT} is already in use. Stop that server, or set E2E_BASE_URL to test it instead.`);
    process.exit(1);
  }
  const child = spawn(path.join(ROOT, "node_modules", ".bin", "next"), ["start", "-p", String(PORT)], {
    cwd: ROOT,
    env: { CONTACT_RATE_LIMIT: "100", ...process.env, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true, // own process group, so stopping it also stops the next-server child
  });
  const stop = () => {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      /* already exited */
    }
  };
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const base = `http://localhost:${PORT}`;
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
  for (const r of ["/", "/about", "/solutions", "/work", "/contact", "/work/fairmont-shark", "/work/uvalid", "/work/stark", "/ecosystem/stark", "/ecosystem/uvalid"]) {
    await expect(`${r === "/" ? "" : r}/opengraph-image`, 200, "image/png");
  }
  const sitemap = await (await expect("/sitemap.xml", 200, "xml")).text();
  for (const r of routes) {
    check(sitemap.includes(`${r === "/" ? "" : r}</loc>`) || sitemap.includes(`${r}</loc>`), "/sitemap.xml", `missing ${r}`);
  }

  // Sections that are switched off must not be published.
  const site = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "site.json"), "utf8"));
  for (const [section, enabled] of Object.entries(site.sections)) {
    if (!enabled && fs.existsSync(path.join(ROOT, "src", "app", section))) await expect(`/${section}`, 404);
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

if (takeScreens) fs.rmSync(SHOTS, { recursive: true, force: true });
const server = await startServer();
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
} catch (err) {
  fail("runner", err.stack || String(err));
} finally {
  await browser.close();
  server.stop();
}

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
