// The dashboards, each redrawn as one small picture with made-up numbers. Every kind of picture appears once.
// Before them: pictures of dashboards in real Amazon QuickSight, when quicksight/shots.json lists some.
const { animate, inView, stagger } = window.Motion;
const NS = "http://www.w3.org/2000/svg";
const B = "#257de0", O = "#f47230", A = "#00b894", Y = "#f2a600", M = "#ee7fac", R = "#ec4647", G = "#d9d9d9", D = "#8b8b8b";

function pen(svg) {
  const add = (tag, a, how, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (how) n.dataset.how = how; if (text != null) n.textContent = text; svg.append(n); return n; };
  return {
    bar: (x, y, w, h, fill, how = "x") => add("rect", { x, y, width: Math.max(0, w), height: Math.max(0, h), rx: Math.min(3, w / 3, h / 3), fill }, how),
    dot: (cx, cy, r, fill, extra = {}) => add("circle", { cx, cy, r, fill, ...extra }, "pop"),
    line: (pts, stroke, w = 2.5) => add("path", { d: "M" + pts.map((p) => p.join(",")).join("L"), fill: "none", stroke, "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round", pathLength: 1 }, "draw"),
    area: (d, fill) => add("path", { d, fill }, "fade"),
    rule: (x1, y1, x2, y2, stroke = "#ebebeb") => add("line", { x1, y1, x2, y2, stroke }),
    say: (x, y, t, o = {}) => add("text", { x, y, "text-anchor": o.a || "start", style: `font-size:${o.s || 13}px;font-weight:${o.w || 450};fill:${o.c || "#6b6b6b"};${o.n ? "font-stretch:78%;letter-spacing:-.02em" : ""}` }, o.how, t),
  };
}
const wave = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const LIST = [
  ["FundedNext", "Revenue and payouts", "What came in, what went out, and does it match the payment providers?", (p) => {
    p.say(0, 40, "$1.84M", { s: 44, w: 680, c: "#000", n: 1 }); p.say(0, 60, "came in"); p.say(150, 40, "$1.12M", { s: 44, w: 680, c: "#000", n: 1 }); p.say(150, 60, "paid out"); p.say(296, 40, "99.6%", { s: 44, w: 680, c: "#000", n: 1 }); p.say(296, 60, "matched");
    const inn = [52, 60, 57, 71, 78, 74, 90, 97, 93, 110, 121, 128], out = [30, 38, 35, 44, 41, 52, 55, 61, 57, 66, 74, 72];
    [120, 180, 240].forEach((y) => p.rule(0, y, 400, y)); inn.forEach((v, i) => { p.bar(i * 34 + 2, 292 - v * 1.45, 12, v * 1.45, B, "y"); p.bar(i * 34 + 16, 292 - out[i] * 1.45, 12, out[i] * 1.45, O, "y"); });
    p.dot(4, 90, 4, B); p.say(14, 94, "in"); p.dot(48, 90, 4, O); p.say(58, 94, "out"); }],
  ["FundedNext", "Trader journey and fraud risk", "Where do traders drop off, and which accounts look risky?", (p) => {
    [["Sign up", 100], ["Trial", 63], ["Challenge", 38], ["Funded", 17], ["Payout", 11]].forEach(([n, v], i) => { const h = v * 1.55; p.bar(i * 82, 172 - h, 66, h, B, "y"); p.say(i * 82 + 33, 164 - h, v + "%", { a: "middle", w: 640, c: "#000", s: 15 }); p.say(i * 82 + 33, 191, n, { a: "middle" }); });
    p.say(0, 228, "Accounts waiting for a payout"); wave(60, (i) => p.dot(7 + (i % 30) * 13.3, 246 + Math.floor(i / 30) * 15, 4.6, [7, 23, 41, 42].includes(i) ? R : G)); p.dot(6, 291, 4.6, R); p.say(16, 295, "4 to check by hand", { c: "#000", w: 560 }); }],
  ["FundedNext", "Data platform health and cost", "Did every pipeline run last night, and what did it cost?", (p) => {
    p.say(0, 40, "118 of 120", { s: 44, w: 680, c: "#000", n: 1 }); p.say(0, 60, "pipelines ran"); wave(120, (i) => p.bar((i % 20) * 20.2, 80 + Math.floor(i / 20) * 20.2, 16, 16, i === 57 || i === 91 ? R : "#bcdcc4", "pop"));
    p.line(wave(14, (i) => [i * 30.6, 262 - [8, 12, 10, 20, 16, 18, 30, 22, 24, 20, 14, 16, 10, 12][i]]), "#000", 2); p.say(0, 292, "Warehouse cost, two weeks"); }],
  ["FundedNext", "Marketing and ad spend", "What does each channel bring back for one dollar?", (p) => {
    const C = [["Meta", B, 34], ["Google", O, 26], ["TikTok", A, 17], ["Bing", Y, 9], ["X", M, 6]]; C.forEach(([n, c], i) => { p.dot(5 + i * 76, 14, 5, c); p.say(15 + i * 76, 18, n); });
    wave(9, (k) => { let y = 270; C.forEach(([, c, v], i) => { const h = v * (1.05 + 0.32 * Math.sin(k * 0.9 + i) + k * 0.05); y -= h + 2; p.bar(k * 45, y, 30, h, c, "y"); }); }); p.rule(0, 271, 400, 271, "#bbb"); p.say(0, 292, "Ad cost by week"); }],
  ["FundedNext", "Affiliates, coupons, refer and earn", "Who brings new customers, and with which code?", (p) => {
    const nodes = wave(7, (i) => { const a = (i / 7) * 6.283 - 0.6; return [200 + Math.cos(a) * 112, 146 + Math.sin(a) * 84, [15, 9, 21, 8, 12, 17, 7][i]]; });
    nodes.forEach(([x, y, r], i) => { p.line([[200, 146], [x, y]], "#cfcfcf", 1.5); wave(Math.round(r / 1.7), (k) => { const a = (k / Math.round(r / 1.7)) * 6.283 + i, X = x + Math.cos(a) * (r + 17), Yy = y + Math.sin(a) * (r + 17); p.line([[x, y], [X, Yy]], "#e2e2e2", 1); p.dot(X, Yy, 3, B); }); }); nodes.forEach(([x, y, r], i) => p.dot(x, y, r, i === 2 ? O : B)); p.dot(200, 146, 24, "#000"); p.say(0, 292, "One circle is one partner, small dots are new customers"); }],
  ["FundedNext", "Customer engagement and support", "What do customers ask for help with?", (p) => {
    p.say(0, 14, "Top five issues this week"); [["Payout status", 92], ["Account login", 61], ["Rules question", 48], ["Payment failed", 35], ["Refund", 21]].forEach(([n, v], i) => { p.say(0, 50 + i * 52, n, { c: "#000", s: 15, w: 540 }); p.bar(0, 58 + i * 52, v * 3.7, 16, i ? "#a9cbf4" : B); p.say(v * 3.7 + 8, 71 + i * 52, String(v * 4), { w: 640, c: "#000", s: 14 }); }); }],
  ["ArqentisTech", "Legal case operations", "Which cases wait, and for what?", (p) => {
    const C = { d: B, c: Y, w: G }; p.dot(5, 14, 5, B); p.say(15, 18, "documents"); p.dot(105, 14, 5, Y); p.say(115, 18, "calls"); p.dot(165, 14, 5, G); p.say(175, 18, "waiting");
    [["d", 90, "c", 40, "w", 110, "d", 60], ["c", 50, "d", 130, "w", 40, "c", 70], ["d", 60, "w", 210], ["c", 30, "d", 80, "c", 50, "d", 120], ["d", 150, "w", 60, "c", 40], ["c", 80, "w", 150, "d", 50], ["d", 40, "c", 60, "d", 90, "w", 90]].forEach((r, i) => { let x = 74 + i * 6; p.say(0, 58 + i * 34, `Case ${i + 1}`, { s: 14 }); for (let k = 0; k < r.length; k += 2) { p.bar(x, 43 + i * 34, r[k + 1] - 2, 20, C[r[k]]); x += r[k + 1]; } }); }],
  ["ArqentisTech", "AI cost, speed and quality", "What does each AI service cost, and is it any good?", (p) => {
    p.rule(30, 262, 400, 262, "#bbb"); p.rule(30, 8, 30, 262, "#bbb"); [72, 136, 200].forEach((y) => p.rule(30, y, 400, y));
    [["Chat", 300, 58, 30], ["Case summary", 214, 96, 21], ["Search", 92, 84, 17], ["Transcription", 146, 176, 25], ["Labels", 66, 214, 9]].forEach(([n, x, y, r], i) => { p.dot(x, y, r, i ? B : O, { "fill-opacity": 0.85 }); p.say(x + r + 7, y + 5, n, { c: "#000", w: 560, s: 14 }); }); p.say(400, 284, "cost per 1,000 calls", { a: "end" }); p.say(38, 18, "good answers"); }],
  ["ArqentisTech", "Billing and payments", "Which invoices are late, and by how much?", (p) => {
    p.say(0, 40, "$62,400", { s: 44, w: 680, c: "#000", n: 1 }); p.say(0, 60, "more than 60 days late"); [["Not due", 168, "#b6d5f8"], ["1 to 30", 104, "#84b9f3"], ["31 to 60", 66, "#519ced"], ["61 to 90", 38, "#2370cd"], ["Over 90", 24, "#0e3d7e"]].forEach(([n, h, c], i) => { p.bar(i * 82, 268 - h, 66, h, c, "y"); p.say(i * 82 + 33, 290, n, { a: "middle" }); }); p.rule(0, 269, 400, 269, "#bbb"); }],
  ["ArqentisTech", "Leads and eligibility intake", "Which new leads qualify, and who calls them?", (p) => {
    const rib = (y1, h, y2, c, n, v) => { p.area(`M18,${y1}C190,${y1} 190,${y2} 292,${y2}L292,${y2 + h}C190,${y2 + h} 190,${y1 + h} 18,${y1 + h}Z`, c); p.bar(292, y2, 10, h, "#000", "pop"); p.say(310, y2 + h / 2 - 1, v, { w: 660, c: "#000", s: 18 }); p.say(310, y2 + h / 2 + 15, n, { s: 13 }); };
    p.bar(8, 58, 10, 184, "#000", "pop"); rib(58, 86, 8, "#8fc0f5", "qualify", "47%"); rib(144, 60, 128, "#f9c1a2", "need a call", "33%"); rib(204, 38, 236, "#dedede", "do not fit", "20%"); p.say(8, 44, "412 leads", { w: 640, c: "#000", s: 18 }); }],
  ["Markopolo.ai", "Brand monitoring", "How do people talk about the brand today?", (p) => {
    const n = 14, pos = wave(n, (i) => 54 + 22 * Math.sin(i * 0.6) + i * 2.4), neg = wave(n, (i) => 26 + (i > 5 && i < 9 ? 46 : 0) + 6 * Math.cos(i)), X = (i) => (i * 400) / (n - 1), mid = 158, smooth = (f) => wave(n, (i) => `${X(i)},${f(i)}`).join("L");
    p.area(`M${smooth((i) => mid - pos[i] - 6)}L400,${mid - 6}L0,${mid - 6}Z`, B); p.area(`M${smooth((i) => mid + neg[i] + 6)}L400,${mid + 6}L0,${mid + 6}Z`, O); p.say(0, 20, "good words", { c: "#000", w: 560, s: 14 }); p.say(0, 254, "bad words", { c: "#000", w: 560, s: 14 }); p.say(X(7), 254, "a late delivery", { a: "middle", s: 13 }); p.line([[X(7), 240], [X(7), 230]], "#999", 1); p.say(0, 292, "Posts per day, two weeks"); }],
  ["Markopolo.ai", "Ad campaigns and AI copy", "Which ad text wins?", (p) => {
    [["Your brand, heard in real time", 6.1], ["Know what people say about you", 4.4], ["Stop guessing. Start listening", 3.7], ["The dashboard for your brand", 2.2]].forEach(([t, v], i) => { const y = 24 + i * 70; p.say(0, y, `“${t}”`, { c: "#000", s: 17, w: i ? 480 : 660 }); p.bar(0, y + 12, v * 52, 18, i ? "#cfcfcf" : B); p.say(v * 52 + 8, y + 26, v.toFixed(1) + "%", { w: 640, c: "#000", s: 14 }); }); p.say(0, 292, "People who clicked"); }],
  ["Markopolo.ai", "Influencer performance", "Whose followers really react?", (p) => {
    [[62, 92, 52, 7.2], [160, 58, 34, 3.1], [252, 104, 62, 2.4], [350, 64, 30, 9.8], [120, 196, 40, 4.6], [214, 220, 26, 6.3], [306, 204, 44, 1.9]].forEach(([x, y, r, v]) => { p.dot(x, y, r, v > 6 ? O : "#c4dcf8"); p.say(x, y + 6, v.toFixed(1) + "%", { a: "middle", w: 640, c: "#000", s: r > 30 ? 17 : 14, how: "fade" }); }); p.say(0, 292, "Size is reach, the number is how many react"); }],
];

const START = { x: { scaleX: [0, 1] }, y: { scaleY: [0, 1] }, pop: { scale: [0, 1] }, draw: { strokeDashoffset: [1, 0] }, fade: { opacity: [0, 1] } };
function play(svg, calm) {
  if (calm) return;
  for (const how in START) {
    const l = [...svg.querySelectorAll(`[data-how=${how}]`)]; if (!l.length) continue;
    l.forEach((n) => { n.style.transformBox = "fill-box"; n.style.transformOrigin = how === "x" ? "0 50%" : how === "y" ? "50% 100%" : "50% 50%"; if (how === "draw") n.style.strokeDasharray = 1; });
    animate(l, START[how], { duration: how === "draw" || how === "fade" ? 0.7 : 0.55, ease: [0.2, 0.9, 0.25, 1], delay: stagger(Math.min(0.05, 0.5 / l.length)) });
  }
}

export function gallery(rail, who, prev, next, calm) {
  const tiles = LIST.map(([by, name, ask, art]) => {
    const t = document.createElement("article"); t.className = "mini"; t.dataset.by = by;
    t.innerHTML = `<div class="art"><svg viewBox="0 0 400 300" role="img"></svg></div><h3></h3><p class="q"></p><p><b></b></p>`;
    const svg = t.querySelector("svg"); svg.setAttribute("aria-label", `${name}, a small picture with made-up numbers`); t.querySelector("h3").textContent = name; t.querySelector(".q").textContent = ask; t.querySelector("b").textContent = by; art(pen(svg)); rail.append(t);
    inView(t, () => { play(svg, calm); }, { root: null, amount: 0.35 }); t.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !rail.classList.contains("drag")) play(svg, calm); });
    return t;
  });
  // Pictures of dashboards in the real product stand first, once quicksight/shots.json lists them. While the list is empty nothing shows.
  fetch("quicksight/shots.json").then((r) => (r.ok ? r.json() : [])).catch(() => []).then((shots) => {
    const real = shots.map(({ file, title, says }) => {
      const t = document.createElement("article"), art = document.createElement("div"), img = new Image(), h = document.createElement("h3"), q = document.createElement("p"), by = document.createElement("p"), b = document.createElement("b");
      t.className = "mini"; t.dataset.by = "Amazon QuickSight"; art.className = "art"; q.className = "q"; img.src = `quicksight/${file}`; img.alt = `${title}, a picture of the dashboard in Amazon QuickSight with sample data`; img.decoding = "async"; img.draggable = false;
      h.textContent = title; q.textContent = says || ""; b.textContent = "Real Amazon QuickSight, sample data"; art.append(img); by.append(b); t.append(art, h, q, by); return t;
    });
    if (!real.length) return;
    rail.prepend(...real); tiles.unshift(...real); const all = who.firstElementChild; if (all.getAttribute("aria-pressed") !== "true") real.forEach((t) => (t.hidden = true));
  });
  const groups = ["All", ...new Set(LIST.map((l) => l[0]))];
  who.append(...groups.map((g, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = g; b.setAttribute("aria-pressed", !i);
    b.onclick = () => { [...who.children].forEach((x) => x.setAttribute("aria-pressed", x === b)); tiles.forEach((t) => (t.hidden = i && t.dataset.by !== g)); rail.scrollTo({ left: 0 }); const now = tiles.filter((t) => !t.hidden); if (!calm) animate(now, { opacity: [0, 1], x: [60, 0] }, { type: "spring", stiffness: 210, damping: 28, delay: stagger(0.04) }); now.slice(0, 4).forEach((t) => { const svg = t.querySelector("svg"); if (svg) play(svg, calm); }); }; return b; }));
  const step = (d) => { const t = tiles.find((x) => !x.hidden), w = t.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap); animate(rail.scrollLeft, Math.max(0, Math.min(rail.scrollWidth - rail.clientWidth, rail.scrollLeft + d * w * Math.max(1, Math.floor(rail.clientWidth / w) - 1))), { type: "spring", stiffness: 120, damping: 24, onUpdate: (v) => (rail.scrollLeft = v), onPlay: () => (rail.style.scrollSnapType = "none"), onComplete: () => (rail.style.scrollSnapType = "") }); };
  prev.onclick = () => step(-1); next.onclick = () => step(1);
  rail.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { step(1); e.preventDefault(); } if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); } });
  // drag with the mouse, let go and it keeps rolling
  let down = null, v = 0;
  rail.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0) { down = { x: e.clientX, s: rail.scrollLeft }; v = 0; } });
  addEventListener("pointermove", (e) => { if (!down) return; const to = down.s - (e.clientX - down.x); if (Math.abs(e.clientX - down.x) > 4) rail.classList.add("drag"); v = to - rail.scrollLeft; rail.scrollLeft = to; });
  addEventListener("pointerup", () => { if (!down) return; down = null; const go = rail.scrollLeft + v * 14; if (Math.abs(v) > 2 && !calm) animate(rail.scrollLeft, go, { duration: 0.7, ease: "easeOut", onUpdate: (x) => (rail.scrollLeft = x), onComplete: () => rail.classList.remove("drag") }); else rail.classList.remove("drag"); });
  return { roll: () => step(1) };
}
