# AGENTS.md — AndanteFit Repository Guide

This file is the entry point for AI coding agents working on the andantefit.info repository.

## What This Project Is

AndanteFit is a static HTML website (GitHub Pages) for a clinical hardware device that automates the Short Physical Performance Battery (SPPB) — the international gold standard for measuring physical function in older adults. The site is multilingual (English, Korean, Spanish, Japanese) and serves clinicians, geriatric researchers, and pharmaceutical companies.

**Live site:** https://andantefit.info  
**Hosting:** GitHub Pages (branch: main, CNAME: andantefit.info)

## Project Structure

```
/
├── index.html              # Homepage (EN)
├── sppb.html               # SPPB concept, scores, cutoffs, guidelines (EN)
├── sppb-test.html          # SPPB administration protocol (EN)
├── product.html            # Product/device details (EN)
├── validation.html         # Peer-reviewed evidence (EN)
├── references.html         # Institutional clients (EN)
├── case-studies.html       # Case study index (EN)
├── sppb-test.html          # Interactive SPPB scoring tool (EN)
├── product.md              # Clean Markdown version for AI agents (EN)
├── llms.txt                # AI agent site index (EN)
├── robots.txt              # Crawler access rules
├── AGENTS.md               # This file
├── sitemap-main.xml        # Sitemap index
├── css/style.css           # Single stylesheet (911 lines)
├── js/
│   ├── language-manager.js # Browser language detection + redirect
│   ├── main.js             # Common functionality (nav, lazy-load, copy-for-ai)
│   └── navigation.js       # Navigation component
├── assets/                 # Images and SVGs
├── data/publications.json  # 50+ peer-reviewed SPPB publications database
├── includes/footer.html    # Shared footer component
├── case-studies/           # Individual case study HTML files (EN)
├── ko/                     # Korean language mirror (same structure as root)
├── es/                     # Spanish language mirror
└── jp/                     # Japanese language mirror
```

## Key Patterns and Conventions

- **No build system.** All HTML is hand-authored. Edit `.html` files directly.
- **Sitemaps are generated, not hand-edited.** After adding or renaming a page,
  run `python3 tools/build-sitemaps.py` and commit the result. It rebuilds every
  `sitemap-*.xml` from what is on disk and sets `lastmod` from git, which is what
  tells Google a sitemap is worth re-reading. A page is included when its
  `rel=canonical` points at itself, so redirect stubs and per-locale English
  fallbacks stay out without a hand-kept exclusion list.
- **Case-study lists are generated too.** Each locale's `case-studies.html` holds
  its list and its field-filter chips between markers; both come from
  `python3 tools/build-case-lists.py`. Do not hand-edit inside
  `<!-- case-list:begin -->` or `<!-- case-filter:begin -->` — the next run
  overwrites it. Titles are read from each article's own `<title>`, and
  `noindex` articles are skipped.

  The same script writes the **related-reading blocks**
  (`<!-- related-cases:begin -->` … `<!-- related-cases:end -->`, inserted just
  above the footer include): every article lists up to four articles from its
  own field, and the core pages (`sppb`, `sppb-test`, `frailty`, `validation`,
  and the KO/JP-only topic pages) list the stems picked in `CORE_LINKS`. These
  are the main internal links into the articles — without them an article is
  reachable only from the index and the sitemap — so keep `CATEGORY` and
  `CORE_LINKS` current. Write each `<title>` query-first (the term people
  search, then the specifics); the visible `<h1>` can stay headline-style.

  **React articles are pre-rendered.** About two dozen early articles render
  their text from a `<script type="text/babel">` block. Their `#root` holds a
  copy of the rendered markup between `<!-- prerender:begin -->` markers so the
  text is in the page source; React replaces it on load. After editing the JSX
  of one of them, run `node tools/prerender-react-articles.cjs` (see its header
  for running it where unpkg.com is blocked). Escape `>`/`<` in JSX text as
  `&gt;`/`&lt;` — a syntax error blanks the whole page.

  **Share images.** KO articles without their own cover get a generated
  1200×630 card in `ko/assets/og/` from `node tools/build-og-cards.cjs ko`
  (headline, field label, date; see its header for the font). `og:image` must
  be an absolute `https://andantefit.info/...` URL.

  **Adding a case study — the whole procedure:**

  1. Create the article as `<locale>/case-studies/YYYY-MM-DD-Slug-XX.html`
     (`XX` is `EN`/`KR`/`JP`/`ES`/`RU`). Copy the head, inline `<style>` and
     footer/script paths from a recent article in that same locale — the
     relative depths differ per locale, and `/jp/` uses `footer-jp.html`.
     Self-canonical, and declare `hreflang` only for locales that actually
     have a version.
  2. Add the slug stem to `CATEGORY` in `tools/build-case-lists.py` so the
     article lands under the right field chip. The stem is the filename
     without the date and the language suffix, and it is shared across
     locales — one entry covers all five. Skipping this is not fatal: the
     article falls into `other` and still shows under "All".
  3. Run both generators and commit what they change:

     ```
     python3 tools/build-case-lists.py
     python3 tools/build-sitemaps.py
     ```

  Search Console needs nothing for this — the sitemap already lists the new
  URL. Requesting indexing for it only speeds things up.
- **Language routing** is handled by `js/language-manager.js` on every page load — it reads the browser's `navigator.language` and redirects to `/ko/`, `/es/`, or `/jp/` paths. Do not break synchronous script loading in `<head>`.
- **Navigation** is dynamically injected into `<div id="navigation-container">` by `js/navigation.js`. The navigation HTML is not in individual page files.
- **CSS variables** are defined at the top of `css/style.css`. Use these instead of hardcoded colors or sizes.
- **Bump the stylesheet version after editing `css/style.css`.** Every page links
  `/css/style.css?v=YYYYMMDD`; GitHub Pages lets browsers cache CSS, so without a
  new `v` returning visitors keep the old file and new markup shows unstyled.
  Replace it everywhere in one go, e.g.
  `grep -rl --include=*.html 'style.css?v=' . | xargs sed -i 's/style\.css?v=[0-9]*/style.css?v=YYYYMMDD/'`.
- **Multilingual parity:** Any content change to an English page should have a corresponding change in `/ko/`, `/es/`, `/jp/` equivalents. Note that Japanese pages live under `/jp/` (not `/ja/`).
- **Images** use `.webp` format where available for performance; PNG fallbacks exist.
- **Token count meta tags** are included in key page `<head>` sections for AI agent context budgeting.

## AEO (Agentic Engine Optimization) Files

This site implements AEO to ensure AI agents can discover and use the content:

| File | Purpose |
|------|---------|
| `/llms.txt` | AI agent site index with page descriptions and token estimates |
| `/ko/llms.txt`, `/es/llms.txt`, `/jp/llms.txt` | Language-specific AI agent indexes |
| `AGENTS.md` | This file — repository guide for AI coding agents |
| `robots.txt` | Explicitly allows all major AI crawlers |
| `*.md` (key pages) | Clean Markdown versions of content pages |

## Analytics

- **Google Analytics 4** — Measurement ID: `G-0L4ENVHFYP`
- Included via standard gtag script in each page's `<head>`
- Track AI referral traffic from: `claude.ai`, `chatgpt.com`, `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`

## No API / No Backend

This is a pure static site. There is no:
- REST API or GraphQL endpoint
- Server-side rendering
- Database
- Authentication system
- CMS

Contact/inquiry is via Formspree embedded in `product.html`.

## Content Guidelines

- All clinical claims must be supported by peer-reviewed publications listed in `data/publications.json`
- SPPB scores: 0–12 scale; cut-off ≤6 = severe functional limitation, ≤9 = moderate limitation
- Do not add unsupported medical claims
- Preferred terminology: "SPPB" (not "sppb"), "AndanteFit" (one word, capital A and F)

## Deployment

Push to `main` branch → GitHub Pages auto-deploys within ~1 minute. No build step required.
