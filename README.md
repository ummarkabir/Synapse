# Synapse — website

Marketing website for **Synapse**, an Independent Design & Technology Collective.

> _Intelligence by design._ — _Connecting ideas. Engineering possibilities._

Built with Next.js (App Router), TypeScript, Tailwind CSS v4, GSAP and Lenis. Every public page
is statically generated. The server handles the contact form API and the password-protected
[admin area](#admin-area), where the companies, ecosystem and business details are managed.

---

## Contents

- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Environment variables](#environment-variables)
- [Content](#content)
- [Admin area](#admin-area)
- [Contact form](#contact-form)
- [SEO and analytics](#seo-and-analytics)
- [Design system](#design-system)
- [Motion and accessibility](#motion-and-accessibility)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Moving to a CMS](#moving-to-a-cms)

---

## Getting started

Requires Node.js 22 (see `.nvmrc`; 20.9 is the minimum for Next.js, 22.6+ for `content:check`).

```bash
npm install
cp .env.example .env.local   # optional for local work
npm run dev                  # http://localhost:3000
```

In development, **content review mode** is on. Draft or unverified content gets a dashed
outline and a "To confirm" label, and a note in the corner says review mode is active.
See [CONTENT-REVIEW.md](./CONTENT-REVIEW.md) for everything awaiting sign-off.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run admin:setup` | Sets up the admin area: the login (`ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`) and, optionally, saving to GitHub (`ADMIN_GITHUB_*`), written to `.env.local`. See [Admin area](#admin-area). |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck` | TypeScript, strict |
| `npm run content:check` | Validates `/content`, checks cross-references and lists every field awaiting confirmation. Add `-- --strict` to fail while anything is pending (use before launch). |
| `npm run test:e2e` | Full browser test of the production build: see [Testing](#testing). Run `npm run build` first. |
| `npm run capture` | Captures real desktop and mobile screenshots of each project's live site into `public/work/<slug>/` and records them in the project's content file. |

## Environment variables

All variables are optional. With none set, the site runs fully and the contact form explains
that it cannot send. See [`.env.example`](./.env.example) for a commented template.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | public | Canonical origin (e.g. `https://synapse.example`). Required for correct canonical URLs, Open Graph and sitemap, and to allow indexing. |
| `SITE_INDEXING` | server | `false` keeps a real domain out of search engines (staging). |
| `NEXT_PUBLIC_CONTENT_REVIEW` | public | `true` turns on review mode outside development (preview deployments). `false` turns it off in development. |
| `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | server | Email delivery of enquiries via [Resend](https://resend.com). |
| `CONTACT_WEBHOOK_URL` | server | Delivers each enquiry as a JSON POST (CRM, automation, Slack relay). |
| `CONTACT_WEBHOOK_SECRET` | server | Signs webhook bodies: `X-Synapse-Signature: sha256=<hex>`. |
| `CONTACT_FORM_SECRET` | server | HMAC key for the form timing token. Set in production (`openssl rand -hex 32`). |
| `CONTACT_RATE_LIMIT` | server | Enquiries per IP per 10 minutes. Default `5`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | public / server | Optional Cloudflare Turnstile challenge on the form. |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | public | Enables Plausible (cookieless) analytics. |
| `NEXT_PUBLIC_PLAUSIBLE_SRC` | public | Custom Plausible script URL (self-hosted or proxied). |
| `ADMIN_EMAIL` | server | Admin sign-in email. The admin area stays locked until a login is set. |
| `ADMIN_PASSWORD_HASH` | server | scrypt hash of the admin password, from `npm run admin:setup`. |
| `ADMIN_PASSWORD` | server | Alternative to the hash: a plain password, at least 12 characters in production. Ignored when a hash is set. |
| `ADMIN_SESSION_SECRET` | server | Signs the admin session cookie. Required in production (32+ random characters). Changing it signs everyone out. |
| `ADMIN_LOGIN_RATE_LIMIT` | server | Admin sign-in attempts per IP per 15 minutes. Default `10`. |
| `ADMIN_GITHUB_REPO` | server | Save admin changes to this GitHub repository (`owner/name`) instead of to files. See [Saving to GitHub](#saving-to-github). |
| `ADMIN_GITHUB_TOKEN` | server | Fine-grained access token for that repository, with **Contents: Read and write**. Secret. |
| `ADMIN_GITHUB_BRANCH` | server | The branch to save to. Leave empty for the repository's default branch, which is usually the one the live site deploys from. |
| `ADMIN_GITHUB_API_URL` | server | Only for GitHub Enterprise Server (`https://<host>/api/v3`) or testing. Default `https://api.github.com`. |

The Content Security Policy in `next.config.ts` only allows Turnstile and Plausible origins
when they are configured. Change `NEXT_PUBLIC_*` variables before building, because they are
inlined at build time.

## Content

All copy and structured data lives in [`/content`](./content) as JSON. Each file is validated
against a Zod schema (`src/lib/content/schema.ts`) at build time, so a malformed edit fails
the build with a clear message instead of shipping a broken page. Presentation code never
hard-codes business information. See [content/README.md](./content/README.md) for the
field-by-field guide.

| File | Drives |
| --- | --- |
| `company.json` | Name, taglines, contact details, social links, legal entity |
| `site.json` | Navigation, the header call to action, optional sections |
| `capabilities.json` | Home capabilities and the Solutions page |
| `about.json` | About page |
| `contact.json` | Contact page, enquiry and project types, budget bands |
| `projects/*.json` | Our Work, Selected Work and each case study |
| `ecosystem/*.json` | Ecosystem sections and profile pages |
| `posts/*.json` | Future Insights / News / Lab articles |

### Unverified content

Every content file has a `review` block:

```json
"review": { "status": "draft", "pending": ["summary", "caseStudy.outcomes"], "notes": "…" }
```

`pending` lists dot-paths of fields that are proposed or unconfirmed. In review mode those
fields are visibly flagged on the page; `npm run content:check` lists them all. When a field
is confirmed, remove it from `pending`. When nothing is pending, set `status` to `"confirmed"`.

Optional fields left `null` or empty (contact details, stack, outcomes, live URL) are **hidden**
on the live site rather than shown empty. In review mode they show a placeholder instead.

### Adding a project

The easiest way is the [admin area](#admin-area): **Companies → Add a company**. To do it by hand:

1. Copy `content/projects/uvalid.json` to `content/projects/<slug>.json`. The file name must match `slug`.
2. Fill in the fields. `order` controls position; `featured` puts it on the home page; `filters`
   chooses its Our Work categories (`websites`, `digital-platforms`, `software`,
   `branding-design`, `technology-automation`). Filters only appear once a project uses them.
3. Choose a `theme` (background, foreground, accent and a generative `pattern`: `flow`,
   `rings`, `grid` or `radial`). It colours the stage, case study hero and Open Graph image.
4. If it has a `liveUrl`, run `npm run capture -- <slug>` to add real screenshots. Otherwise,
   add images to `public/work/<slug>/` and reference them in `media`.
5. Link it from capabilities via `relatedProjects` in `capabilities.json`.
6. Run `npm run content:check`.

The case study template has twelve parts: hero, overview, objectives, challenges, Synapse's
contribution, design and development approach, previews, key features, technology stack,
results and outcomes, live website and next project. Empty sections (no stack, no outcomes,
no live URL) are left out of the page; in review mode they show a placeholder instead.
Review mode flags draft text, but a production build publishes it as written, so clear
`review.pending` before launch. **Do not add outcomes or metrics the client has not confirmed.**

### Ecosystem entries

Ecosystem entries declare their relationship to Synapse with `relationship.type`:

| Type | Label shown |
| --- | --- |
| `internal-product` | Internally developed product |
| `affiliated-business` | Affiliated business |
| `technology-partner` | Technology partner |
| `client-project` | Client platform |
| `unconfirmed` | Ecosystem member (default; implies no ownership) |

Use `unconfirmed` until the relationship is agreed in writing. The legend on the Solutions
page explains every type, so visitors never infer ownership.

### Optional sections (Insights, News, Lab, Careers)

`site.json → sections` switches them on. Nothing is published until a section is enabled
**and** has published content: an empty section returns 404 and is left out of the sitemap.

- **Insights** (`/insights`, `/insights/<slug>`) is implemented. Add posts to
  `content/posts/` (`kind: "insight"`), set `sections.insights` to `true` and add
  `{ "label": "Insights", "href": "/insights" }` to `navigation`.
- **News** and **Lab** use the same post model (`kind: "news"` / `"lab"`) and are published
  within `/insights` when their flag is also on. To give either its own route, copy
  `src/app/insights` and filter by kind.
- **Careers** is reserved in `site.json`. No page exists yet; build one only when there are
  roles to publish.

## Admin area

A password-protected back office at **`/admin`** for the content that changes most:

| Screen | What it manages |
| --- | --- |
| **Companies** | The companies Synapse works with: each one's stage on the home page ("Ideas made real") and in Our Work, and its case study page. Add, edit, show or hide, put on or take off the home page, reorder and delete. Edit the name, project details, live website, Our Work filters, related capabilities, stage colours and pattern, desktop and mobile screenshots, the whole case study, and search text. |
| **Ecosystem** | Ecosystem profiles (UValid, Stark…): relationship, overview, features, logo, colours and related company. |
| **Synapse details** | Taglines, summary, contact details, social profiles and the legal entity used by the Privacy Policy and Terms. |
| **Dashboard** | Counts, and everything still marked "To confirm". |

### Setting it up

```bash
npm run admin:setup   # choose the sign-in email and password (12+ characters), and
                      # optionally connect GitHub (see Saving to GitHub)
npm run dev           # then open http://localhost:3000/admin
```

`admin:setup` stores a hash of the password, never the password itself, in `.env.local`
(which is not committed). Run it again to change the password or the GitHub details; it
offers to keep whatever is already set up. On a host, set the same variables
(`ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`, and `ADMIN_GITHUB_*` if used)
in its environment settings instead. At the end, `admin:setup` lists them and can show their
values to copy across.

### How saving works

The admin area edits the same JSON files in `/content` that the site is built from, so
nothing is stored anywhere else and the files remain the source of truth. It saves them in
one of two places (the sidebar's **Saves to** and the dashboard say which):

- **This copy's files** (the default): `/content` and `public/uploads/` on the machine the
  site runs on. Changes are live straight away: the affected pages, the sitemap and the Open
  Graph images are regenerated on their next visit, with no rebuild.
- **GitHub**, when `ADMIN_GITHUB_REPO` is set: each change becomes one commit to the
  repository, and the host rebuilds the live site from it. See
  [Saving to GitHub](#saving-to-github).

Either way:

- Every save is checked against the content schemas first, and all the files a change
  touches are saved together (in one commit on GitHub), so a half-made change can never
  reach the site. Problems are listed at the top of the form with links to the fields.
- New companies and profiles start **hidden**, so they can be completed before they appear.
- Each field that is not yet confirmed has a **To confirm** switch. It sets `review.pending`,
  which drives review mode and `npm run content:check`, exactly as in hand-edited files.
- Uploaded screenshots and logos (JPEG, PNG or WebP, up to 10 MB, or 4 MB when saving to
  GitHub) are saved to `public/uploads/`. Their dimensions are read from the file, and alt
  text is required. On GitHub, an upload is only committed if the change it belongs to is
  saved.

### Saving to GitHub

With this set up, the admin area works on any host, including Vercel, and the live website
updates itself: each save is committed to the repository, and the host deploys it like any
other commit.

1. **Create an access token** on GitHub, signed in as someone who can push to the
   repository: your picture › **Settings** › **Developer settings** › **Personal access
   tokens** › **Fine-grained tokens** › **Generate new token**.
   - **Repository access:** *Only select repositories*, and choose this site's repository.
   - **Permissions:** give **Contents** *Read and write* access (GitHub adds *Metadata:
     Read-only* itself). Nothing else is needed.
   - **Expiration:** pick a date and note it. When the token expires, saving stops with a
     clear message until you replace `ADMIN_GITHUB_TOKEN`.
   - Copy the token when it is shown; GitHub shows it only once.
2. **On your computer**, run `npm run admin:setup` and answer *y* to "Save changes
   straight to GitHub?". It asks for the repository (for example `Aako78/Synapse`) and the
   token, checks them with GitHub (without changing anything), and asks which branch the
   live site deploys from. Press Enter for the repository's default branch.
3. **On the host**, add the variables `admin:setup` lists to its environment settings (on
   Vercel: the project › **Settings** › **Environment Variables**), then redeploy so they
   take effect. Make sure the host deploys the live site from the same branch the admin
   area saves to (on Vercel, the production branch, normally the repository's default).

What to expect:

- Each save, delete, reorder or show/hide is **one commit**, with a message such as
  "Update company: Fairmont Shark", by the token's owner. The confirmation links to it, and
  the dashboard links to the list of recent changes.
- The live website shows the change once the host has rebuilt it, usually within a few
  minutes. The admin area itself shows the saved version straight away, and newly uploaded
  images are served from GitHub until the rebuild finishes.
- A copy of the site on your computer doesn't change when you save to GitHub, even if you
  saved from it: download or pull the repository again to get the latest content.
- If two people save at the same moment, the later change is reapplied on top of the
  earlier one rather than overwriting it.
- If GitHub refuses a save (an expired token, missing access, a protected branch, GitHub
  being down), nothing is changed and the message says what to fix. Branches that only
  accept changes through pull requests can't be saved to directly.
- Every earlier version stays in the repository's history. To undo a change, edit it back
  in the admin area.

### Where it can run

- **Anywhere, saving to GitHub.** This is the way to edit the live site on Vercel and other
  serverless hosts, whose files are read-only. See [Saving to GitHub](#saving-to-github).
- **Your own computer, saving to files**, works out of the box. Edits change the files in
  `/content` and `public/uploads`, which you then commit or upload with the rest of the site.
- **A server or container with a persistent disk** (a VPS, or Render, Railway or Fly.io with
  a volume) running `npm run build && npm start` can save to files and be edited live. Back
  up `/content` and `public/uploads`, and don't let a redeploy from Git overwrite them.
- **A serverless host saving to files** can't save: the admin area still opens there and
  explains why each save fails.

### Security

- The admin area stays locked until a login is configured. Passwords are checked in constant
  time, and sign-in attempts are rate limited per IP address.
- Sessions use a signed, `HttpOnly`, `SameSite=Strict` cookie scoped to `/admin` that lasts
  12 hours. Changing the password or `ADMIN_SESSION_SECRET` ends every session.
- Every admin page and action checks the session on the server. Forms use Next.js Server
  Actions, which refuse cross-site requests. The upload route checks the session, the
  request's origin, the file's size and its real type (from its bytes, not its name).
- Admin pages are `noindex` and disallowed in `robots.txt`.
- The GitHub token is only used on the server and never reaches the browser. Limit it to
  this one repository with Contents access only, and give it an expiry date. Uploads are
  signed by the server, so only images uploaded through the admin area can be committed,
  and only into `public/uploads/`.
- There is one login. Share it only with people who should be able to change the live site.

## Contact form

`/contact` posts to `src/app/api/contact/route.ts`. Each submission goes through these steps in order:

1. Same-origin check, then a 32 KB body limit.
2. Per-IP rate limit (`CONTACT_RATE_LIMIT`, default 5 per 10 minutes).
3. Honeypot field.
4. Signed timing token: a submission faster than 3 seconds or older than 24 hours is rejected.
5. Optional Cloudflare Turnstile.
6. Server-side validation with the same schema as the browser.
7. Delivery via Resend and/or webhook.

An enquiry counts as delivered only when a provider accepts it. The visitor then sees a
confirmation with a reference such as `SYN-261207-K4P2Q`. If no provider is configured
(HTTP 503) or delivery fails (HTTP 502), the form says plainly that the message was **not**
sent. If `company.json` has a contact email, the form also offers it. Submissions are never
faked.

**Webhook payload**

```json
{
  "type": "enquiry",
  "reference": "SYN-261207-K4P2Q",
  "submittedAt": "2026-12-07T10:20:59.484Z",
  "enquiry": { "name": "…", "company": "…", "email": "…", "phone": "", "enquiry": "new-project",
               "projectType": "website", "budget": "", "message": "…", "consent": true,
               "labels": { "enquiry": "A new project", "projectType": "Website or digital experience", "budget": "" } }
}
```

To verify the signature, compute an HMAC-SHA256 of the raw request body with
`CONTACT_WEBHOOK_SECRET` and compare it to the header using a constant-time comparison:

```js
const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
const valid = crypto.timingSafeEqual(Buffer.from(header), Buffer.from(expected));
```

**Rate limiting on serverless hosting.** The limiter is in memory, so each server instance
counts separately. That is adequate for a marketing site. For stronger protection, enable
Turnstile, or replace `src/lib/contact/rate-limit.ts` with a shared store such as Upstash
Redis. The interface is a single function.

The form links to the Privacy Policy and asks for explicit consent. Links such as
`/contact?service=software-engineering` or `/contact?enquiry=partnership` prefill the form.

## SEO and analytics

- Per-page metadata, canonical URLs and Open Graph and Twitter cards. Generated Open Graph images
  are in each route's `opengraph-image.tsx`.
- JSON-LD: Organization and WebSite on every page, BreadcrumbList and CreativeWork on case studies.
- `sitemap.xml` and `robots.txt` are generated from content. Indexing is blocked unless
  `NEXT_PUBLIC_SITE_URL` is a real domain, so previews are never indexed.
- Analytics: Plausible (cookieless) when configured. Interaction events are sent through
  `track()` in `src/lib/analytics.ts`: `case_study_open`, `work_filter`,
  `enquiry_submit_attempt`, `enquiry_validation_error`, `enquiry_submitted` and `enquiry_error`.
  Each also fires as a `synapse:track` DOM event, so a tag manager can listen without code changes.
  No event carries personal data.

## Design system

Tokens are defined in `src/styles/globals.css` (`@theme`):

- **Colour:** Carbon `#101110`, Off-White `#F0F0E9`, Neural Green `#B7FA74` (signal only:
  active states, calls to action, impulses) and Graphite `#777C78` (decorative lines and fills).
  Body-text tones are contrast-adjusted versions of graphite: `mute-dark` `#9A9F9B` on carbon
  (7.0:1) and `mute-light` `#5E635F` on off-white (5.4:1). Graphite itself fails WCAG AA for text.
- **Surfaces:** each section sets `data-theme="dark" | "light"`. Semantic utilities (`bg-bg`,
  `text-fg`, `text-mute`, `border-line`) follow the surface. The floating navigation reads
  the section beneath it and adapts its contrast.
- **Type:** Host Grotesk (variable, self-hosted) for display and text, and JetBrains Mono for
  small uppercase labels. The fluid scale runs from `text-mega` to `text-label`, with tight tracking on display sizes.
- **Graphic language:** the neural field (`src/lib/visuals/neural.ts`) shows two clusters joined
  across a cleft, with impulses travelling node to node and the pointer acting as a neuron.
  Project and ecosystem artwork is generated deterministically at build time from a seed
  (`src/lib/visuals/art.ts`), so every project has a unique, stable visual identity without stock imagery.

Creative references (Locomotive, Metalab, Clay, Tiny, Basement, Bending Spoons) informed the
pacing, structure and navigation feel only. No layouts, assets or code were copied.

## Motion and accessibility

- Scrolling is native, with Lenis smoothing for mouse wheels only. There is no scroll-jacking,
  and touch scrolling is untouched.
- Animations use GSAP with ScrollTrigger and SplitText. Hero and title intros are pure CSS, so they appear without JavaScript.
- `prefers-reduced-motion` turns off reveals, page transitions, smooth scrolling and the neural field's
  movement (a static frame is drawn). Without JavaScript, all content is visible and the
  capability panels are expanded.
- The pointer effects (magnetic buttons, the "View case study" marker) are subtle, and appear only
  on fine pointers.
- Accessibility targets WCAG 2.2 AA:
  - a skip link, landmarks and one `h1` per page
  - visible focus, and a focus trap plus Escape for the mobile menu
  - `aria-current` on navigation, and native buttons with `aria-expanded` and `aria-pressed`
  - accessible form errors (summary, inline messages, `aria-invalid` and `aria-describedby`)
  - focus moved to the main content after page transitions
  - targets at least 24×24px

## Testing

```bash
npm run build && npm run test:e2e
```

`scripts/e2e.mjs` starts the production server and drives Chromium through:

- **Every page,** at desktop (1440), tablet (834) and mobile (390) widths:
  - HTTP status and console errors
  - title, description, canonical, Open Graph and JSON-LD
  - one `h1`, and no horizontal overflow
  - target sizes, and axe-core WCAG 2.2 A/AA
- **Links:** every internal link and on-page anchor, and safe external links.
- **Routes and headers:** 404s for unknown and disabled routes, and the sitemap, robots, manifest, icons, Open Graph images and security headers.
- **Navigation:**
  - each link and the transition overlay, and focus management
  - adaptive nav contrast
  - the skip link and back-to-top
  - the mobile menu: open, focus trap, Escape, navigate
- **Work filter:** state, URL and deep links. **Capabilities accordion:** keyboard access.
- **Reduced motion, and rendering with JavaScript disabled.**
- **Enquiry form:**
  - prefill from the URL, validation, the error summary and the loading state
  - a real submission
- **Contact API:** honeypot, timing token, forged token, validation, origin and size limits.
- **Admin area:**
  - access control: signed-out redirects, upload origin and session checks, and safe upload paths
  - sign-in, including a wrong password
  - every admin screen at desktop and mobile widths: console errors, axe, overflow and `noindex`
  - editing on the server the script starts: edit a company with a screenshot upload, check
    the validation messages, then add, show, reorder and delete a company, edit an ecosystem
    profile and the contact email, and sign out. Each change is checked on the public pages
    and in the sitemap. `content/`, `public/uploads/` and the server's page cache are copied
    first and put back afterwards. The script uses a throwaway login, so `.env.local` is
    not needed.
  - saving to GitHub, against a stand-in for the GitHub API (`scripts/github-mock.mjs`) on a
    second server: an edit with two uploads makes one commit holding only the image kept, a
    change made at the same moment as someone else's is reapplied on top, adding and
    deleting a company, the default branch (named with a slash), refused saves (no access,
    bad token, missing branch, GitHub down) with their messages and axe, and that nothing on
    this machine changed. The real GitHub is never contacted, and any `ADMIN_GITHUB_*`
    settings in `.env.local` are ignored.

Full-page screenshots are saved to `test-results/screens/` for visual review.

Set `E2E_EXPECT_DELIVERY=1` together with a delivery provider (for example `CONTACT_WEBHOOK_URL`
pointing at a local receiver) to assert a confirmed submission and reference. Use
`E2E_BASE_URL` to test a running deployment. Add `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`
to include its signed-in admin screens. Nothing is edited on a server the script did not start.

## Deployment

The site suits any Node.js host. The public site is tuned for Vercel: static pages, one
serverless route and image optimisation. To save from the admin area on the live site, set
up [Saving to GitHub](#saving-to-github), or use a host with a persistent disk (see
[Where it can run](#where-it-can-run)).

1. Set `NEXT_PUBLIC_SITE_URL` and at least one delivery provider. Also set `CONTACT_FORM_SECRET`.
2. Run `npm run content:check -- --strict` and resolve everything pending. See CONTENT-REVIEW.md.
3. Check that the Privacy Policy and Terms of Use have had legal review, and that the legal fields in `company.json` are complete.
4. To use the admin area on the host, set `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` and `ADMIN_SESSION_SECRET`, plus `ADMIN_GITHUB_REPO` and `ADMIN_GITHUB_TOKEN` to save to GitHub.
5. Build and deploy. Security headers (CSP, HSTS, frame and referrer policies) are set in `next.config.ts`.

## Project structure

```
content/                 JSON content (see content/README.md)
scripts/                 admin setup, content check, screenshot capture, end-to-end tests
                         (with a stand-in GitHub API)
src/app/
  (site)/                public pages, with the site navigation and footer
  admin/                 admin area: sign-in, dashboard, companies, ecosystem, details, upload route
  api/contact/           contact form API
  uploads/               serves images uploaded through the admin area
src/components/
  admin/                 admin layout, editors and form fields
  brand/                 Synapse mark and wordmark
  contact/               enquiry form
  content/               review-mode helpers (Pending, ReviewBanner)
  ecosystem/ home/ work/ page-specific sections
  layout/                navigation, footer
  motion/                smooth scroll, page transitions, reveals, magnetic, parallax
  sections/ ui/          shared building blocks
  visuals/               neural field, generative art, device frames, glyphs
src/lib/
  admin/                 admin auth, sessions, content store (files or GitHub), uploads,
                         validation, actions
  content/               schemas + loaders (the single content API)
  contact/               validation, token, rate limit, Turnstile, delivery
  motion/ visuals/       GSAP setup, hooks, neural renderer, art generator
  seo.ts og.tsx env.ts analytics.ts
src/styles/globals.css   design tokens and global styles
```

## Moving to a CMS

Pages read content only through `src/lib/content/index.ts`: `getProjects()`, `getAbout()`,
`getEcosystem()` and the others. To move to a headless CMS (Sanity, Contentful, Payload, a
Git-based CMS…):

1. Model the CMS types on the Zod schemas in `src/lib/content/schema.ts`, which are deliberately flat
   and explicit. Keep `review.pending` as a field, or map it to the CMS's own workflow.
2. Re-implement the loaders in `index.ts` to fetch from the CMS and parse with the same schemas.
3. Trigger rebuilds or on-demand revalidation from CMS webhooks.

No component needs to change.
