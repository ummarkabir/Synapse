# Content review

Everything on this list is either **proposed copy** or **information that was not supplied**.
Nothing here has been invented and presented as fact. Draft text is written so it can be
signed off as-is or replaced. Missing facts are left empty and hidden rather than guessed.

- **Find them on the site:** run `npm run dev`, or set `NEXT_PUBLIC_CONTENT_REVIEW=true` on a
  preview deployment. Each item below has a dashed outline and a "To confirm" label.
- **List them:** run `npm run content:check`.
- **Gate a launch:** run `npm run content:check -- --strict`, which fails while anything is pending.

When an item is confirmed, edit the JSON file and remove its path from `review.pending`.

---

## What was verified from the brief

| Fact | Where it is used |
| --- | --- |
| Name, descriptor, primary and secondary taglines | Site-wide |
| Fairmont Shark: client, industry (Clean Technology & Electric Mobility), project (Digital Experience and Web Development), live site sharksolarsystems.com | Work, case study |
| UValid: platform and website developed by Synapse; project (Digital Platform and Web Development) | Work, case study, ecosystem |
| Stark Microfinance Bank: one of Synapse's own products; Synapse delivered its digital banking platform, digital experience and website | Work, case study, ecosystem |
| Homepage copy: hero, philosophy manifesto and section titles | Home |
| Page titles: About, Contact and the Ecosystem subtitle | About, Contact, Solutions |

## 1 · Information not supplied (hidden until added)

| Item | File | Notes |
| --- | --- | --- |
| Contact email, phone, location | `company.json → contact` | The contact page shows a placeholder in review mode. Once an email exists, form errors also offer it as a fallback. |
| Social profiles | `company.json → social` | The footer shows the descriptor instead. |
| Legal entity name, company number, registered address, jurisdiction, privacy contact | `company.json → legal` | Used in the footer, Privacy Policy and Terms. Governing law appears only once a jurisdiction is set. |
| UValid website URL | `projects/uvalid.json → liveUrl`, `ecosystem/uvalid.json → url` | The live-site links stay hidden until set. |
| UValid industry | `projects/uvalid.json → industry` | |
| Stark Microfinance Bank website URL | `projects/stark.json → liveUrl`, `ecosystem/stark.json → url` | To be added; then run `npm run capture -- stark`. |
| Stark Microfinance Bank: purpose, features, logo | `ecosystem/stark.json` | |
| Project screenshots | `projects/*.json → media` | The live sites could not be reached from the build environment. Run `npm run capture` (see README). Until then, the device frames show typographic covers. |
| Technology stack and outcomes for all projects | `projects/*.json → caseStudy.stack / outcomes` | Hidden until supplied. **Use only confirmed results.** |
| Project years | `projects/*.json → year` | |
| Client and ecosystem logos and brand colours | `projects/*.json → theme`, `ecosystem/*.json → identity, logo` | The current colours and generative patterns are Synapse-authored placeholders. |
| Navigation reference screenshot | — | The brief mentions an attached navigation screenshot, but no attachment was received. The navigation was built from the written description (Tiny-style floating, centred, rounded). |

## 2 · Proposed copy awaiting sign-off

| Area | File → fields | What to check |
| --- | --- | --- |
| Capabilities | `capabilities.json → capabilities` | The four capability descriptions were supplied. The services, use cases and "related work" links are proposed: confirm they match what Synapse actually offers. |
| About | `about.json → introduction, vision, mission, values, engagement` | Positioning, the five values and the three engagement models (Projects, Partnerships, Advisory). There are no team, office, award or statistic claims. |
| Contact | `contact.json → steps, budgets` | The "what happens next" steps (response process), and the budget bands and currency (£). |
| Fairmont Shark case study | `projects/fairmont-shark.json → summary, caseStudy.*` | The overview, objectives, challenges, contribution, approach and features are written from the public positioning of the business only. Verify each with the team that delivered the work. |
| UValid case study | `projects/uvalid.json → summary, caseStudy.*` | Same as above. Much of the copy is generic until the platform's purpose is supplied. |
| Stark Microfinance Bank case study | `projects/stark.json → caseStudy.*` | The overview and contribution reflect the confirmed scope (platform, experience, website). The objectives, challenges, approach and features (including "Security by design") are proposed: confirm they reflect the work. Also confirm the related capabilities (Web & Digital Experiences, Software Engineering). |
| Stark Microfinance Bank profile | `ecosystem/stark.json → purpose, features` | Its purpose text is a stated placeholder. |
| UValid profile | `ecosystem/uvalid.json → purpose, relationship.type` | See section 3. |

## 3 · Relationships: please confirm, do not assume

**Stark Microfinance Bank** is set to `internal-product`, as confirmed. It is shown as
"Internally developed product", described in the legend as "conceived, built and operated by
Synapse". If Synapse built the bank's platform but the bank is run by a separate licensed
entity, `affiliated-business` may describe it more accurately.

**UValid** uses the relationship type **`unconfirmed`**, which is shown as "Ecosystem member".
It implies no ownership or affiliation. Choose one of these once agreed:

- `internal-product`: Internally developed product
- `affiliated-business`: Affiliated business
- `technology-partner`: Technology partner
- `client-project`: Client platform

UValid is described as "a digital platform developed by Synapse", which is the verified
fact. Confirm whether it is Synapse's own product, an affiliated business or a client platform.

## 4 · Legal pages

`/privacy` and `/terms` are drafts written for a UK business, referring to the UK GDPR, the Data
Protection Act 2018 and the ICO. **They need legal review before launch.** In particular:

- the data controller's identity and contact details (from `company.json → legal`)
- the processors named: hosting provider, email delivery (e.g. Resend), and Cloudflare
  Turnstile and Plausible if enabled. The list updates automatically from configuration.
- the retention period for enquiries (currently "up to 24 months after our last contact")
- the governing law and jurisdiction
- the "last updated" date (`company.json → legal.lastUpdated`)

## 5 · Brand assets created for this build

The Synapse mark (two terminals and an impulse) and the wordmark lockup were designed for the
site in `src/components/brand/Logo.tsx`. Replace them with official artwork if it exists, or
confirm them. The favicon, Apple touch icon and Open Graph images use the same mark.
