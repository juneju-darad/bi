// What stands behind a number. The rows run from the raw data to it and get fewer at every step, each step shows its real SQL and its tests.
// The scroll walks the steps while this page is the one on show. Opened with the divider in front of the dashboard, they take turns by themselves.
import { $, animate, calm, clamp, el, loop, mix, motion, pic, smooth, stagger } from "./kit.js";
import { scene } from "./dots.js";

const PACE = 5, ROUND = [20, 50, 100, 150, 200, 300, 400, 500, 800, 1000, 1500, 2000, 3000], count = (v) => Math.round(v).toLocaleString("en-US");
const WORDS = /(--.*$)|(\{\{.*?\}\}|\{%.*?%\})|\b(select|from|where|group by|order by|partition by|left join|inner join|cross join|union all|row_number|lag|over|case|when|then|else|end|as|on|and|or|is|not|null|in|min|max|sum|count|cast|round|avg|distinct|between)\b/g;
/** SQL as text: comments dim, words of SQL strong, everything that dbt writes in the colour of dbt */
function paint(text) {
  const c = el("code"); let at = 0;
  for (const m of text.matchAll(WORDS)) { c.append(text.slice(at, m.index), el(m[1] ? "i" : m[2] ? "u" : "b", "", m[0])); at = m.index + m[0].length; }
  c.append(text.slice(at)); return c;
}

export function behind(root, D, pick) {
  const head = el("p", "b-head"), river = el("div", "river"), canvas = el("canvas"), steps = el("div", "b-steps"), goal = el("div", "goal"), big = el("b"), what = el("span"), now = el("div", "b-now"), note = el("span"), read = el("div", "b-read"), code = el("div", "b-code"), tests = el("div", "b-tests");
  goal.append(big, what); river.append(canvas, steps, now, goal); read.append(code, tests); root.append(head, river, read);
  let tab = "", way = [], state = null, on = -1, name = "", held = false, open = false, clock = 0, aim = 0, TOP = 50, size = 1.3, X = [], half = [], dots = [];
  let byScroll = -1, going = -1, arrive = 0; // the step the scroll is at (-1: none), and the one somebody clicked while the page still glides there

  // ------------------------------------------------ the river: one dot is a fixed number of rows, it leaves where its rows are taken out
  const S = scene(canvas, (s, dt) => {
    if (!open || !X.length) return;
    const g = s.g, cy = TOP + (s.h - TOP) / 2, step = motion.still ? 0 : dt * s.w * 0.052, n = way.length;
    const wide = (x) => { let k = n; while (k > 0 && x < X[k] - 12) k--; const a = k ? half[k - 1] : half[0], b = half[k], q = k ? smooth(clamp((x - X[k] + 12) / 74)) : 1; return mix(a, b, q); };
    g.fillStyle = "#3b3b3b"; g.fillRect(X[n - 1] + 62, cy - 0.5, X[n] + 12 - X[n - 1] - 62, 1); // the last way to the number
    for (const lit of [0, 1]) {
      g.fillStyle = lit ? "#fff" : "#777"; g.beginPath();
      for (const d of dots) {
        if (!lit) { d.x += step * d.v; if (d.x > d.end) d.x = X[0]; }
        if ((d.x >= X[on] && d.x < X[on + 1]) !== !!lit || d.copy) continue;
        const r = size * clamp((d.end - d.x) / 26), y = cy + d.u * wide(d.x); if (r > 0.12) { g.moveTo(d.x + r, y); g.arc(d.x, y, r, 0, 6.29); }
      }
      g.fill();
    }
    g.fillStyle = "#ff5a3c"; for (const d of dots) if (d.copy) { g.beginPath(); g.arc(d.x, cy + d.u * wide(d.x), size * 1.75 * clamp((d.end - d.x) / 26), 0, 6.29); g.fill(); }
  }, () => lay());
  function lay() {
    const w = river.clientWidth, h = river.clientHeight, n = way.length; if (!w || !n) return;
    const small = w < 850; river.classList.toggle("small", small); TOP = small ? 60 : 50; // no room for six names: only the chosen one is written
    const end = small ? w - 4 : w - goal.offsetWidth - 22, rows = way.map(([k]) => D.models[k].rows), tall = (h - TOP) / 2 - 2, pitch = (end - 2) / n; size = clamp(w / 900, 1.1, 1.6);
    const want = (rows[0] * size * size * 21) / (pitch * 2 * tall), unit = ROUND.find((u) => u >= want) || 5000; note.textContent = `Sample data. One dot is ${count(unit)} rows. Written for Amazon Redshift, run on DuckDB here.`;
    X = Array.from({ length: n + 1 }, (_, k) => 2 + pitch * k); half = [...rows.map((r) => Math.max(1.4, tall * Math.sqrt(Math.min(1, r / rows[0])))), 0.6]; dots = []; goal.style.top = small ? "" : TOP + (h - TOP) / 2 + "px";
    [...steps.children].forEach((b, k) => { b.style.left = X[k] - 2 + "px"; b.style.width = pitch + "px"; });
    rows.forEach((r, k) => { const last = k === n - 1, stop = last ? X[n] + 12 : X[k + 1] + 34, m = Math.round((((r - (last ? 0 : rows[k + 1])) / unit) * (stop - X[0])) / pitch); for (let i = 0; i < m; i++) dots.push({ x: mix(X[0], stop, (i + Math.random()) / m), u: ((i * 0.618034 + k * 0.3) % 1) * 2 - 1, v: 0.86 + Math.random() * 0.28, end: stop, copy: !k }); });
  }

  // ------------------------------------------------ one table: its lines, its tests, what it is built from
  function show(k, step = way.findIndex((w) => w[0] === k)) {
    if (k === name) return; name = k; on = step; clock = 0;
    [...steps.children].forEach((b, i) => { b.setAttribute("aria-pressed", i === on); b.style.setProperty("--p", held && i === on ? 1 : 0); });
    now.replaceChildren(el("b", "", on < 0 ? k : way[on][1]), el("span", "", `${count(D.models[k].rows)} rows`));
    const m = D.models[k], file = el("p", "b-file"), lines = el("div", "lines"); if (m.sql) file.append(pic("dbt.svg", "dbt")); const cut = m.file.lastIndexOf("/") + 1; file.append(el("span", "dir", m.file.slice(0, cut)), m.file.slice(cut)); code.replaceChildren(file, el("p", "b-says", m.says), lines);
    if (m.sql) m.sql.forEach(([no, text, idea, num]) => { const l = el(num < 0 ? "div" : "button", idea || num >= 0 ? "ln key" : "ln"); l.append(el("s", "", no), paint(text)); if (num >= 0) { l.type = "button"; l.dataset.n = num; l.append(el("em")); l.onclick = () => pick(num); } lines.append(l); });
    else { const t = el("table"), tr = (cells, tag, cls) => { const r = el("tr", cls); r.append(...cells.map((c) => el(tag, "", c))); return r; }; t.append(tr(m.table.head, "th"), ...m.table.body.map((r, i) => tr(r, "td", m.table.twice.includes(i) ? "twice" : ""))); lines.append(t); if (m.table.twice.length) lines.append(el("p", "b-note", "The marked change arrived twice.")); }
    const list = el("ul"); list.append(...m.tests.map((t) => el("li", "", t))); tests.replaceChildren(el("p", "b-file", m.tests.length ? `${m.tests.length} test${m.tests.length > 1 ? "s" : ""}, all passed` : "No test of its own"), list);
    if (m.from.length) { const f = el("p", "b-from", "Built from "); m.from.forEach((x, i) => { const b = el("button", "", x); b.type = "button"; b.onclick = () => { held = true; show(x); }; f.append(i ? ", " : "", b); }); tests.append(f); }
    values(); fit(); if (!calm && open) { animate([...lines.children].filter((l) => l.offsetHeight), { opacity: [0, 1], x: [10, 0] }, { duration: 0.28, delay: stagger(0.02) }); animate([...list.children].filter((l) => l.offsetHeight), { opacity: [0, 1] }, { duration: 0.2, delay: stagger(0.09, { startDelay: 0.15 }) }); }
  }
  // the numbers of the dashboard stand at the lines that make them
  function values() {
    if (!state) return; big.textContent = state.numbers[state.m].text; what.textContent = state.numbers[state.m].label;
    code.querySelectorAll("[data-n]").forEach((l) => { const i = +l.dataset.n; l.lastChild.textContent = state.numbers[i].text; l.setAttribute("aria-pressed", i === state.m); });
  }
  // whole sentences only: the last one goes when two lines are not enough
  function brief() { const p = $(".b-says", code), all = D.models[name].says.split(/(?<=[.?]"?) (?=[A-Z])/); let n = all.length; do p.textContent = all.slice(0, n).join(" "); while (p.scrollHeight > p.clientHeight + 2 && --n > 0); }
  // what has no room leaves from the end: first the quiet lines, then (small screens) the sentence, last every line but the one of the chosen number
  function fit() {
    if (!read.clientHeight) return;
    const full = (box) => box.scrollHeight > box.clientHeight + 1, drop = (box, items) => { for (let i = items.length; i-- && full(box); ) items[i].style.display = "none"; };
    const says = $(".b-says", code), lines = [...code.querySelectorAll(".ln,tr:not(:first-child)")], list = [...tests.querySelectorAll("li")]; says.hidden = false; [...lines, ...list].forEach((l) => (l.style.display = "")); brief();
    const main = lines.filter((l) => l.matches(".key,.twice")), chosen = main.find((l) => l.getAttribute("aria-pressed") === "true") || main[0];
    drop(code, lines.slice(1).filter((l) => !main.includes(l))); if (full(code)) says.hidden = true; drop(code, main.filter((l) => l !== chosen && !l.matches(".twice"))); drop(tests, list.slice(1));
  }
  const hold = () => { held = true; steps.children[on]?.style.setProperty("--p", 1); }, free = () => { held = false; clock = 0; };
  // the mouse has left: what it pointed at goes, the step of the scroll comes back
  const home = () => { free(); if (going < 0 && way[byScroll] && name !== way[byScroll][0]) show(way[byScroll][0], byScroll); };
  // a click on a step shows it at once and asks the page to scroll to its place
  const choose = (k, i) => { hold(); show(k, i); going = i; clearTimeout(arrive); arrive = setTimeout(() => (going = -1), 1600); root.dispatchEvent(new CustomEvent("step", { detail: i, bubbles: true })); };
  root.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") hold(); }); root.addEventListener("pointerleave", (e) => (e.pointerType === "mouse" ? home() : free())); root.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) hold(); }); root.addEventListener("focusout", (e) => { if (!root.contains(e.relatedTarget)) free(); });
  new ResizeObserver(() => { lay(); fit(); }).observe(read); document.fonts.ready.then(() => { lay(); fit(); });
  loop(root, (dt) => { if (!open || held || motion.still || calm || byScroll >= 0) return; clock += dt; steps.children[on]?.style.setProperty("--p", clamp(clock / PACE)); if (clock > PACE) { const k = (on + 1) % way.length; show(way[k][0], k); } });

  return {
    /** the dashboard in front has changed: another tab, another filter, another number */
    update(s) {
      state = s;
      if (s.tab !== tab) {
        tab = s.tab; const B = D.behind[tab]; way = B.way; name = ""; const first = D.models[way[0][0]].rows;
        head.replaceChildren(el("b", "", `${count(first)} raw changes become one number. `), el("span", "", `${B.models} dbt models and ${B.tests} tests stand in between.`));
        steps.replaceChildren(...way.map(([k, word], i) => { const b = el("button"); b.type = "button"; b.append(el("b", "", word), el("span", "", `${count(D.models[k].rows)} rows`)); b.onclick = () => choose(k, i); b.onpointerenter = (e) => { if (e.pointerType === "mouse") aim = setTimeout(() => { hold(); show(k, i); }, 130); }; b.onpointerleave = () => clearTimeout(aim); return b; }));
        values(); lay(); const k = byScroll >= 0 ? byScroll : way.length - 1; show(way[k][0], k);
      }
      values();
    },
    note,
    /** the scroll says which step is on (-1: none) and how far through it the reader is */
    step(k, far) {
      if (k < 0 || !way.length) { byScroll = -1; return; }
      if (going >= 0) { if (k !== going) return; going = -1; clearTimeout(arrive); }
      if (k !== byScroll) { byScroll = k; held = false; show(way[k][0], k); }
      if (!held) steps.children[k]?.style.setProperty("--p", far);
    },
    open(v) { open = v; root.inert = !v; if (v) { lay(); fit(); } },
  };
}
