#!/usr/bin/env python3
"""Try the whole page in a browser, at desktop and phone size. It ends with an error when something is wrong.

    python pipeline/run.py                        # first: the page in dist/
    python tests/check_page.py                    # every check, about 7 minutes
    python tests/check_page.py --only sizes,tour  # some of them
    python tests/check_page.py --public           # before the page goes online: also fails while the timeline shows placeholders

What it tries:
    sizes     every screen size: the four companies in order, the three layers, the six steps behind the dashboard, the six thinking steps, the button for the next
              step through the whole page, nothing wider than the screen, no two labels of the first diagram on each other
    diagram   the first diagram and the AI columns: no line through a logo or a name, nothing leaves its bar
    behind    the page behind the dashboard: all six steps of all three dashboards at every size, also after the window changed its size
    back      the page behind the dashboard: the scroll walks its six steps, filter, a click on a line or a step, pointing,
              "Built from", keyboard, pause, the divider
    controls  every other control: diagram, logo row, companies, dashboards with filters, the divider, the row of dashboards,
              thinking steps, AI columns, chat, mail, all links
    calm      the page with reduced motion
    tour      the one-minute tour: order, time, stop button
    shots     the row of dashboards with and without pictures from real Amazon QuickSight
    files     dist/ holds only what the page loads, the numbers in the text are the ones of the data, the link preview is complete,
              and the same page builds as the main site with the CV and the privacy page

PAGE = address of a page that already runs (else dist/ is served from here), CHROME = path of a browser when Playwright has none of its own.
Needs: pip install -r requirements-dev.txt && playwright install chromium
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import re
import struct
import subprocess
import sys
import tempfile
import threading
import time
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
CHROME = {"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}
PHONE, DESK = (390, 844), (1200, 950)
SIZES = [PHONE, (1097, 900), (1440, 900)]
COMPANIES = ["ArqentisTech", "FundedNext", "Robi Axiata Limited", "Markopolo.ai"]
LAYERS = ["The dashboard", "The SQL and tests behind it", "The platform I built at FundedNext"]
THINKING = ["Someone asks.", "We agree on one rule.", "I look for what would break it.", "Then the number holds.", "I show where it hurts.", "And what to do about it."]
PAGE = ""            # set in main()


class Check:
    """One part of the test: it collects what is wrong and writes one line per thing it tried."""

    def __init__(self, name: str):
        self.name, self.bad = name, []

    def ok(self, what: str, good=True):
        print(("  ok    " if good else "  FAIL  ") + what, flush=True)
        if not good:
            self.bad.append(what)

    def page(self, browser, size, **more):
        """A fresh window. Errors of the page and files it does not get count as wrong."""
        w, h = size
        context = browser.new_context(viewport={"width": w, "height": h}, is_mobile=w < 500, has_touch=w < 500, **more)
        pg = context.new_page()
        log = []
        pg.on("console", lambda m: log.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: log.append("page error: " + str(e)[:300]))
        pg.on("response", lambda r: log.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        pg.goto(PAGE, wait_until="load")
        return pg, log

    def quiet(self, log, where: str):
        self.ok(f"{where}: no error on the page" + ("" if not log else ": " + " | ".join(dict.fromkeys(log))), not log)


def rest(pg) -> int:
    """Wait until the page no longer scrolls."""
    last, still = -1, 0
    for _ in range(120):
        pg.wait_for_timeout(100)
        y = pg.evaluate("scrollY")
        still = still + 1 if abs(y - last) < 1 else 0      # one slow moment of a busy computer is no standstill
        if still >= 3:
            break
        last = y
    return round(y)


# ---------------------------------------------------------------------------------------------------------------- sizes
MAP_BUMPS = """()=>{const R=(e)=>{const r=e.getBoundingClientRect();return r};const L=[...document.querySelectorAll('#map .part b,#map .part .ic,#map .extra span,#map .extra img,#map .head,#map .ai-box b')].filter(e=>R(e).width&&getComputedStyle(e).display!=='none');const o=[];for(let i=0;i<L.length;i++){const a=R(L[i]);if(a.left<0||a.right>innerWidth)o.push((L[i].textContent||L[i].dataset.f||'logos')+' outside');for(let j=i+1;j<L.length;j++){if(L[i].parentElement===L[j].parentElement)continue;const b=R(L[j]);if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1.5&&b.top<a.bottom-1.5)o.push((L[i].textContent||L[i].dataset.f||L[i].parentElement.textContent)+' x '+(L[j].textContent||L[j].dataset.f||L[j].parentElement.textContent))}}const n=document.getElementById('map-note').getBoundingClientRect();for(const e of L)if(R(e).bottom>n.top+2)o.push((e.textContent||'logo')+' over the note '+Math.round(R(e).bottom-n.top));return [...new Set(o)]}"""
PANEL_FIT = """()=>{const o=[];const vis=(e)=>{const r=e.getBoundingClientRect();return r.width&&r.height};
 document.querySelectorAll('.panel[aria-expanded=true]').forEach(p=>{const op=p.querySelector('.open'),pr=p.getBoundingClientRect();for(const e of op.children){const r=e.getBoundingClientRect();if(vis(e)&&(r.bottom>pr.bottom+1||r.right>pr.right+1))o.push(p.querySelector('h3').textContent+': '+(e.className||e.tagName)+' out by '+Math.round(Math.max(r.bottom-pr.bottom,r.right-pr.right)))}
  const c=op.querySelector('canvas').getBoundingClientRect();if(c.height<60)o.push(p.querySelector('h3').textContent+' canvas only '+Math.round(c.height));
  const w=[...p.querySelectorAll('.who h3,.who .role,.who .span,.top .place,.top .brand img')].filter(e=>vis(e)&&getComputedStyle(e).display!=='none'&&+getComputedStyle(e).opacity>0);for(let i=0;i<w.length;i++)for(let j=i+1;j<w.length;j++){const a=w[i].getBoundingClientRect(),b=w[j].getBoundingClientRect();if(a.left<b.right-2&&b.left<a.right-2&&a.top<b.bottom-4&&b.top<a.bottom-4)o.push(p.querySelector('h3').textContent+': '+(w[i].className||w[i].tagName)+' over '+(w[j].className||w[j].tagName))}
  for(const e of w){const r=e.getBoundingClientRect();if(r.right>pr.right-4)o.push(p.querySelector('h3').textContent+': '+(e.className||e.tagName)+' too wide')}
 });
 document.querySelectorAll('.panel[aria-expanded=false]').forEach(p=>{const pr=p.getBoundingClientRect();p.querySelectorAll('.who h3,.shut .big').forEach(e=>{const r=e.getBoundingClientRect();if(vis(e)&&r.right>pr.right-2)o.push('closed '+p.querySelector('h3').textContent+': '+(e.className||e.tagName)+' out by '+Math.round(r.right-pr.right))})});
 return o}"""
WHERE = """()=>({job:document.querySelector('.panel[aria-expanded=true] h3')?.textContent,step:[...document.querySelectorAll('#build-steps button')].findIndex(b=>b.getAttribute('aria-current')==='true'),th:[...document.querySelectorAll('#steps article')].findIndex(a=>a.classList.contains('on')),way:[...document.querySelectorAll('.b-steps button')].findIndex(b=>b.getAttribute('aria-pressed')==='true')})"""


def sizes(c: Check, browser):
    for w, h in SIZES:
        pg, log = c.page(browser, (w, h))
        at = f"{w} x {h}"
        pg.wait_for_timeout(1200)
        bumps = pg.evaluate(MAP_BUMPS)
        c.ok(f"{at}: no two labels of the first diagram on each other" + ("" if not bumps else ": " + " | ".join(bumps)), not bumps)
        wider = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        c.ok(f"{at}: nothing is wider than the screen" + ("" if wider <= 0 else f": {wider} px"), wider <= 0)
        seen, steps, think, way, bad = [], [], [], [], set()
        total, y = pg.evaluate("document.documentElement.scrollHeight"), 0
        while y < total - h:
            y += int(h * 0.16)
            pg.evaluate(f"scrollTo(0,{y})")
            pg.wait_for_timeout(45)
            s = pg.evaluate(WHERE)
            if not seen or seen[-1] != s["job"]:
                seen.append(s["job"])
                pg.wait_for_timeout(900)
                bad.update(pg.evaluate(PANEL_FIT))
            if not steps or steps[-1] != s["step"]:
                steps.append(s["step"])
            if not think or think[-1] != s["th"]:
                think.append(s["th"])
            if s["step"] == 1 and (not way or way[-1] != s["way"]):
                way.append(s["way"])
        c.ok(f"{at}: the scroll opens the companies in order: {seen}", seen == COMPANIES)
        c.ok(f"{at}: then the three layers: {steps}", steps == [0, 1, 2])
        c.ok(f"{at}: behind the dashboard it walks the six steps from the raw changes to the report: {way}", way == [0, 1, 2, 3, 4, 5])
        c.ok(f"{at}: then the six thinking steps: {think}", think == [0, 1, 2, 3, 4, 5])
        c.ok(f"{at}: everything fits into its company panel" + ("" if not bad else ": " + " | ".join(sorted(bad))), not bad)
        # the button for the next step, through the whole page
        pg.evaluate("scrollTo(0,0)")
        pg.wait_for_timeout(500)
        hops, stuck = [], False
        for _ in range(32):
            if not pg.locator("#hop").is_visible():
                break
            label, y0 = pg.inner_text("#hop"), pg.evaluate("scrollY")
            pg.evaluate("document.getElementById('hop').click()")
            for _ in range(15):                                   # a busy page may begin to scroll a moment after the click
                pg.wait_for_timeout(100)
                if abs(pg.evaluate("scrollY") - y0) > 2:
                    break
            y = rest(pg)
            hops.append(label)
            if abs(y - y0) < 3:
                stuck = True
                break
        want = ["Work", *["Next company"] * 3, "Build", "Next layer", *["Next step"] * 5, "Next layer", "More dashboards", "AI", "Thinking", *["Next step"] * 5, "Contact"]
        got = [x for x in hops if x != "AI for others"]            # on a narrow screen the two AI parts stand below each other
        c.ok(f"{at}: the button for the next step leads through the whole page in {len(hops)} steps" + ("" if got == want and not stuck else f": {hops}"), got == want and not stuck)
        c.ok(f"{at}: and leaves at the end", not pg.locator("#hop").is_visible())
        c.quiet(log, at)
        pg.context.close()


# -------------------------------------------------------------------------------------------------------------- diagram
MAP_LINES = """()=>{const m=document.getElementById('map'),R=(e)=>e.getBoundingClientRect(),o=new Set();
 const L=[...m.querySelectorAll('.part b,.part .ic,.extra span,.extra img,.head')].filter(e=>R(e).width&&getComputedStyle(e).display!=='none').map(e=>[(e.textContent||e.dataset.f||e.title||e.alt||e.parentElement.textContent||'logo').trim(),R(e)]);
 for(const p of m.querySelectorAll(':scope>svg path')){const n=p.getTotalLength?p.getTotalLength():0;if(!n)continue;const M=p.getScreenCTM();for(let d=0;d<=n;d+=3){const q=p.getPointAtLength(d).matrixTransform(M);for(const [t,r] of L)if(q.x>r.left+1&&q.x<r.right-1&&q.y>r.top+1&&q.y<r.bottom-1)o.add('line through '+t)}}
 for(let i=0;i<L.length;i++){const r=L[i][1];if(r.left<0||r.right>innerWidth)o.add(L[i][0]+' outside')}
 const hd=[...m.querySelectorAll('.head')].find(e=>e.textContent==='I model it'),ex=[...m.querySelectorAll('.extra')].map(R),qs=R([...m.querySelectorAll('.part')].find(e=>/QuickSight/.test(e.textContent)).querySelector('.ic'));if(hd&&R(hd).height){const g=ex[0].top-R(hd).bottom;if(g<10)o.add('Runs on only '+Math.round(g)+' px under the heading');if(ex[0].bottom>(qs.top+qs.bottom)/2)o.add('Runs on is not above the line');if(ex[1].top<(qs.top+qs.bottom)/2)o.add('Also used is not below the line')}for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i][1],b=L[j][1];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1.5&&b.top<a.bottom-1.5&&!L[i][0].includes(L[j][0])&&!L[j][0].includes(L[i][0]))o.add(L[i][0]+' touches '+L[j][0])}
 return [...o]}"""
AI_BARS = """()=>{const R=(e)=>e.getBoundingClientRect(),o=[];document.querySelectorAll('.stage').forEach((s,i)=>{for(const part of ['.its','.mine']){const box=s.querySelector(part),b=R(box);if(part==='.its'&&box.classList.contains('none'))continue;const kids=[...box.querySelectorAll(':scope>b,:scope>em,.crew img')].filter(e=>R(e).height&&getComputedStyle(e).display!=='none');for(const k of kids){const r=R(k);if(r.bottom>b.bottom+1||r.right>b.right+1||r.top<b.top-1)o.push(i+part+' '+(k.textContent||k.title)+' out '+Math.round(Math.max(r.bottom-b.bottom,r.right-b.right,b.top-r.top)))}
 for(let x=0;x<kids.length;x++)for(let y=x+1;y<kids.length;y++){const a=R(kids[x]),c=R(kids[y]);if(a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1.5&&c.top<a.bottom-1.5)o.push(i+part+' '+(kids[x].textContent||kids[x].title)+' x '+(kids[y].textContent||kids[y].title))}}
 const n=s.querySelector('.name'),nr=R(n);if(n.scrollWidth>n.clientWidth+1)o.push(i+' name too wide');if(nr.top<R(s.querySelector('.bars')).bottom)o.push(i+' name in the bar')});
 const c=R(document.querySelector('.shares')),t=R(document.querySelector('.says'));if(t.top<c.bottom-1)o.push('sentence over the chart '+Math.round(c.bottom-t.top));return o}"""


def diagram(c: Check, browser):
    for w, h in SIZES:
        pg, log = c.page(browser, (w, h))
        at = f"{w} x {h}"
        pg.wait_for_timeout(1000)
        wrong = pg.evaluate(MAP_LINES)
        c.ok(f"{at}: first diagram, no line through a logo or a name, the small rows at their place" + ("" if not wrong else ": " + " | ".join(wrong)), not wrong)
        pg.evaluate("document.querySelector('.shares').scrollIntoView({block:'center'})")
        pg.wait_for_timeout(2600)
        wrong = pg.evaluate(AI_BARS)
        c.ok(f"{at}: AI columns, nothing leaves its bar" + ("" if not wrong else ": " + " | ".join(wrong)), not wrong)
        c.quiet(log, at)
        pg.context.close()


# --------------------------------------------------------------------------------------------------------------- behind
BEHIND = """()=>{const o=[],R=e=>e.getBoundingClientRect(),q=(s)=>[...document.querySelectorAll(s)].filter(e=>R(e).height&&getComputedStyle(e).display!=='none');
 const F=R(document.querySelector('.face.back'));for(const s of['.b-code','.b-tests']){const e=document.querySelector(s);if(e.scrollHeight>e.clientHeight+2)o.push(s+' cut by '+(e.scrollHeight-e.clientHeight));if(e.scrollWidth>e.clientWidth+11)o.push(s+' too wide by '+(e.scrollWidth-e.clientWidth));if(e.clientHeight<30)o.push(s+' only '+e.clientHeight+' high')}
 const b=q('.b-steps b');for(let i=0;i<b.length-1;i++){const r=document.createRange();r.selectNodeContents(b[i]);if(r.getBoundingClientRect().right>R(b[i+1]).left-3)o.push('names touch: '+b[i].textContent+' '+b[i+1].textContent)}
 const g=R(document.querySelector('.goal')),h=R(document.querySelector('.b-head')),v=R(document.querySelector('.river'));if(g.right>F.right-6)o.push('number leaves the frame');if(h.bottom>v.top+1)o.push('head over the river');if(b.length){const r=document.createRange();r.selectNodeContents(b.at(-1));if(r.getBoundingClientRect().right>g.left-4)o.push('last name touches the number')}else{const n=R(document.querySelector('.b-now'));if(n.width&&n.left+document.querySelector('.b-now b').offsetWidth>g.left)o.push('name touches the number')}
 const c=document.querySelector('.river canvas');if(Math.abs(c.width/c.clientWidth-Math.min(devicePixelRatio,2))>.03)o.push('drawing has the wrong size '+c.width+' for '+c.clientWidth);
 const key=document.querySelectorAll('.ln.key'),shown=q('.ln.key');if(key.length&&!shown.length)o.push('no important line');if(!q('.ln,.lines td').length)o.push('no lines');if(!q('.b-tests li').length&&!document.querySelector('.b-tests .b-file').textContent.startsWith('No'))o.push('no test shown');
 const s=document.querySelector('.b-says');if(!s.hidden&&s.scrollHeight>s.clientHeight+3)o.push('sentence cut: '+s.textContent.slice(0,40));return o}"""


def behind(c: Check, browser):
    for w, h in [(360, 740), *SIZES]:
        pg, log = c.page(browser, (w, h))
        at = f"{w} x {h}"
        bad = {}
        pg.wait_for_timeout(700)
        pg.evaluate("document.querySelectorAll('#build-steps button')[1].click()")
        pg.wait_for_timeout(2300)
        for t in range(3):
            pg.evaluate(f"document.querySelectorAll('.tabs button')[{t}].click()")
            pg.wait_for_timeout(120)
            for k in range(6):
                pg.evaluate(f"document.querySelectorAll('.b-steps button')[{k}].click()")
                pg.wait_for_timeout(90)
                for x in pg.evaluate(BEHIND):
                    bad.setdefault(x, []).append(f"{t}/{k}")
        c.ok(f"{at}: all six steps of all three dashboards have room" + ("" if not bad else ": " + "; ".join(f"{k} [{','.join(v)}]" for k, v in bad.items())), not bad)
        # smaller while the third layer is on, then back
        pg.evaluate("document.querySelectorAll('#build-steps button')[2].click()")
        pg.wait_for_timeout(1700)
        pg.set_viewport_size({"width": w - 40, "height": h - 12})
        pg.wait_for_timeout(400)
        pg.evaluate("document.querySelectorAll('#build-steps button')[1].click()")
        pg.wait_for_timeout(2000)
        pg.evaluate("[...document.querySelectorAll('.b-steps button')].at(-1).click()")      # the report, the step with the most on it
        pg.wait_for_timeout(1300)
        after = pg.evaluate(BEHIND)
        c.ok(f"{at}: also after the window changed its size" + ("" if not after else ": " + " | ".join(after)), not after)
        c.quiet(log, at)
        pg.context.close()


# ----------------------------------------------------------------------------------------------------------------- back
def back(c: Check, browser):
    w, h = DESK
    pg, log = c.page(browser, DESK)
    T = lambda s: pg.inner_text(s).replace("\n", " | ")
    pg.wait_for_timeout(900)
    c.ok("the dashboard is live, its back is asleep", pg.evaluate("!document.querySelector('.front').inert&&document.querySelector('.back').inert"))
    pg.evaluate("document.querySelectorAll('#build-steps button')[0].click()")
    pg.wait_for_timeout(1500)
    pg.select_option("#f-r", "1")
    pg.wait_for_timeout(900)
    front = pg.locator(".kpi b").all_inner_texts()
    pg.evaluate("document.querySelectorAll('#build-steps button')[1].click()")
    pg.wait_for_timeout(2600)
    c.ok(f"a filter in front ({front}) changes the number behind: {T('.goal')}", pg.inner_text(".goal b") == front[0])
    c.ok("now the dashboard is asleep", pg.evaluate("document.querySelector('.front').inert&&!document.querySelector('.back').inert"))
    on = lambda: T(".b-steps button[aria-pressed=true]")
    c.ok("it starts with " + on(), "Raw changes" in on())
    walked = []
    for _ in range(5):                                                   # the button for the next step walks the way of the rows
        label = pg.inner_text("#hop")
        pg.evaluate("document.getElementById('hop').click()")
        rest(pg)
        pg.wait_for_timeout(250)
        walked.append((label, on().split(" | ")[0]))
    c.ok(f"the scroll walks the steps: {[x[1] for x in walked]}", walked == [("Next step", x) for x in ("Copies removed", "Status changes", "One row per job", "Counting rules", "Report")])
    c.ok("after the report the button leads to the next layer: " + pg.inner_text("#hop"), pg.inner_text("#hop") == "Next layer")
    pg.locator('.ln[data-n="1"]').click()
    pg.wait_for_timeout(700)
    c.ok("a click on the line of the median: " + T(".goal"), "Half covered" in T(".goal") and pg.inner_text(".goal b") == front[1])
    pg.locator(".b-steps button").nth(3).hover()
    pg.wait_for_timeout(700)
    c.ok("pointing at a step shows it: " + T(".b-code .b-file"), "milestones" in T(".b-code .b-file"))
    pg.mouse.move(w / 2, 40)
    pg.wait_for_timeout(500)
    c.ok("and the step of the scroll comes back when the mouse leaves: " + T(".b-code .b-file"), "rpt_marketplace_health" in T(".b-code .b-file"))
    y = pg.evaluate("scrollY")
    pg.locator(".b-steps button").nth(4).click()
    pg.wait_for_timeout(300)
    c.ok("a click on a step shows it at once: " + T(".b-code .b-file"), "fct_work_orders" in T(".b-code .b-file"))
    c.ok("and the page scrolls to its place", rest(pg) < y - 50 and "Counting rules" in on())
    pg.mouse.move(w / 2, 40)
    pg.wait_for_timeout(5700)
    c.ok("on the scroll the steps do not walk on by themselves: " + on(), "Counting rules" in on())
    pg.locator(".b-from button", has_text="dim_metros").click()
    pg.wait_for_timeout(600)
    c.ok('"Built from" opens ' + T(".b-code .b-file"), "dim_metros" in T(".b-code .b-file"))
    pg.locator(".b-from button", has_text="metros").first.click()
    pg.wait_for_timeout(500)
    c.ok("and its raw table " + T(".b-code .b-file"), "reference.metros" in T(".b-code .b-file"))
    pg.locator(".b-steps button").nth(2).focus()
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(500)
    c.ok("keyboard: " + T(".b-code .b-file"), "status_history" in T(".b-code .b-file"))
    pg.keyboard.press("Tab")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(400)
    c.ok("next with Tab: " + T(".b-code .b-file"), "milestones" in T(".b-code .b-file"))
    rest(pg)
    moves = "()=>new Promise(r=>{const c=document.querySelector('.river canvas'),a=c.toDataURL();setTimeout(()=>r(a!==c.toDataURL()),300)})"
    c.ok("the rows move", pg.evaluate(moves))
    pg.evaluate("document.querySelector('#pause').click()")
    pg.wait_for_timeout(300)
    c.ok("and stand still with the pause button", not pg.evaluate(moves))
    pg.evaluate("document.querySelector('#pause').click()")
    pg.evaluate("document.querySelectorAll('.tabs button')[2].click()")
    pg.wait_for_timeout(500)
    pg.locator(".b-steps button").nth(5).click()
    rest(pg)
    pg.locator('.ln[data-n="2"]').click()
    pg.wait_for_timeout(400)
    c.ok("funnel, third number: " + T(".goal"), "Assigned, then done" in T(".goal"))
    # opened with the divider in front of the dashboard, the steps take turns by themselves
    pg.evaluate("document.querySelectorAll('#build-steps button')[0].click()")
    rest(pg)
    pg.wait_for_timeout(900)
    grip = pg.locator(".handle").bounding_box()
    pg.mouse.move(grip["x"] + 22, grip["y"] + grip["height"] * 0.8)
    pg.mouse.down()
    pg.mouse.move(w * 0.5, grip["y"] + grip["height"] * 0.8, steps=8)
    pg.mouse.up()
    pg.mouse.move(w / 2, 40)
    pg.wait_for_timeout(400)
    before = on()
    pg.wait_for_timeout(5700)
    c.ok(f"behind the divider the steps take turns by themselves: {before.split(' | ')[0]} -> {on().split(' | ')[0]}", on() != before)
    c.quiet(log, "the page behind the dashboard")
    pg.context.close()


# ------------------------------------------------------------------------------------------------------------- controls
def controls(c: Check, browser):
    w, h = DESK
    pg, log = c.page(browser, DESK)
    pg.context.grant_permissions(["clipboard-read", "clipboard-write"])
    pg.wait_for_timeout(1200)
    # logo row and first diagram
    pg.evaluate("document.querySelectorAll('.tool')[3].dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}))")
    pg.wait_for_timeout(300)
    c.ok("a logo of the row says where: " + pg.inner_text("#tip"), len(pg.inner_text("#tip")) > 8)
    pg.evaluate("document.querySelector('.track').dispatchEvent(new PointerEvent('pointerleave'))")
    pg.mouse.move(w / 2, 200)
    for i, who in enumerate(["ArqentisTech", "FundedNext", "Robi", "Markopolo"], 1):
        pg.locator("#map-who button").nth(i).click()
        pg.wait_for_timeout(700)
        c.ok("first diagram, " + pg.inner_text("#map-note"), who in pg.inner_text("#map-note") and pg.locator("#map .part:not(.dim)").count() < 20)
    pg.locator("#map .part img[data-f=kafka]").hover()
    pg.wait_for_timeout(200)
    c.ok("a logo of the diagram says: " + pg.inner_text("#map-note"), "Kafka" in pg.inner_text("#map-note"))
    pg.mouse.move(w / 2, 100)
    pg.wait_for_timeout(200)
    c.ok("and back", "Markopolo" in pg.inner_text("#map-note"))
    pg.click("#pause")
    pg.wait_for_timeout(300)
    c.ok("pause: " + pg.get_attribute("#pause", "aria-label"), pg.evaluate("document.body.classList.contains('still')"))
    pg.click("#pause")
    # the companies
    pg.click('nav a[href="#work"]')
    rest(pg)
    pg.wait_for_timeout(600)
    pg.locator(".panel").nth(2).click()
    rest(pg)
    pg.wait_for_timeout(500)
    c.ok("a click opens " + pg.inner_text(".panel[aria-expanded=true] h3"), pg.inner_text(".panel[aria-expanded=true] h3").startswith("Robi"))
    pg.locator(".panel").nth(0).focus()
    pg.keyboard.press("Enter")
    rest(pg)
    pg.wait_for_timeout(400)
    c.ok("the keyboard opens " + pg.inner_text(".panel[aria-expanded=true] h3"), pg.inner_text(".panel[aria-expanded=true] h3") == "ArqentisTech")
    # the dashboards
    pg.click('nav a[href="#build"]')
    rest(pg)
    pg.wait_for_timeout(700)
    kpi = lambda: pg.locator(".face:not(.back) .kpi b").all_inner_texts()
    a = kpi()
    pg.locator(".face:not(.back) .ctl .seg button").nth(2).click()
    pg.wait_for_timeout(900)
    z = kpi()
    c.ok(f"90 days: {a} -> {z}", a != z)
    pg.locator(".face:not(.back) .ctl select").first.select_option(index=2)
    pg.wait_for_timeout(900)
    y = kpi()
    c.ok(f"a region: {y}", y != z)
    pg.locator(".heat button").nth(5).click()
    pg.wait_for_timeout(700)
    c.ok(f"a cell of the heat map: {kpi()}", kpi() != y)
    pg.locator(".face:not(.back) button.kpi").nth(1).click()
    pg.wait_for_timeout(700)
    c.ok("the second number is chosen", pg.locator(".face:not(.back) button.kpi").nth(1).get_attribute("aria-pressed") == "true")
    for i in (1, 2):
        pg.locator(".face:not(.back) .tabs button").nth(i).click()
        pg.wait_for_timeout(700)
        boxes = pg.locator(".face:not(.back) .box h3").all_inner_texts()
        c.ok(f"dashboard {i + 1}: {boxes}", len(boxes) >= 2)
    grip = pg.locator(".handle").bounding_box()
    pg.mouse.move(grip["x"] + 22, grip["y"] + grip["height"] * 0.8)
    pg.mouse.down()
    pg.mouse.move(w * 0.5, grip["y"] + grip["height"] * 0.8, steps=8)
    pg.mouse.up()
    pg.wait_for_timeout(300)
    x = pg.evaluate("getComputedStyle(document.getElementById('frame')).getPropertyValue('--x')")
    c.ok("the divider can be dragged: " + x, "100%" not in x)
    pg.locator("#build-steps button").nth(2).click()
    rest(pg)
    pg.wait_for_timeout(600)
    pg.hover(".node[data-k=pay]")
    pg.wait_for_timeout(500)
    c.ok("the platform says: " + pg.inner_text("#build-note"), "Payment" in pg.inner_text("#build-note"))
    # the row of dashboards
    pg.evaluate("scrollTo(0,scrollY+document.getElementById('quicksight').getBoundingClientRect().top-56)")
    pg.wait_for_timeout(500)
    left = pg.evaluate("rail.scrollLeft")
    pg.click("#next")
    pg.wait_for_timeout(1200)
    c.ok("the row of dashboards moves", pg.evaluate("rail.scrollLeft") > left + 50)
    pg.locator("#who button").nth(3).click()
    pg.wait_for_timeout(800)
    c.ok(f"one employer: {pg.locator('.mini:visible').count()} dashboards", pg.locator(".mini:visible").count() > 0)
    # thinking
    pg.click('nav a[href="#thinking"]')
    rest(pg)
    pg.wait_for_timeout(400)
    pg.locator("#ticks button").nth(4).click()
    rest(pg)
    pg.wait_for_timeout(900)
    c.ok("thinking step 5: " + pg.inner_text("#steps article.on h3"), "hurts" in pg.inner_text("#steps article.on h3"))
    # AI
    pg.click('nav a[href="#ai"]')
    rest(pg)
    pg.wait_for_timeout(2100)
    shares = [s.replace("\n", " ") for s in pg.locator(".stage").all_inner_texts()]
    c.ok("my share per stage: " + ", ".join(re.search(r"Me \d+%", s).group(0) for s in shares), all(re.search(r"Me \d+%", s) for s in shares))
    pg.locator(".stage").nth(2).hover()
    pg.wait_for_timeout(500)
    c.ok("stage 3: " + pg.inner_text(".says").replace("\n", " "), "steer" in pg.inner_text(".says"))
    pg.keyboard.press("Tab")
    pg.locator(".stage").nth(4).focus()
    pg.wait_for_timeout(400)
    c.ok("stage 5 by keyboard: " + pg.inner_text(".says").replace("\n", " "), "yes or no" in pg.inner_text(".says"))
    c.ok("every logo of the AI tools is drawn", pg.evaluate("[...document.querySelectorAll('.crew img')].every(i=>i.naturalWidth>0)"))
    pg.wait_for_timeout(9000)
    c.ok(f"the chat plays: {pg.locator('.flow > *').count()} parts", pg.locator(".flow > *").count() >= 1)
    # contact
    pg.click('nav a[href="#contact"]')
    rest(pg)
    pg.evaluate("document.getElementById('mail').addEventListener('click',e=>e.preventDefault())")
    pg.click("#mail")
    pg.wait_for_timeout(300)
    c.ok("mail: " + pg.inner_text("#mail"), pg.evaluate("navigator.clipboard.readText()") == "m.juneju.darad@gmail.com")
    links = set(pg.evaluate("[...document.querySelectorAll('a[href^=http],a[href^=mailto]')].map(a=>a.href)"))
    want = {"https://wa.me/8801833183647", "https://juneju-darad.github.io/MJ_Darad_CV.pdf", "mailto:m.juneju.darad@gmail.com",
            "https://www.linkedin.com/in/juneju-darad/", "https://x.com/JunejuDarad", "https://github.com/juneju-darad"}
    c.ok("the links are WhatsApp, CV, mail, LinkedIn, X and GitHub" + ("" if links == want else f": {sorted(links ^ want)}"), links == want)
    c.quiet(log, "all controls")
    pg.context.close()


# ----------------------------------------------------------------------------------------------------------------- calm
def calm(c: Check, browser):
    pg, log = c.page(browser, (1280, 800), reduced_motion="reduce")
    pg.wait_for_timeout(1200)
    for id, k in (("top", 0), ("work", .37), ("work", .9), ("build", .1), ("build", .5), ("build", .95), ("ai", 0), ("thinking", .42)):
        pg.evaluate("""([id,k])=>{const s=document.getElementById(id);scrollTo(0,scrollY+s.getBoundingClientRect().top-56+k*(s.offsetHeight-innerHeight+56))}""", [id, k])
        pg.wait_for_timeout(700)
    s = pg.evaluate(WHERE)
    c.ok("with reduced motion the page still follows the scroll", s["th"] >= 1 and s["step"] == 2)
    c.quiet(log, "reduced motion")
    pg.context.close()


# ----------------------------------------------------------------------------------------------------------------- tour
NOW = """()=>({s:[...document.querySelectorAll('nav a')].find(a=>a.hasAttribute('aria-current'))?.textContent||'top',j:document.querySelector('.panel[aria-expanded=true] h3').textContent,b:document.querySelector('#build-steps [aria-current=true]')?.textContent,t:document.querySelector('#steps .on h3').textContent,h:document.getElementById('hop').textContent,m:document.querySelector('#map-who [aria-pressed=true]').textContent,l:document.getElementById('tour').textContent})"""


def tour(c: Check, browser):
    pg, log = c.page(browser, DESK)
    pg.wait_for_timeout(1000)
    started = time.time()
    pg.click("#tour")
    trace, counts, i = [], False, 0
    while time.time() - started < 100:
        s = pg.evaluate(NOW)
        what = {"Work": s["j"], "Build": s["b"], "Thinking": s["t"], "top": s["m"]}.get(s["s"], "")
        if not trace or trace[-1] != (s["s"], what):
            trace.append((s["s"], what))
        counts = counts or bool(re.match(r"Stop, \d+ seconds left", s["h"]))
        if "Watch" in s["l"] and i > 5:
            break
        pg.wait_for_timeout(150)
        i += 1
    took = time.time() - started
    want = ([("top", m) for m in ("ArqentisTech", "FundedNext", "Robi", "Markopolo.ai")] + [("Work", j) for j in COMPANIES]
            + [("Build", b) for b in LAYERS] + [("AI", "")] + [("Thinking", t) for t in THINKING] + [("Contact", "")])
    got = [t for t in trace if t in want]
    c.ok(f"the tour shows every part in order, {len(got)} stops" + ("" if got == want else f": {trace}"), got == want)
    c.ok(f"it takes about one minute: {took:.0f} s", 52 <= took <= 72)
    c.ok("the button counts the seconds that are left", counts)
    c.ok("at the end the button offers the tour again", "Watch" in pg.inner_text("#tour"))
    pg.evaluate("scrollTo(0,0)")
    pg.wait_for_timeout(600)
    pg.click("#tour")
    pg.wait_for_timeout(2500)
    running = "Stop" in pg.inner_text("#tour")
    pg.mouse.move(DESK[0] / 2, DESK[1] / 2)
    pg.mouse.wheel(0, 40)
    pg.wait_for_timeout(1200)
    y = pg.evaluate("scrollY")
    pg.wait_for_timeout(1500)
    c.ok("a turn of the wheel stops it", running and "Watch" in pg.inner_text("#tour") and abs(pg.evaluate("scrollY") - y) < 2)
    c.quiet(log, "the tour")
    pg.context.close()


# ---------------------------------------------------------------------------------------------------------------- shots
def png(w: int, h: int) -> bytes:
    """A grey picture, small as a file, for the row of dashboards."""
    import zlib
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0)) + chunk(b"IDAT", zlib.compress((b"\x00" + b"\xd0" * w) * h)) + chunk(b"IEND", b"")


def shots(c: Check, browser):
    line = "Real Amazon QuickSight, sample data"
    count = lambda pg: pg.locator(".mini").count()
    pg, log = c.page(browser, DESK)
    pg.wait_for_timeout(900)
    drawn = count(pg)
    listed = json.loads(pg.evaluate("fetch('quicksight/shots.json').then(r=>r.text())"))
    c.ok(f"the list names {len(listed)} pictures, the row shows {drawn - len(listed)} redrawn dashboards", drawn - len(listed) == 13)
    if not listed:
        c.ok("without pictures nothing on the page hints at them", line not in pg.content() and "Real Amazon" not in pg.inner_text("body"))
    else:
        first = pg.locator(".mini").nth(0)
        c.ok("the pictures stand first: " + first.inner_text().replace("\n", " | "), line in first.inner_text() and pg.evaluate("document.querySelector('.mini img').naturalWidth") > 0)
    c.quiet(log, "the row of dashboards")
    pg.context.close()
    # the same page with a list of two pictures
    context = browser.new_context(viewport={"width": DESK[0], "height": DESK[1]})
    context.route("**/quicksight/shots.json", lambda r: r.fulfill(json=[{"file": "one.png", "title": "Marketplace health", "says": "Fill rate and time to assign."}, {"file": "two.png", "title": "Technician reliability"}]))
    context.route("**/quicksight/*.png", lambda r: r.fulfill(body=png(1600, 900), content_type="image/png"))
    pg = context.new_page()
    log = []
    pg.on("console", lambda m: log.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: log.append("page error: " + str(e)[:300]))
    pg.goto(PAGE, wait_until="load")
    pg.wait_for_timeout(900)
    tiles = pg.locator(".mini")
    c.ok(f"with two pictures in the list the row has {tiles.count()} tiles", tiles.count() == 15)
    for i, title in enumerate(["Marketplace health", "Technician reliability"]):
        text = tiles.nth(i).inner_text().replace("\n", " | ")
        c.ok(f"tile {i + 1}: {text}", title in text and line in text)
    c.ok("tile 3 is the first redrawn one: " + tiles.nth(2).locator("h3").inner_text(), line not in tiles.nth(2).inner_text())
    pg.evaluate("scrollTo(0,scrollY+document.getElementById('quicksight').getBoundingClientRect().top-56)")
    pg.wait_for_timeout(700)
    c.ok("the pictures are drawn", pg.evaluate("[...document.querySelectorAll('.mini img')].every(i=>i.naturalWidth>0)"))
    box, art = tiles.nth(0).bounding_box(), tiles.nth(2).bounding_box()
    c.ok("a picture tile is as wide as a redrawn one and starts at the same height", abs(box["width"] - art["width"]) < 1 and abs(box["y"] - art["y"]) < 1)
    pg.locator("#who button").nth(1).click()
    pg.wait_for_timeout(700)
    c.ok("with one employer chosen the pictures leave", not tiles.nth(0).is_visible() and pg.locator(".mini:visible").count() == 6)
    pg.locator("#who button").nth(0).click()
    pg.wait_for_timeout(700)
    c.ok("and come back with All", tiles.nth(0).is_visible() and pg.locator(".mini:visible").count() == 15)
    pg.click("#next")
    pg.wait_for_timeout(1200)
    c.ok("the row still moves", pg.evaluate("rail.scrollLeft") > 50)
    c.quiet(log, "the row with pictures")
    context.close()


# ---------------------------------------------------------------------------------------------------------------- files
def files(c: Check, browser, public: bool):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    pg, log, asked = context.new_page(), [], set()
    pg.on("request", lambda r: asked.add(r.url.split("?")[0]))
    pg.on("console", lambda m: log.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: log.append("page error: " + str(e)[:300]))
    pg.on("response", lambda r: log.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    pg.goto(PAGE, wait_until="load")
    pg.wait_for_timeout(1200)
    total, y = pg.evaluate("document.documentElement.scrollHeight"), 0
    while y < total:
        y += 300
        pg.evaluate(f"scrollTo(0,{y})")
        pg.wait_for_timeout(120)
    pg.wait_for_timeout(800)
    asked = {u[len(PAGE):] or "index.html" for u in asked if u.startswith(PAGE)}
    meta = lambda key: pg.evaluate(f"document.querySelector('meta[property=\"{key}\"],meta[name=\"{key}\"]')?.content")
    if DIST.exists() and not os.environ.get("PAGE"):
        have = {str(f.relative_to(DIST)) for f in DIST.rglob("*") if f.is_file()}
        named = {"preview.png", pg.evaluate("document.querySelector('link[rel=icon]').getAttribute('href')")}     # for link previews and the tab, a test browser asks for neither
        extra = sorted(have - asked - named)
        c.ok(f"dist/ holds {len(have)} files and the page loads every one" + ("" if not extra else ": never loaded: " + ", ".join(extra)), not extra)
        size = sum((DIST / f).stat().st_size for f in have)
        c.ok(f"the page is small: {size / 1048576:.2f} MB", size < 1.3 * 1048576)
        picture = (DIST / "preview.png").read_bytes()
        w, h = struct.unpack(">II", picture[16:24])
        c.ok(f"the picture of the link preview is {w} x {h}, {len(picture) / 1024:.0f} KB", (w, h) == (1200, 630) and len(picture) < 300 * 1024)
        data = json.loads((DIST / "data.json").read_text())
        s = data["story"]
        text = pg.evaluate("document.getElementById('steps').textContent")
        share = Decimal(s["rate"] * 100).quantize(Decimal("0.1"), ROUND_HALF_UP)        # rounded as the page rounds it
        with tempfile.TemporaryDirectory() as tmp:           # the same page, built as the main site
            made = subprocess.run([sys.executable, str(ROOT / "pipeline" / "build_site.py"), "--main", "--out", tmp], env={**os.environ, "SITE_URL": "https://example.github.io/"}, capture_output=True, text=True)
            main, html = Path(tmp), (Path(tmp) / "index.html").read_text() if made.returncode == 0 else ""
            c.ok("built as the main site it may be found and names its own address",
                 "noindex" not in html and '<link rel="canonical" href="https://example.github.io/">' in html and 'og:url" content="https://example.github.io/"' in html)
            c.ok("there the CV the page links to and the privacy page go along",
                 made.returncode == 0 and (main / "MJ_Darad_CV.pdf").is_file() and "noindex" in (main / "privacy" / "index.html").read_text() and "https://example.github.io/" in (main / "sitemap.xml").read_text())
        c.ok("in a repository of its own the page has neither and stays hidden", not (DIST / "privacy").exists() and not (DIST / "MJ_Darad_CV.pdf").exists() and "noindex" in (DIST / "index.html").read_text())
        for what, word in (("jobs", f"{s['jobs']:,}"), ("share", f"{share}%"), ("weak spot", s["worst"]["type"]), ("region", s["worst"]["region"]),
                           ("covered there", f"{s['worst']['covered']} of {s['worst']['jobs']}"), ("not a day old", str(s["young"]))):
            c.ok(f"the thinking part says the {what} of the data: {word}", word in text)
    c.ok("link preview: title " + str(meta("og:title")), meta("og:title") == "M J Darad, Senior AI & Data Engineer")
    c.ok("link preview: one sentence: " + str(meta("og:description")), bool(meta("og:description")) and meta("og:description").count(".") == 1)
    c.ok("link preview: picture " + str(meta("og:image")), str(meta("og:image")).startswith("http") and str(meta("og:image")).endswith("/preview.png") and meta("twitter:card") == "summary_large_image")
    c.ok("link preview: address " + str(meta("og:url")), str(meta("og:url")).startswith("http") and "{{" not in str(meta("og:url")) + str(meta("og:image")))
    own = pg.evaluate("document.querySelector('link[rel=canonical]')?.href")       # only the main site names its own address
    if own:
        c.ok("the main site may be found and names its own address: " + own, own == meta("og:url") and "noindex" not in str(meta("robots")))
    else:
        c.ok("search engines are asked to stay out", "noindex" in str(meta("robots")))
    waiting = bool(re.search(r"\b20[X]{2}\b", pg.inner_text("body")))          # a year that nobody has typed yet
    if public:
        c.ok("the timeline shows dates, no placeholder", not waiting)
    elif waiting:
        print("  note  the timeline still shows placeholders instead of dates. --public fails on them.")
    c.quiet(log, "loading every file")
    pg.context.close()


CHECKS = {"sizes": sizes, "diagram": diagram, "behind": behind, "back": back, "controls": controls, "calm": calm, "tour": tour, "shots": shots, "files": files}


def main():
    global PAGE
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", help="names of checks, with commas: " + ", ".join(CHECKS))
    ap.add_argument("--public", action="store_true", help="also fail while the timeline shows placeholders instead of dates")
    args = ap.parse_args()
    names = args.only.split(",") if args.only else list(CHECKS)
    unknown = [n for n in names if n not in CHECKS]
    if unknown:
        sys.exit(f"No check is called {', '.join(unknown)}. There are: {', '.join(CHECKS)}")
    PAGE = os.environ.get("PAGE", "")
    if not PAGE:
        if not (DIST / "index.html").exists():
            sys.exit("dist/ is missing. Run python pipeline/run.py first.")
        http.server.SimpleHTTPRequestHandler.log_message = lambda *a, **k: None
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        PAGE = f"http://127.0.0.1:{server.server_address[1]}/"
    PAGE = PAGE.rstrip("/") + "/"
    wrong = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(**CHROME, args=["--no-sandbox"])
        for name in names:
            print(f"\n{name}", flush=True)
            check = Check(name)
            try:
                CHECKS[name](check, browser, args.public) if name == "files" else CHECKS[name](check, browser)
            except Exception as e:            # a check that cannot go on is a failed check, and the others still run
                check.ok(f"the check itself stopped: {type(e).__name__}: {str(e).splitlines()[0][:300]}", False)
            if check.bad:
                wrong[name] = check.bad
        browser.close()
    if wrong:
        print(f"\nFAILED: {sum(len(v) for v in wrong.values())} things in {', '.join(wrong)}")
        for name, bad in wrong.items():
            for b in bad:
                print(f"  {name}: {b}")
        sys.exit(1)
    print(f"\nAll good: {', '.join(names)}.")


if __name__ == "__main__":
    main()
