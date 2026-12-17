#!/usr/bin/env python3
"""Small, dependency-free link/asset/metadata checker for the static site."""
from __future__ import annotations

import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://www.sosimtech.com"
DYNAMIC_ANCHORS = {
    "index.html": {
        "sosimtech", "pixola", "pdfchai", "ecomsuite", "willwize",
        "web", "mobile", "studio", "contact",
    }
}


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.refs = []          # (attr, value)
        self.meta = []
        self.scripts = []
        self.styles = []
        self.h1 = 0
        self.canonical = None
        self.robots = None
        self.title = ""
        self._in_title = False
        self.lang = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.lang = a.get("lang")
        if tag == "title":
            self._in_title = True
        if "id" in a:
            self.ids.append(a["id"])
        if tag == "h1":
            self.h1 += 1
        if tag == "meta":
            self.meta.append(a)
            if a.get("name") == "robots":
                self.robots = a.get("content", "")
        if tag == "link":
            if a.get("rel") == "canonical":
                self.canonical = a.get("href")
            if a.get("rel") == "stylesheet":
                self.styles.append(a.get("href", ""))
        if tag == "script":
            self.scripts.append(a)
        for attr in ("href", "src"):
            if attr in a and a[attr]:
                self.refs.append((attr, a[attr]))
        if "srcset" in a:
            for item in a["srcset"].split(","):
                bits = item.strip().split()
                if bits:
                    self.refs.append(("srcset", bits[0]))

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def parse_page(path: Path) -> PageParser:
    p = PageParser()
    p.feed(path.read_text(encoding="utf-8"))
    return p


def local_target(ref: str, page: Path):
    """Return (Path, fragment) for an internal reference, else None."""
    if not ref or ref.startswith(("mailto:", "tel:", "javascript:", "data:")):
        return None
    u = urlparse(ref)
    if u.scheme or u.netloc:
        return None
    raw_path = unquote(u.path)
    if not raw_path:
        target = page
    elif raw_path.startswith("/"):
        target = ROOT / raw_path.lstrip("/")
    else:
        target = (page.parent / raw_path)
    target = target.resolve()
    try:
        target.relative_to(ROOT.resolve())
    except ValueError:
        return None
    if target.is_dir() or raw_path.endswith("/"):
        target = target / "index.html"
    return target, unquote(u.fragment)


def main() -> int:
    errors = []
    warnings = []
    pages = sorted([p for p in ROOT.rglob("*.html") if ".git" not in p.parts])
    parsed = {}
    for page in pages:
        rel = page.relative_to(ROOT).as_posix()
        try:
            parsed[rel] = parse_page(page)
        except Exception as exc:  # pragma: no cover
            errors.append(f"{rel}: could not parse HTML ({exc})")

    for rel, p in parsed.items():
        page = ROOT / rel
        if not p.lang:
            errors.append(f"{rel}: missing <html lang>")
        if not p.title.strip():
            errors.append(f"{rel}: empty <title>")
        if len(p.ids) != len(set(p.ids)):
            dups = sorted({i for i in p.ids if p.ids.count(i) > 1})
            errors.append(f"{rel}: duplicate id(s): {', '.join(dups)}")
        is_tool = rel.startswith("tools/")
        is_404 = rel == "404.html"
        if not is_tool and p.h1 != 1:
            errors.append(f"{rel}: expected exactly one <h1>, found {p.h1}")
        if not is_tool and not is_404 and not p.canonical:
            errors.append(f"{rel}: missing canonical link")
        if p.canonical and not p.canonical.startswith(SITE):
            errors.append(f"{rel}: canonical is not on {SITE}: {p.canonical}")
        if not is_tool and not is_404:
            names = {m.get("name") for m in p.meta if m.get("name")}
            props = {m.get("property") for m in p.meta if m.get("property")}
            for need in ("description", "viewport"):
                if need not in names:
                    errors.append(f"{rel}: missing meta {need}")
            for need in ("og:title", "og:description", "og:image", "og:url",
                         "og:image:type", "og:image:width", "og:image:height"):
                if need not in props:
                    errors.append(f"{rel}: missing meta {need}")
            if "twitter:image:alt" not in names:
                errors.append(f"{rel}: missing twitter:image:alt")
            for m in p.meta:
                if m.get("property") == "og:image" or m.get("name") == "twitter:image":
                    url = m.get("content", "")
                    if url.startswith(SITE + "/"):
                        local = ROOT / url[len(SITE) + 1:]
                        if not local.exists():
                            errors.append(f"{rel}: social image not found: {url}")
                    else:
                        errors.append(f"{rel}: social image is not an absolute site URL: {url}")

        ids = set(p.ids)
        for attr, ref in p.refs:
            resolved = local_target(ref, page)
            if not resolved:
                continue
            target, frag = resolved
            if not target.exists():
                errors.append(f"{rel}: broken {attr} '{ref}'")
                continue
            if frag and target.suffix == ".html":
                trel = target.relative_to(ROOT).as_posix()
                tp = parsed.get(trel)
                if tp is not None:
                    allowed = DYNAMIC_ANCHORS.get(trel, set())
                    if frag not in set(tp.ids) | allowed:
                        errors.append(f"{rel}: missing anchor '{frag}' in {trel}")

        for css in p.styles:
            if css and not re.search(r"\?v=\d+$", css):
                errors.append(f"{rel}: stylesheet without ?v= cache-buster: {css}")
        for script in p.scripts:
            src = script.get("src", "")
            if src.startswith(("http://", "https://", "/")) or not src:
                continue
            if re.search(r"\.js$", src.split("?")[0]) and not re.search(r"\?v=\d+$", src):
                errors.append(f"{rel}: local script without ?v= cache-buster: {src}")

    # CSS url() references
    css_path = ROOT / "styles.css"
    if css_path.exists():
        css = css_path.read_text(encoding="utf-8")
        for url in re.findall(r"url\((['\"]?)([^)'\"]+)\1\)", css):
            ref = url[1].strip()
            if ref.startswith(("data:", "http://", "https://", "#", "%23")):
                continue
            if not (ROOT / ref.split("#")[0].split("?")[0]).exists():
                errors.append(f"styles.css: broken url({ref})")

    # Script syntax (optional if node is available)
    import shutil
    import subprocess
    node = shutil.which("node")
    if node:
        for js in sorted(ROOT.glob("*.js")):
            r = subprocess.run([node, "--check", str(js)], capture_output=True, text=True)
            if r.returncode != 0:
                errors.append(f"{js.name}: node --check failed: {r.stderr.strip()}")

    # Core SEO/deployment files
    for required in ("CNAME", "robots.txt", "sitemap.xml", "llms.txt", "llms-full.txt", ".nojekyll"):
        if not (ROOT / required).exists():
            errors.append(f"missing {required}")
    sm = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    for loc in re.findall(r"<loc>(.*?)</loc>", sm):
        if not loc.startswith(SITE):
            errors.append(f"sitemap.xml: unexpected loc {loc}")
            continue
        path = loc[len(SITE):].lstrip("/")
        target = ROOT / (path or "index.html")
        if not target.exists():
            errors.append(f"sitemap.xml: missing page {loc}")

    for w in warnings:
        print("WARN:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"checked {len(pages)} HTML pages; {len(errors)} error(s), {len(warnings)} warning(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
