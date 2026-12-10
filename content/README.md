# Content

All of the website's copy and structured data lives here. Pages read it at build time and
validate it against `src/lib/content/schema.ts`. If a field is the wrong type or missing, the
build stops and names the file and field.

Companies (`projects/`), ecosystem profiles (`ecosystem/`) and `company.json` can also be
edited in the admin area at `/admin` (see the main README › Admin area). It writes these same
files (on disk, or as commits to the GitHub repository), keeps them in this format and
validates every save, so either way of editing is fine.

After any edit by hand, run:

```bash
npm run content:check
```

## Conventions

- **British English**, with sentence case for headings and no marketing superlatives.
- **`null` means "not supplied".** The site hides it; it does not guess. Use `null` for
  unknown single values and `[]` for unknown lists.
- **`review.pending`** lists the dot-paths of fields that still need confirmation (for
  example `"caseStudy.objectives"`, `"contact.email"`). They are flagged on the page in review
  mode. Remove a path once it is confirmed.
- **`published: false`** keeps a project, ecosystem entry or post out of the site entirely.
- **`seo`** (`title`, `description`) sets the page's search and sharing text. Keep descriptions
  under about 155 characters (200 at most).
- **Slugs** use lowercase letters, numbers and hyphens, and match the file name.

## Files

### `company.json`

Name, descriptor, taglines and summary. `contact` (email, phone, location), `social`
(`[{ "label": "LinkedIn", "url": "https://…" }]`) and `legal` (entity name, company number,
registered address, jurisdiction, privacy contact, last-updated date) feed the footer, contact
page and legal pages.

### `site.json`

- `navigation`: the items in the floating navigation, in order. The wordmark always links home.
- `cta`: the highlighted button in the navigation.
- `sections`: switches for Insights, News, Lab and Careers (see the main README). Keep them
  `false` until there is real content.

### `capabilities.json`

`intro` for the Solutions page, plus four `capabilities`. Each has:

- `id`: also the anchor and the `?service=` value that prefills the contact form
- `number`, `title`, `summary` and `overview`
- `services` (title and description), `useCases`
- `relatedProjects` (project slugs)
- `glyph` (`web`, `software`, `intelligence` or `strategy`)

### `about.json`

The About page:

- hero, introduction, vision and mission
- philosophy (design, engineering and principles), values and innovation steps
- engagement models and the ecosystem summary

### `contact.json`

Contact page copy, the response `steps`, and the option lists for `enquiryTypes`,
`projectTypes` and `budgets`. Each option has a stable `value` (sent with the enquiry) and a
human `label`. Change labels freely. If you change a `value`, also update any links that
prefill it.

### `projects/<slug>.json`

One file per project:

- **Basics:** `order`, `featured` and `filters` (categories on Our Work).
- **Facts:** `client`, `industry`, `category`, `year`, `liveUrl` and `summary`.
- **`theme`:** colours and generative pattern for its stage and case study.
- **`media`:** `desktop` (tall full-page capture), `mobile` and `gallery`. Each image has `src`,
  `alt`, `width` and `height`. `npm run capture` fills these from the live site.
- **`caseStudy`:** overview, objectives, challenges, contribution, approach (with steps),
  features, stack and outcomes. `stack` and `outcomes` are hidden while empty.
- **`capabilities`:** capability ids this project demonstrates.

### `ecosystem/<slug>.json`

One file per platform, product or initiative in the Synapse ecosystem:

- `name`, `category`, `summary`, `overview`, `purpose` and `features`
- `url` and `logo`
- `identity` (colours and pattern)
- `relatedProject` (a project slug)
- `relationship`: a `type` (see the main README; use `unconfirmed` until agreed) and a
  one-line `statement` of the verified connection

### `posts/<slug>.json`

Articles for Insights, News and Lab. Each has `kind` (`insight`, `news` or `lab`), `title`,
`excerpt`, `date` (YYYY-MM-DD), `author` and `body`. The body is an ordered list of blocks:

```json
[
  { "type": "paragraph", "text": "…" },
  { "type": "heading", "text": "…" },
  { "type": "quote", "text": "…", "cite": "…" },
  { "type": "image", "src": "/insights/example.jpg", "alt": "…", "width": 1600, "height": 900 }
]
```

Images go in `public/`.
