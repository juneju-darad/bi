#!/usr/bin/env python3
"""The picture a link to the page shows in mail, WhatsApp and LinkedIn: site/preview.png, 1200 x 630.

It is the first screen of the page, taken in a browser. The file is kept in the repository.
Make it again when the first screen has changed.

    python pipeline/run.py             # first: the page in dist/
    python pipeline/make_preview.py    # then: site/preview.png

Needs: pip install -r requirements-dev.txt && playwright install chromium
"""
from __future__ import annotations

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_site import SITE  # noqa: E402
from make_pdf import serve  # noqa: E402

# The whole first screen fits a window of 1600 x 840. Drawn at three quarters it is the size link previews ask for.
WINDOW, SCALE = {"width": 1600, "height": 840}, 0.75


def main():
    out = SITE / "preview.png"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        pg = browser.new_context(viewport=WINDOW, device_scale_factor=SCALE, reduced_motion="reduce").new_page()
        pg.goto(serve(), wait_until="load")
        pg.evaluate("document.fonts.ready")
        pg.add_style_tag(content="#hop{visibility:hidden!important}")       # the button for the next step lies over the diagram
        pg.wait_for_timeout(1500)
        pg.screenshot(path=str(out))
        browser.close()
    print(f"{out.name}: {out.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
