# sosimtech.github.io

The SoSimTech website — a static, dependency-free site (HTML + CSS + vanilla JS + a small hand-written WebGL carousel) served at https://www.sosimtech.com/ from GitHub Pages.

## Design (2026 "Digital Universe" revamp)

A cinematic, porcelain-grey orbit wrapped around nine oversized curved chapter panels. Deep ink type, a single signal-yellow highlight, a WebGL 3D glass SOSIMTECH lockup that tilts with the pointer and a flat ink lockup as its fallback, plus poster art for every chapter. Space Grotesk carries display and body copy; JetBrains Mono carries navigation, metadata and controls. Both are self-hosted in `assets/fonts/` — no third-party font requests.

- `index.html` — full viewport home. A curved WebGL2 orbit of nine chapters (SoSimTech, Pixola, PDFchai, eComSuite, WillWize, Web platforms, Mobile apps, The studio, Let's talk). Fixed header, looping bottom-left chapter list with slow-motion thumbnail, active chapter panel, prev/next and auto orbit toggle, bracketed action-tag cursor, tile focus mode bar, chapter sheet dialog, deep links (`index.html#pixola` etc.) and a DOM poster fallback for failed WebGL2/loading and `<noscript>`.
- `orbit.js` — the orbit itself, written against raw WebGL2 (GLSL ES 3.00) with no dependencies. Curved ribbon path with a hairpin bend, 28-column fine-grid panels, spread of side neighbours and rounded 16:9 poster tiles built from the 1920×1080 WebP posters into mipmapped textures (1600×900 desktop, 1024×576 at ≤900px) with anisotropic filtering. A full-screen edge lens pass adds flare, smear, spectral chromatic split, mip blur and soft fringes; scroll/drag velocity drives chromatic aberration. Hover springs a tile 20% wider (a signed spring, so leaving briefly undershoots) while neighbours part, the poster cover-fits its widened tile without stretching and the light cross-fades the hovered tile up as the others step back; hover/click polygons sample the curved top/bottom edges plus the vertical edge-lens flare. Clicking a tile flies it 1:1 to a centre focus mode with dimmed, spread neighbours and a muted lens. Also drives the bottom-left chapter list: a looping two-copy vertical strip with a slow-motion thumbnail, wave indentation around the active line, yellow active-line highlight, scene-hover line highlight and single current-line display at ≤900px. The bracketed action-tag cursor shows VIEW over tiles, CLOSE over the focused tile and VIEW / CLICK / SAY HI! / control labels from `data-cursor` on links and buttons. Supports wheel, drag/swipe with fling, keyboard arrows/Home/End, 1.8s + 1.2s autoplay that keeps moving while hovered (pausing on drag/input/overlays), deep-link hash sync, internal-link speed-off outro, reduced motion, adaptive quality and lazy DOM poster fallback if WebGL2 or a texture fails.
- `styles.css` — one design system for the whole site: tokens, fonts, header and overlay menu, orbit stage and overlays, chapter sheet, subpage layouts, archive grid/list views, case note pages, legal pages, 404 and responsive rules.
- `logo.js` — the 3D glass SOSIMTECH header and footer logo. It renders the official pinwheel plus wordmark lockup with raw WebGL from an offline extruded mesh: two-pass back/front glass shading, fresnel rim, cobalt/cyan glass with warm dispersion, pointer tilt, a short intro spin, a pearl-white glass variant on the dark footer, reduced-motion static rendering, offscreen pausing and a flat SVG mask fallback when WebGL or the mesh is unavailable.
- `main.js` — shared behaviour: IST clock, full-screen modal menu (focus trap, inert background), word-by-word pull quote reveal, IntersectionObserver section reveals, capability row to contact form prefill (`?service=` highlight), inline contact form validation with confirmation state, archive filters and animated grid/list switch (URL state, filtered grid layouts), subpage entrance/exit transitions, instant header-safe hash landing, scroll-progress hairline, sticky archive bar, About hero pointer tilt, and the bracketed action-tag cursor on subpages.
- `about.html` — editorial studio page: statement, word reveal, eight capabilities, own products, selected builds and client strip, process, crew grid (team and advisors), contact form and CTA.
- `archive.html` — all nine chapters with category filters, grid/list view switch, live count and chapter posters.
- `products/pixola.html`, `products/pdfchai.html` — rewritten case notes in the same design system: facts, posters, look strip / invoice mock, features, steps, FAQs and next chapter. JSON-LD includes SoftwareApplication, BreadcrumbList and FAQPage.
- `privacy.html`, `terms.html` — plain-language legal pages linked from every footer.
- `404.html` — branded "lost in orbit" page (GitHub Pages serves it automatically), noindex.
- `assets/orbit/` — 1920×1080 and 960w WebP chapter posters (`slide-02-pixola` to `slide-09-contact`), the standalone pinwheel mask (`pin.svg`) and partner icons.
- `tools/posters/poster.html` — the source poster lab used to render the nine chapter posters. Serve the repo root with a static server and open `/tools/posters/poster.html?id=0` to `8` to preview each at 1920×1080.

## Pages

| Path | Purpose |
|---|---|
| `/` | Featured orbit of nine chapters |
| `/about.html` | Studio, capabilities, products, builds, process, crew, contact |
| `/archive.html` | Filterable chapter archive, grid and list views |
| `/products/pixola.html` | Pixola case notes |
| `/products/pdfchai.html` | PDFchai case notes |
| `/privacy.html` | Privacy policy |
| `/terms.html` | Terms of use |
| `/404.html` | Not found |

## Local preview

```sh
python3 -m http.server 8791
# open http://localhost:8791
```

No build step, no package manager. Edit the files and push.

## Behaviour notes

- **Home is fixed viewport.** The WebGL2 orbit renders the full nine-poster ribbon on desktop and at ≤900px (tablets and phones). On mobile a tile is ~68% of the viewport width (~76% on tall phones) between the header and feature panel, and the same interactions work. Only when WebGL2/loading fails (or with `body.use-fallback` / `<noscript>`) do the chapters switch to the DOM poster carousel with the same index, controls, sheet and deep links.
- **Navigation.** Hover grows a tile 20% with a signed spring while neighbours part (leaving briefly undershoots smoothly); the poster cover-fits its widened tile (uniform scale with a vertical crop — no hover zoom, pan or stretch), the light cross-fades the hovered tile up while the others step back, and hover/click hit tests use curved-edge polygons (sampled top/bottom edges with the vertical lens flare) built from the same frame's draw, so moving between neighbours and clicking the right tile stay accurate. The native pointer stays visible with a small bracketed action tag beside it: VIEW over tiles and view/navigation links, CLOSE over the focused tile and close controls, CLICK on OPEN CHAPTER actions, SAY HI! on the contact/email links, and PREV / NEXT / PAUSE or PLAY / VIEW on the orbit controls and chapter list; the tag letters type in one by one. Scroll/trackpad travels continuously then snaps with a directional commit (a nudge past 20% advances), and interrupting a tween keeps the in-flight position instead of jumping; drag or swipe (horizontal, or vertical on touch) rotates with velocity decay, fling and settle; left/right arrows step and Home/End jump; tapping the side margins steps; OPEN CHAPTER or the active feature button opens the chapter sheet dialog. On first load a launch preloader types the SOSIMTECH name behind the spinning 3D glass logo, flies the logo to the header while the page fades in, and streams the ribbon around a full turn to brace on the opening chapter; reduced motion skips the launch animation after loading. Internal link clicks play a short speed-off outro before navigating. Deep links (`#pixola` etc.) and hash sync are kept.
- **Chapter list.** The bottom-left list behaves as a looping vertical strip of two copies: it drifts slowly around the active line, opens a thumbnail-sized indent wave beside it, highlights the active line in signal yellow with its thumbnail sliding alongside, and highlights the line of the tile hovered on the stage. Each visible line is a button that jumps to its chapter. At ≤900px only the current chapter line shows at the bottom-left, and the list is hidden in short landscape viewports.
- **Focus mode.** Clicking/tapping a tile flies it 1:1 (16:9) to the centre while other tiles dim and spread apart, the lens pass mutes, the header dims and the bottom bar shows the chapter name, OPEN CHAPTER and CLOSE. Clicking the stage or pressing Esc closes it; Tab cycles between OPEN CHAPTER and CLOSE, and OPEN CHAPTER opens the chapter sheet dialog.
- **Autoplay & motion.** Autoplay moves 1.8s ease-in-out then holds 1.2s and keeps running while tiles or the UI are hovered; it pauses only while dragging (a press counts after a 50 ms hold or 6 px movement, so a quick click never drops hover or pauses it), on wheel/arrow input, while the chapter sheet, menu or focus mode is open, or during the launch/intro. After input settles it resumes 0.4s later (1.2s after one of its own moves); the controls toggle pauses/resumes it. `prefers-reduced-motion` turns autoplay off, removes roll/drift/lean, intro/outro and fling, snaps hover/focus and the action tag instantly (the tag stays as an action hint), aborts a running launch, and stops redrawing the WebGL stage while the static frame is unchanged.
- **Subpages & navigation.** Internal pages share the bracketed action-tag cursor (VIEW / CLICK / OPEN / SAY HI! / VISIT / MENU / CLOSE), a subtle top scroll-progress hairline, a header that tightens with a shadow on scroll, staggered hero entrance motion, and a short fade/slide exit before navigating; the next page rises in (all disabled under reduced motion). Returning to the orbit from a chapter page skips the launch and lands straight on the linked chapter (product Back to orbit carries its hash), while a fresh visit still gets the full launch. Hash links land instantly below the fixed header; `?service=` prefills and highlights the enquiry service; a sent enquiry returns to an inline thank-you state. Archive filter/view choices live in the URL, filtered results fill the grid cleanly (single feature card or equal pair), card changes animate with a short stagger, the filter bar sticks on desktop, and a hidden hash target resets the filter to show itself. Case notes put the story before the aside on narrower screens, animate the PDFchai invoice and PAID stamp in, smooth FAQ opens, use responsive poster/look-strip srcsets and link Next chapter with a poster thumb.
- **Accessibility.** Skip link, real buttons and links, focus rings, `aria-current` on the active chapter, polite live announcement for user-driven chapter changes, focus mode with Esc close and a Tab trap across OPEN CHAPTER / CLOSE, native `<dialog>` with Escape and backdrop close, native `<details>` FAQs, reduced-motion handling.
- **No-JS fallback.** A `<noscript>` style block hides the loader and shows the first poster and chapter copy.

## SEO, GEO & performance

- Unique titles and descriptions, canonical URLs, Open Graph and Twitter cards, one H1 per page, descriptive alt text, semantic landmarks.
- Structured data: Organization, WebSite, WebPage, CollectionPage, AboutPage, SoftwareApplication, BreadcrumbList, FAQPage.
- `robots.txt` welcomes search and AI crawlers; `sitemap.xml`, `llms.txt` and `llms-full.txt` summarise every page for answer engines.
- Posters are WebP (full 1920×1080 for WebGL, 960w for cards, UI and fallbacks); the orbit downsamples them into mipmapped 16:9 textures (1600×900 desktop, 1024×576 at ≤900px) with anisotropic filtering where supported. Fonts are self-hosted and preloaded.
- The WebGL2 orbit is dependency-free: caps device pixel ratio at 1.5 desktop / 1.6 mobile within pixel budgets (3.0 MP desktop, 1.7 MP mobile), lowers pixel ratio in 0.2 steps (1 → 0.8 → 0.6 → 0.55) then disables the lens pass on sustained slow frames; the full-screen lens pass renders through a mipmapped FBO re-mipmapped each frame only while its weight is above zero, and in focus mode or with the lens disabled tiles draw straight to the canvas (no FBO copy, mipmap or lens pass); per-frame draw/sort/list state is pooled to avoid GC hitching, reduced-motion frames skip redundant redraws, and drawing pauses when the tab is hidden. No build tools ship to the browser.
- Google Analytics tag `G-QG52611V5R` is kept on all pages for continuity with the previous site; privacy.html discloses it.

## Credits

- Poster imagery uses existing SoSimTech product looks and team photography.
- Team portraits and client logos remain the property of their respective owners.
