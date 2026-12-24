#!/usr/bin/env python3
"""Put the page together: copy site/ to dist/ and write the address of the page into the link preview.

dist/ holds only what the page loads, about 1 MB. A file that is no longer in site/ leaves dist/ too.
Pictures in site/quicksight/ go along only when quicksight/shots.json lists them.

    python pipeline/build_site.py            # dist/
    python pipeline/build_site.py --serve    # and show it on http://127.0.0.1:8791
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
SITE, DIST = ROOT / "site", ROOT / "dist"


def site_url() -> str:
    """Where the page lives. On GitHub: the Pages address of this repository."""
    if os.environ.get("SITE_URL"):
        return os.environ["SITE_URL"].rstrip("/") + "/"
    repo = os.environ.get("GITHUB_REPOSITORY")
    if repo:
        owner, name = repo.split("/", 1)
        return f"https://{owner.lower()}.github.io/{name}/"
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


def build() -> int:
    if not (SITE / "data.json").exists():
        sys.exit("site/data.json is missing. Run python pipeline/run.py first.")
    want = files()
    for rel in want:
        (DIST / rel).parent.mkdir(parents=True, exist_ok=True)
        if rel == Path("index.html"):
            (DIST / rel).write_text((SITE / rel).read_text().replace("{{site_url}}", site_url()))
        else:
            shutil.copyfile(SITE / rel, DIST / rel)
    keep = set(want)
    for old in sorted(DIST.rglob("*"), reverse=True):        # written over what is there, so a preview that is open keeps working
        if old.is_file() and old.relative_to(DIST) not in keep:
            old.unlink()
        elif old.is_dir() and not any(old.iterdir()):
            old.rmdir()
    return sum((DIST / rel).stat().st_size for rel in want)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--serve", action="store_true")
    ap.add_argument("--port", type=int, default=8791)
    args = ap.parse_args()
    size = build()
    print(f"dist/ written: {len(files())} files, {size / 1048576:.2f} MB")
    if args.serve:
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST))
        print(f"http://127.0.0.1:{args.port}/  (Ctrl+C to stop)")
        http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler).serve_forever()


if __name__ == "__main__":
    main()
