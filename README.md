# sosimtech.github.io

The SoSimTech website — a static, dependency-free site (HTML + CSS + vanilla JS) served at
https://www.sosimtech.com/ from GitHub Pages.

## Design (2026 "Studio Annual" refresh)

Warm paper + ink + electric blue, tangerine and sunbeam amber; Syne display type with Instrument
Serif accents, Instrument Sans body and JetBrains Mono labels. The pinwheel mark from the favicon
is reused as an inline SVG symbol (`#pin`) for badges, bullets and ticks. Fonts are self-hosted
as variable woff2 files in `assets/fonts/` (latin + latin-ext subsets, preloaded) — no third-party
font requests.

- `index.html` — homepage: hero ("Software that ships."), client proof, marquee, product rooms
  (Pixola in violet, PDFchai in cobalt), services index, process band, studio, team, FAQ, contact
  and footer. Also meta/OG tags, JSON-LD (Organization, WebSite, FAQPage, Pixola &
  PDFchai apps) and the GA tag.
- `styles.css` — the design system, shared components (nav, buttons, product rooms, invoice
  stage, doc tabs, FAQ, footer, back-to-top FAB) and homepage layout. Breakpoints at 1120px,
  980px, 700px, 560px, 420px and 380px.
- `products/product.css` — product detail page styles (hero, facts, blocks, cards, steps,
  gallery, templates, CTA).
- `main.js` — progressive enhancements: smart frosted nav (hides on scroll down, shows on scroll
  up) + scroll progress, full-screen mobile menu, scroll-spy, count-up stats, Pixola look comparer
  (drag / touch / keyboard + one-time teaser sweep), copy-prompt button, PDFchai doc-type tabs
  (invoice / quotation / receipt) + "generate preview" stamp, service row → contact form prefill,
  FAQ accordion, staggered reveals, word-by-word tagline reveal, magnetic buttons, pointer spotlight
  & subtle 3D tilt on cards, hero badge parallax and a back-to-top button with a scroll-progress ring. All effects are
  pointer/reduced-motion aware; no-JS visitors get the full page.
- `404.html` — branded not-found page (GitHub Pages serves it automatically).
- `assets/` — brand logo, team photos, client logos, OG card, self-hosted fonts.
- `assets/products/` — Pixola imagery/icon and the PDFchai icon used in the product showcase.
- `products/` — product detail pages for Pixola (`products/pixola.html`) and PDFchai
  (`products/pdfchai.html`).

## Sections

Home: Hero → clients → marquee → products → services → process → studio → team & advisors → FAQ
→ contact → footer.

## Local preview

```sh
python3 -m http.server 8791
# open http://localhost:8791
```

No build step, no package manager. Edit the files and push.

## SEO, GEO & performance

- On-page SEO: unique titles/descriptions, canonical URLs, Open Graph + Twitter cards, one H1 per
  page, descriptive alt text, semantic headings, 404 noindex.
- Structured data (validated JSON-LD): Organization, WebSite, WebPage, FAQPage, SoftwareApplication
  and BreadcrumbList.
- Crawling: `robots.txt` (explicitly allows search and AI crawlers), `sitemap.xml`, and
  `llms.txt` / `llms-full.txt` for AI answer engines. Pages link to `llms.txt` via
  `rel="alternate"`.
- Images are served as optimised WebP at display-appropriate sizes, with responsive `srcset` for
  the hero and gallery; the team/advisor portraits and product icons use small thumbnails.
- Fonts are self-hosted and preloaded; no third-party font requests.
- Lighthouse (local, mobile throttling): Home 91, Pixola 91, PDFchai 95 performance; accessibility,
  best practices and SEO 100. Desktop Home: 100 across the board. CLS is 0 on every page.
- Re-run an audit locally with:
  ```sh
  CHROME_PATH="/path/to/Chrome" npx lighthouse http://localhost:8791/ \
    --only-categories=performance,seo,accessibility,best-practices --view
  ```
