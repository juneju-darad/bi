#!/usr/bin/env python3
"""A short PDF of the page, for forms that want a file: local/MJ_Darad_portfolio.pdf.

Six pages, one picture per page, each a screen of the real page as a browser shows it with motion switched off:
the diagram, the four companies, the dashboard with what stands behind it, the platform at FundedNext,
the dashboards in Amazon QuickSight, AI and contact.
Every link in a picture works. A click anywhere else on a picture opens that part of the live page.

    python pipeline/run.py           # first: the page in dist/
    python pipeline/make_pdf.py      # then: local/MJ_Darad_portfolio.pdf

It stops while the timeline still shows placeholders instead of dates. --draft makes the file anyway, to look at.
Needs: pip install -r requirements-dev.txt && playwright install chromium
"""
from __future__ import annotations

import argparse
import base64
import functools
import html
import http.server
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_site import DIST, ROOT  # noqa: E402

LIVE = "https://juneju-darad.github.io/bi/"
OUT = ROOT / "local" / "MJ_Darad_portfolio.pdf"
W, H = 1440, 900
BAR = 56          # the height of the bar on top of the page
SHARP = 1.5       # picture dots per dot of the page: sharp when zoomed in, and the file stays under 2 MB
LINKS = """(clip) => [...document.querySelectorAll('a[href]')].map((a) => { const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), full: a.href, x: r.left - clip.x, y: r.top - clip.y, w: r.width, h: r.height }; })
  .filter((l) => l.w > 0 && l.h > 0 && l.x >= 0 && l.y >= 0 && l.x + l.w <= clip.width && l.y + l.h <= clip.height)"""


def serve() -> str:
    http.server.SimpleHTTPRequestHandler.log_message = lambda *a, **k: None
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_address[1]}/"


def part(pg, door: str, top: float = 0, bottom: float | None = None) -> dict:
    """One picture of what the window shows between two heights, and where its links are."""
    size = pg.viewport_size
    clip = {"x": 0, "y": round(top), "width": size["width"], "height": round((bottom if bottom is not None else size["height"]) - top)}
    links = [{**l, "href": LIVE + l["href"] if l["href"].startswith("#") else l["full"]} for l in pg.evaluate(LINKS, clip)]
    return {"png": pg.screenshot(clip=clip), "h": clip["height"], "links": links, "door": LIVE + door}


def pictures(address: str) -> list[list[dict]]:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        pg = browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=SHARP, reduced_motion="reduce").new_page()
        pg.goto(address, wait_until="load")
        pg.evaluate("document.fonts.ready")
        pg.add_style_tag(content="#hop{visibility:hidden!important}")       # the button for the next step has nothing to do on paper
        wait = lambda ms=900: pg.wait_for_timeout(ms)
        to = lambda id: (pg.click(f'.bar nav a[href="#{id}"]'), wait())
        layer = lambda k: (pg.evaluate(f"document.querySelectorAll('#build-steps button')[{k}].click()"), wait(1400))
        bottom_of = lambda sel: pg.evaluate(f"document.querySelector('{sel}').getBoundingClientRect().bottom")
        top_of = lambda sel: pg.evaluate(f"document.querySelector('{sel}').getBoundingClientRect().top")
        wait(1500)
        pages = [[part(pg, "")]]
        to("work")
        pages.append([part(pg, "#work")])
        layer(0)
        front = part(pg, "#build")
        layer(1)
        pg.evaluate("[...document.querySelectorAll('.b-steps button')].at(-1).click()")     # the last step of the way: the report, with the lines that make the numbers
        wait(1200)
        pages.append([front, part(pg, "#build", top_of("#build-steps") - 6, min(H, bottom_of("#build-note") + 24))])
        layer(2)
        pages.append([part(pg, "#build")])
        pg.evaluate(f"scrollTo(0, scrollY + document.getElementById('quicksight').getBoundingClientRect().top - {BAR})")
        wait()
        pages.append([part(pg, "#quicksight")])
        to("ai")
        wait(2600)                                                           # the small chat writes its answers
        ai = part(pg, "#ai")
        pg.set_viewport_size({"width": W, "height": 600})                    # in a low window the last part stands close together
        wait()
        pg.evaluate("scrollTo(0, document.documentElement.scrollHeight)")
        wait()
        pages.append([ai, part(pg, "#contact", BAR)])
        waiting = bool(re.search(r"\b20[X]{2}\b", pg.inner_text("body")))          # a year that nobody has typed yet
        browser.close()
    return pages, waiting


def document(pages: list[list[dict]]) -> str:
    out = ['<!doctype html><html lang="en"><meta charset="utf-8"><title>M J Darad, Senior AI &amp; Data Engineer</title><style>',
           "html,body{margin:0}section{position:relative;width:%dpx;overflow:hidden;break-after:page}section:last-child{break-after:auto}" % W,
           ".part{position:relative;width:%dpx}.part img{display:block;width:%dpx}.part a{position:absolute;display:block}.part a.door{inset:0}" % (W, W)]
    for n, parts in enumerate(pages):
        out.append("@page p%d{size:%dpx %dpx;margin:0}section.p%d{page:p%d;height:%dpx}" % (n, W, sum(p["h"] for p in parts), n, n, sum(p["h"] for p in parts)))
    out.append("</style>")
    for n, parts in enumerate(pages):
        out.append(f'<section class="p{n}">')
        for p in parts:
            out.append(f'<div class="part" style="height:{p["h"]}px"><img src="data:image/png;base64,{base64.b64encode(p["png"]).decode()}" style="height:{p["h"]}px" alt="">')
            out.append(f'<a class="door" href="{html.escape(p["door"])}"></a>')
            out += [f'<a href="{html.escape(l["href"])}" style="left:{l["x"]:.1f}px;top:{l["y"]:.1f}px;width:{l["w"]:.1f}px;height:{l["h"]:.1f}px"></a>' for l in p["links"]]
            out.append("</div>")
        out.append("</section>")
    return "".join(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--draft", action="store_true", help="make the file although the timeline still shows placeholders")
    ap.add_argument("--out", default=str(OUT))
    args = ap.parse_args()
    if not (DIST / "index.html").exists():
        sys.exit("dist/ is missing. Run python pipeline/run.py first.")
    pages, waiting = pictures(serve())
    if waiting and not args.draft:
        sys.exit("The timeline still shows placeholders instead of dates. Type the dates into site/js/dates.js, or use --draft to look at the file.")
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        pg = browser.new_page()
        pg.set_content(document(pages), wait_until="load")
        pg.pdf(path=str(out), prefer_css_page_size=True, print_background=True)
        browser.close()
    raw = out.read_bytes()
    count, links = len(re.findall(rb"/Type\s*/Page\b", raw)), len(re.findall(rb"/URI\s*\(", raw))
    print(f"{out.name}: {count} pages, {links} links, {len(raw) / 1048576:.1f} MB" + (", DRAFT: the dates are still placeholders" if waiting else ""))
    if count > 6 or not links:
        sys.exit("The PDF is not as it should be: at most 6 pages, and links that work.")


if __name__ == "__main__":
    main()
