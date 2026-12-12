# sosimtech.github.io

The SoSimTech website — a static, dependency-free site (HTML + CSS + vanilla JS) served at
https://www.sosimtech.com/ from GitHub Pages.

## Structure

- `index.html` — page markup, meta/OG tags, JSON-LD (Organization, WebSite, FAQPage, Pixola & PDFchai apps), GA tag.
- `styles.css` — all styles. Custom properties in `:root`; breakpoints at 1020px, 760px, 560px and 440px.
- `main.js` — sticky nav state, mobile menu, fail-safe scroll reveals (never leaves content hidden).
- `assets/` — brand logo, team photos, client logos.
- `assets/products/` — Pixola imagery/icon and the PDFchai icon used in the product showcase.
- `products/` — product detail pages for Pixola (`products/pixola.html`) and PDFchai (`products/pdfchai.html`).

## Sections

Hero → client proof strip → products (Pixola, PDFchai) → services → process → studio → team & advisors → FAQ → contact → footer.

## Local preview

```sh
python3 -m http.server 8791
# open http://localhost:8791
```

No build step, no package manager. Edit the files and push.
