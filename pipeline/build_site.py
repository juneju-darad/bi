#!/usr/bin/env python3
"""Put the page together: copy site/ to dist/ and write the address of the page into the link preview.

dist/ holds only what the page loads, about 1 MB. A file that is no longer in site/ leaves dist/ too.
Pictures in site/quicksight/ go along only when quicksight/shots.json lists them.

The page lives at two addresses, built from the same files:
  - in a repository of its own (https://<name>.github.io/<repository>/), hidden from search engines
  - as the main site (https://<name>.github.io/), open to search engines. There the files of main_site/ go along:
    the CV the page links to and the privacy page, which stand only at that address.
On GitHub the name of the repository says which one it is. Here: --main.

    python pipeline/build_site.py            # dist/
    python pipeline/build_site.py --serve    # and show it on http://127.0.0.1:8791
    python pipeline/build_site.py --main     # as the main site
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE, DIST, MAIN = ROOT / "site", ROOT / "dist", ROOT / "main_site"
HIDDEN = '<meta name="robots" content="noindex">'


def main_repository() -> bool:
    """A repository called <owner>.github.io is served at the root of that address."""
    owner, _, name = os.environ.get("GITHUB_REPOSITORY", "").partition("/")
    return bool(owner) and name.lower() == f"{owner.lower()}.github.io"


def site_url() -> str:
    """Where the page lives. On GitHub: the Pages address of this repository."""
    if os.environ.get("SITE_URL"):
        return os.environ["SITE_URL"].rstrip("/") + "/"
    repo = os.environ.get("GITHUB_REPOSITORY")
    if repo:
        owner, name = repo.split("/", 1)
        return f"https://{name.lower()}/" if main_repository() else f"https://{owner.lower()}.github.io/{name}/"
    return "http://127.0.0.1:8791/"


def files() -> list[Path]:
    """Every file of the page, as a path inside site/."""
    shots = json.loads((SITE / "quicksight" / "shots.json").read_text())
    listed = {Path("quicksight") / s["file"] for s in shots} | {Path("quicksight") / "shots.json"}
    out = []
    for f in sorted(SITE.rglob("*")):
        rel = f.relative_to(SITE)
        if f.is_dir() or f.name.startswith(".") or (rel.parts[0] == "quicksight" and rel not in listed):
            continue
        out.append(rel)
    missing = sorted(str(p) for p in listed if not (SITE / p).is_file())
    if missing:
        sys.exit("quicksight/shots.json lists a file that is not there: " + ", ".join(missing))
    return out


def build(dist: Path = DIST, main: bool = False) -> tuple[int, int]:
    if not (SITE / "data.json").exists():
        sys.exit("site/data.json is missing. Run python pipeline/run.py first.")
    url, want = site_url(), files()
    for rel in want:
        (dist / rel).parent.mkdir(parents=True, exist_ok=True)
        if rel == Path("index.html"):
            html = (SITE / rel).read_text().replace("{{site_url}}", url)
            if main:                                         # the main site may be found, and says which address is the real one
                if HIDDEN not in html:
                    sys.exit("site/index.html no longer holds the line that hides the page from search engines.")
                html = html.replace(HIDDEN, f'<link rel="canonical" href="{url}">')
            (dist / rel).write_text(html)
        else:
            shutil.copyfile(SITE / rel, dist / rel)
    keep = set(want)
    if main:
        for f in sorted(MAIN.rglob("*")):
            rel = f.relative_to(MAIN)
            if f.is_file() and not f.name.startswith("."):
                if rel in keep:
                    sys.exit(f"main_site/{rel} has the name of a file of the page.")
                (dist / rel).parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(f, dist / rel)
                keep.add(rel)
        (dist / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {url}sitemap.xml\n")
        (dist / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                          f"  <url><loc>{url}</loc></url>\n</urlset>\n")
        keep |= {Path("robots.txt"), Path("sitemap.xml")}
    for old in sorted(dist.rglob("*"), reverse=True):        # written over what is there, so a preview that is open keeps working
        if old.is_file() and old.relative_to(dist) not in keep:
            old.unlink()
        elif old.is_dir() and not any(old.iterdir()):
            old.rmdir()
    return len(keep), sum((dist / rel).stat().st_size for rel in keep)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--serve", action="store_true")
    ap.add_argument("--port", type=int, default=8791)
    ap.add_argument("--main", action="store_true", help="build it as the main site: open to search engines, with the files of main_site/")
    ap.add_argument("--out", default=str(DIST), help="the folder to write, dist/ if not given")
    args = ap.parse_args()
    as_main = args.main or main_repository()
    count, size = build(Path(args.out), as_main)
    print(f"{Path(args.out).name}/ written: {count} files, {size / 1048576:.2f} MB" + (", as the main site" if as_main else ""))
    if args.serve:
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(args.out))
        print(f"http://127.0.0.1:{args.port}/  (Ctrl+C to stop)")
        http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler).serve_forever()


if __name__ == "__main__":
    main()
