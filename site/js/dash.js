// The dashboard and its back. One frame, three dashboards, the same filters for all of them.
import { behind } from "./back.js";
const { animate } = window.Motion;
const NS = "http://www.w3.org/2000/svg";
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const sv = (tag, a = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (text != null) n.textContent = text; return n; };
export const fmt = {
  pct: (v) => (v == null ? "–" : (v * 100).toFixed(1) + "%"),
  int: (v) => (v == null ? "–" : Math.round(v).toLocaleString("en-US")),
  min: (v) => { if (v == null) return "–"; const m = Math.round(v); return m < 60 ? m + " min" : `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + " min" : ""}`.trim(); },
};
const RAMP = ["#0e3d7e", "#1757ac", "#257de0", "#6aabf1", "#b6d5f8", "#e3effc"]; // dark where jobs stay open
const month = (iso) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+iso.slice(5, 7) - 1];

export function dashboard(root, D, tip) {
  const st = { tab: "market", days: "28", r: 0, t: 0, m: 0 };
  const TABS = {
    market: {
      name: "Marketplace health", days: [["7", "7 days"], ["28", "28 days"], ["90", "90 days"]], src: D.market, week: D.marketWeekly,
      kpi: [
        { label: "Covered within 24 hours", f: fmt.pct, good: 1 },
        { label: "Half covered within", f: fmt.min, good: -1 },
        { label: "Jobs published", f: fmt.int, good: 0 },
        { label: "Waiting right now", f: fmt.int, live: 1 }],
      side: "Covered, by region and type of work" },
    reliability: {
      name: "Technician reliability", days: [["7", "7 days"], ["28", "28 days"], ["90", "90 days"]], src: D.reliability, week: D.reliabilityWeekly,
      kpi: [
        { label: "On time", f: fmt.pct, good: 1 },
        { label: "Backed out", f: fmt.pct, good: -1 },
        { label: "Done in one visit", f: fmt.pct, good: 1 },
        { label: "Happy buyers", f: fmt.pct, good: 1 }],
      side: "Technicians by reliability score" },
    funnel: {
      name: "Product funnel", days: [["28", "28 days"], ["90", "90 days"], ["all", "Since July"]], src: D.funnel,
      kpi: [
        { label: "Jobs created", f: fmt.int },
        { label: "Published, then assigned", f: fmt.pct },
        { label: "Assigned, then done", f: fmt.pct },
        { label: "Done, then approved", f: fmt.pct }],
      side: "Where jobs are lost" },
  };
  const names = { r: ["All regions", ...D.regions], t: ["All types of work", ...D.types] };

  // the frame
  const front = el("div", "face front"), back = el("div", "face back"), handle = el("button", "handle");
  back.setAttribute("role", "group"); back.setAttribute("aria-label", "The SQL and the tests behind the number"); handle.type = "button"; handle.setAttribute("role", "slider"); handle.setAttribute("aria-label", "Drag to see what is behind the dashboard"); handle.setAttribute("aria-valuemin", 0); handle.setAttribute("aria-valuemax", 100);
  root.append(front, back, handle);
  const ctl = el("div", "ctl"), tabs = el("div", "tabs"), seg = el("div", "seg"), kpis = el("div", "kpis"), charts = el("div", "charts");
  const main = el("div", "box"), side = el("div", "box"), mainH = el("h3"), sideH = el("h3"), mainP = el("div", "plot"), sideP = el("div", "plot");
  main.append(mainH, mainP); side.append(sideH, sideP); charts.append(main, side);
  for (const k in TABS) { const b = el("button", "", TABS[k].name); b.type = "button"; b.onclick = () => { st.tab = k; st.m = 0; if (!TABS[k].days.some(([d]) => d === st.days)) st.days = "28"; draw(); }; b.dataset.k = k; tabs.append(b); }
  const pick = (key, label) => { const s = el("select"); s.setAttribute("aria-label", label); s.id = "f-" + key; names[key].forEach((n, i) => s.append(new Option(n, i))); s.onchange = () => { st[key] = +s.value; draw(); }; return s; };
  const region = pick("r", "Region"), type = pick("t", "Type of work");
  ctl.append(tabs, seg, region, type); front.append(ctl, kpis, charts);

  const show = (e, text) => { if (!text) { tip.hidden = true; return; } tip.textContent = text; tip.hidden = false; const b = tip.getBoundingClientRect(); tip.style.transform = `translate(${Math.min(innerWidth - b.width - 8, Math.max(8, e.clientX + 14))}px,${Math.max(8, e.clientY - b.height - 12)}px)`; };
  const hint = (n, text) => { n.addEventListener("pointermove", (e) => show(e, text)); n.addEventListener("pointerleave", () => show()); };
  const at = (src, r = st.r, t = st.t) => src[`${st.days}|${r}|${t}`];

  function values() {
    if (st.tab === "funnel") { const v = at(D.funnel) || [0, 0, 0, 0, 0, 0]; const q = (a, b) => (b ? a / b : null); return { now: [v[0], q(v[2], v[1]), q(v[3], v[2]), q(v[4], v[3])], was: [] }; }
    const v = at(TABS[st.tab].src) || {}, now = [...(v.last || [])], was = [...(v.previous || [])];
    if (st.tab === "market") { now[3] = D.waiting[`${st.r}|${st.t}`] || 0; was[3] = null; }
    return { now, was };
  }
  const old = {};
  function drawKpis() {
    const T = TABS[st.tab], { now, was } = values();
    if (kpis.dataset.tab !== st.tab) {
      kpis.replaceChildren(); kpis.dataset.tab = st.tab;
      T.kpi.forEach((k, i) => { const line = T.week && !k.live, b = el(line ? "button" : "div", "kpi"); if (line) { b.type = "button"; b.onclick = () => { st.m = i; draw(); }; } b.append(el("span", "", k.label), el("b"), el("small")); kpis.append(b); });
    }
    [...kpis.children].forEach((b, i) => {
      const k = T.kpi[i], v = now[i], p = was[i], big = b.children[1], sm = b.children[2], key = st.tab + i, from = old[key];
      if (b.tagName === "BUTTON") b.setAttribute("aria-pressed", st.m === i);
      if (v == null) big.textContent = "–"; else if (from == null) big.textContent = k.f(v); else animate(from, v, { duration: 0.5, ease: "easeOut", onUpdate: (x) => (big.textContent = k.f(x)) });
      old[key] = v; sm.className = "";
      if (k.live) sm.textContent = "no technician yet"; else if (p == null || v == null) sm.textContent = st.tab === "funnel" && !i ? "each starts as a draft" : " ";
      else { const d = v - p, same = Math.abs(d) < (k.f === fmt.pct ? 0.0005 : 0.5); sm.textContent = same ? "same as before" : `${d > 0 ? "▲" : "▼"} ${k.f === fmt.pct ? Math.abs(d * 100).toFixed(1) + " points" : k.f(Math.abs(d))}`; if (!same && k.good) sm.className = d * k.good > 0 ? "up" : "down"; }
    });
  }

  // the line
  let line = null;
  function drawLine() {
    const T = TABS[st.tab], k = T.kpi[st.m], data = (T.week[`${st.r}|${st.t}`] || [[], [], [], []])[st.m];
    mainH.textContent = `${k.label}, by week`;
    const w = mainP.clientWidth, h = mainP.clientHeight; if (!w || !h) return;
    const svg = sv("svg", { role: "img", "aria-label": mainH.textContent }), have = data.filter((v) => v != null);
    let lo = Math.min(...have), hi = Math.max(...have); const pc = k.f === fmt.pct, pad = (hi - lo || hi || 1) * 0.12, raw = (hi - lo + 2 * pad) / 4, ten = 10 ** Math.floor(Math.log10(raw)), step = k.f === fmt.min ? [5, 10, 15, 30, 60, 120, 240, 480].find((x) => x >= raw) || 960 : [1, 2, 5, 10].map((x) => x * ten).find((x) => x >= raw); lo = Math.max(0, Math.floor((lo - pad) / step) * step); hi = Math.ceil((hi + pad) / step) * step; if (pc) hi = Math.min(1, hi);
    const L = 46, R = 58, B = 22, X = (i) => L + (i * (w - L - R)) / (data.length - 1), Y = (v) => 8 + (1 - (v - lo) / (hi - lo)) * (h - B - 14);
    for (let v = lo; v <= hi + step * 0.01; v += step) { const y = Y(v); svg.append(sv("line", { x1: L, x2: w - R + 10, y1: y, y2: y, stroke: "#ececec" }), sv("text", { x: L - 8, y: y + 4, "text-anchor": "end" }, pc ? +(v * 100).toFixed(1) + "%" : k.f(v))); }
    D.weeks.forEach((d, i) => { if (i % 6 === 2) svg.append(sv("text", { x: X(i), y: h - 3, "text-anchor": "middle" }, `${+d.slice(8)} ${month(d)}`)); });
    const from = line && line.length === data.length ? line : data.map(() => (lo + hi) / 2 - (hi - lo) * 0.3), area = sv("path", { fill: "#257de0", "fill-opacity": 0.1 }), path = sv("path", { fill: "none", stroke: "#257de0", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" });
    const dot = sv("circle", { r: 5, fill: "#257de0", stroke: "#fff", "stroke-width": 2 }), end = sv("text", { style: "font-weight:640;font-size:14px;fill:#000" }), hair = sv("line", { y1: 4, y2: h - B, stroke: "#999", opacity: 0 });
    svg.append(area, hair, path, dot, end); mainP.replaceChildren(svg);
    const last = data.findLastIndex((v) => v != null), pts = data.map((v, i) => [i, v]).filter((p) => p[1] != null);
    const put = (q) => { const now = pts.map(([i, v]) => { const a = from[i] == null || from[i] < lo - (hi - lo) || from[i] > hi + (hi - lo) ? v : from[i]; return [X(i), Y(a + (v - a) * q)]; }); const d = "M" + now.map((p) => p.map((n) => n.toFixed(1)).join(",")).join("L"); path.setAttribute("d", d); area.setAttribute("d", d + `L${now.at(-1)[0]},${h - B}L${now[0][0]},${h - B}Z`); dot.setAttribute("cx", now.at(-1)[0]); dot.setAttribute("cy", now.at(-1)[1]); end.setAttribute("x", now.at(-1)[0] + 10); end.setAttribute("y", now.at(-1)[1] + 5); };
    if (!pts.length) return;
    end.textContent = k.f(data[last]); put(0); animate(0, 1, { duration: 0.7, ease: [0.2, 0.8, 0.2, 1], onUpdate: put }); line = data.slice();
    svg.addEventListener("pointermove", (e) => { const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - b.left - L) / (w - L - R)) * (data.length - 1)))); if (data[i] == null) return; hair.setAttribute("x1", X(i)); hair.setAttribute("x2", X(i)); hair.setAttribute("opacity", 1); show(e, `${k.f(data[i])}\nWeek of ${+D.weeks[i].slice(8)} ${month(D.weeks[i])}`); });
    svg.addEventListener("pointerleave", () => { hair.setAttribute("opacity", 0); show(); });
  }
  function bars(box, list, total) {
    const max = Math.max(...list.map((l) => l[1]), 1);
    box.append(...list.map(([n, v], i) => { const d = el("div", "hbar"), b = el("i"); b.style.width = "100%"; const lane = el("div"); lane.append(b); d.append(el("span", "", n), lane, el("em", "", fmt.int(v))); animate(b, { scaleX: [0, v / max] }, { type: "spring", stiffness: 170, damping: 26, delay: i * 0.03 }); hint(d, `${n}\n${fmt.int(v)}${total ? ` of ${fmt.int(total)}` : ""}`); return d; }));
  }
  function drawSide() {
    sideH.textContent = TABS[st.tab].side; sideP.replaceChildren();
    if (st.tab === "market") {
      const g = el("div", "heat"); g.append(el("span"), ...D.types.map((t) => el("span", "top", { Networking: "Net", Cabling: "Cable", "Security cameras": "Cams", "AV and signage": "AV", "Point of sale": "POS", "Desktop and printer": "Desk" }[t] || t)));
      D.regions.forEach((r, i) => { g.append(el("span", "", r)); D.types.forEach((t, j) => {
        const c = at(D.market, i + 1, j + 1)?.last, b = el("button"), v = c?.[0]; b.type = "button"; const on = st.r === i + 1 && st.t === j + 1; b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", `${t}, ${r}: ${fmt.pct(v)}`);
        if (v != null) { const k = Math.min(5, Math.max(0, Math.floor((v - 0.7) / 0.05))); b.style.background = RAMP[k]; b.style.color = k < 3 ? "#fff" : "#000"; b.textContent = Math.round(v * 100); } else b.style.background = "#f3f3f3";
        hint(b, `${fmt.pct(v)} covered\n${t}, ${r}\n${fmt.int(c?.[2])} jobs`); b.onclick = () => { if (on) st.r = st.t = 0; else { st.r = i + 1; st.t = j + 1; } draw(); }; g.append(b); }); });
      sideP.append(g);
    } else { const h = el("div", "hbars"); sideP.append(h); if (st.tab === "reliability") { const l = D.bands[st.r]; bars(h, l, l.reduce((a, b) => a + b[1], 0)); } else bars(h, at(D.losses) || []); }
  }
  function drawFunnel() {
    mainH.textContent = "From draft to paid"; mainP.replaceChildren();
    const v = at(D.funnel) || [0, 0, 0, 0, 0, 0], g = el("div", "fun"), max = v[0] || 1;
    ["Created", "Published", "Assigned", "Work done", "Approved", "Paid"].forEach((n, i) => { const d = el("div"), b = el("i"), lane = el("div"), t = el("span"), kept = i ? v[i] / (v[i - 1] || 1) : 1; lane.append(b); t.append(el("b", "", fmt.int(v[i])), " ", el("small", "", i ? `${(kept * 100).toFixed(0)}% go on` : "")); d.append(el("span", "", n), lane, t); animate(b, { scaleX: [0, v[i] / max] }, { type: "spring", stiffness: 150, damping: 26, delay: i * 0.05 }); hint(d, `${n}: ${fmt.int(v[i])}`); g.append(d); });
    mainP.append(g); line = null;
  }
  const B = behind(back, D, (i) => { st.m = i; draw(); });
  function drawBack() {
    const { now } = values(); B.update({ tab: st.tab, m: st.m, numbers: TABS[st.tab].kpi.map((k, i) => ({ label: k.label, text: k.f(now[i]) })) });
  }
  function draw() {
    const T = TABS[st.tab];
    [...tabs.children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === st.tab)); region.value = st.r; type.value = st.t;
    seg.replaceChildren(...T.days.map(([k, n]) => { const b = el("button", "", n); b.type = "button"; b.setAttribute("aria-pressed", k === st.days); b.onclick = () => { st.days = k; draw(); }; return b; }));
    drawKpis(); if (st.tab === "funnel") drawFunnel(); else drawLine(); drawSide(); drawBack();
  }
  draw(); let w = 0; const ro = new ResizeObserver(() => { const n = root.clientWidth + root.clientHeight * 9999; if (n !== w) { w = n; if (st.tab !== "funnel") drawLine(); } }); ro.observe(root);

  // the line between front and back
  let x = 1, held = false, shown = null;
  const setX = (v) => { x = Math.min(1, Math.max(0, v)); root.style.setProperty("--x", (x * 100).toFixed(2) + "%"); if ((x < 0.98) !== shown) B.open((shown = x < 0.98)); front.inert = x < 0.02; handle.setAttribute("aria-valuenow", Math.round(100 - x * 100)); root.dispatchEvent(new CustomEvent("split", { detail: x })); };
  const drag = (e) => { const b = root.getBoundingClientRect(); setX((e.clientX - b.left) / b.width); };
  handle.addEventListener("pointerdown", (e) => { held = true; handle.setPointerCapture(e.pointerId); drag(e); });
  handle.addEventListener("pointermove", (e) => { if (handle.hasPointerCapture(e.pointerId)) drag(e); });
  handle.addEventListener("keydown", (e) => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (d) { held = true; setX(x + d); e.preventDefault(); } });
  setX(1);
  return { note: B.note, setX: (v) => { if (!held) setX(v); }, step: B.step, free: () => (held = false), get held() { return held; } };
}
