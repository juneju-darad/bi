// From a question to a decision, told with pizzas. One dot is one pizza of a made-up shop, the same ones in every step.
import { $, $$, calm, clamp, el, scroll } from "./kit.js";
import { Dots, INK, MISS, PALE, RING, blank, block, heap, scene } from "./dots.js";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], HOURS = ["5 pm", "6 pm", "7 pm", "8 pm", "9 pm"], SOLD = 1000, LATE = 90, ROAD = 60, RUSH = [4, 2, 60, 24]; // Friday, 7 pm: 60 pizzas, 24 of them late
/** one week of the shop: 1,000 pizzas that arrived and 60 that are still on the road */
function week() {
  let seed = 20; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const day = [0.75, 0.8, 0.85, 1, 1.6, 1.55, 1.15], hour = [0.75, 1.15, 1.4, 1.1, 0.7], cells = day.flatMap((a, d) => hour.map((b, h) => ({ d, h, w: a * b, n: 0, late: 0 }))), rush = cells.find((c) => c.d === RUSH[0] && c.h === RUSH[1]), rest = cells.filter((c) => c !== rush);
  const share = (key, total, weight) => { const sum = rest.reduce((s, c) => s + weight(c), 0); let left = total; rest.forEach((c) => { c[key] = Math.floor((total * weight(c)) / sum); left -= c[key]; }); rest.slice().sort((a, b) => weight(b) - weight(a)).slice(0, left).forEach((c) => c[key]++); };
  rush.n = RUSH[2]; rush.late = RUSH[3]; share("n", SOLD - RUSH[2], (c) => c.w); share("late", LATE - RUSH[3], (c) => c.n * (0.4 + c.w * (0.5 + rnd())));
  const bell = () => (rnd() + rnd() + rnd() + rnd()) / 4, list = cells.flatMap((c) => Array.from({ length: c.n }, (_, i) => ({ d: c.d, h: c.h, ok: i >= c.late, min: i >= c.late ? Math.min(30, 12 + Math.floor(bell() * 21)) : Math.min(56, 31 + Math.floor(-Math.log(1 - rnd()) * 6)) })));
  return [...list, ...Array.from({ length: ROAD }, () => ({ road: 1 }))];
}

export let thinkStop = () => 0; export const thinkSteps = 6;
export function think() {
  const P = week(), N = P.length, all = P.map((_, i) => i), road = all.filter((i) => P[i].road), home = all.filter((i) => !P[i].road), yes = home.filter((i) => P[i].ok), no = home.filter((i) => !P[i].ok), hot = [...yes, ...no].filter((i) => P[i].d === RUSH[0] && P[i].h === RUSH[1]), isHot = new Set(hot), ink = (i) => (P[i].ok ? INK : MISS), mixed = all.slice().sort((a, b) => ((a * 7919) % N) - ((b * 7919) % N));
  const pct = (a, b) => Math.round((100 * a) / b) + "%", facts = { road: ROAD, wrong: pct(yes.length, N), rate: pct(yes.length, home.length), sold: home.length.toLocaleString("en-US"), hotok: hot.filter((i) => P[i].ok).length, hotall: hot.length }; $$("#thinking [data-s]").forEach((s) => (s.textContent = facts[s.dataset.s]));
  const sec = $("#thinking"), art = $$("#steps article"), n = art.length, dots = new Dots(N); let L = [], want = 0, p = 0, idle = 0, step = -1;
  function build(w, h) {
    const m = Math.min(w, h), up = w < 620, l = [], big = up ? 0 : Math.round(5 * clamp((m - 620) / 300)), text = (t, x, y, more = {}) => ({ text: t, x, y, align: "center", size: up ? 14 : 16 + big, weight: 560, ...more });
    // 1. a whole pizza in eight slices, one of them pulled out. Its pepperoni are late pizzas, nobody knows that yet
    { const o = blank(N), R = m * 0.41, cx = w * 0.48, cy = h * 0.51, top = no.filter((_, k) => k % 4 === 0).slice(0, 22), isTop = new Set(top), rim = Math.floor((2 * Math.PI * R) / (m * 0.0205)), body = mixed.filter((i) => !isTop.has(i)), edge = body.slice(0, rim), inner = body.slice(rim), st = (R * 0.93) / Math.sqrt(inner.length);
      const lay = (i, a, d, r, c) => { a = (a + 2 * Math.PI) % (2 * Math.PI); const k = Math.floor(a / (Math.PI / 4)), mid = (k + 0.5) * (Math.PI / 4), out = m * (k === 7 ? 0.1 : 0.013); o.x[i] = cx + Math.cos(a) * d + Math.cos(mid) * out; o.y[i] = cy + Math.sin(a) * d + Math.sin(mid) * out; o.r[i] = r; o.c[i] = c; };
      edge.forEach((i, k) => lay(i, (k / rim) * 2 * Math.PI, R, m * 0.0098, INK)); inner.forEach((i, k) => lay(i, k * 2.399963, st * Math.sqrt(k + 0.5) * 1.0, st * 0.62, INK));
      top.forEach((i, k) => { const s = k % 8, ring = Math.floor(k / 8); lay(i, (s + [0.5, 0.26, 0.74][ring]) * (Math.PI / 4), R * [0.44, 0.74, 0.76][ring], m * 0.027, MISS); }); l.push(o); }
    // 2 and 3. minutes from the order to the door, with the line at 30
    const hist = (out) => { const o = blank(N), x0 = w * 0.03, bw = (w * 0.94) / 46, X = (min) => x0 + (min - 11) * bw, most = Math.max(...Array.from({ length: 46 }, (_, k) => home.filter((i) => P[i].min === k + 11).length)), cols = 2, st = Math.min((bw * 0.94) / cols, (h * (up ? 0.62 : 0.58)) / Math.ceil(most / cols)), base = h * (up ? 0.84 : 0.8), seen = {};
      home.forEach((i) => { const b = P[i].min, k = (seen[b] = (seen[b] ?? -1) + 1); o.x[i] = X(b) + bw / 2 + ((k % cols) - (cols - 1) / 2) * st; o.y[i] = base - st * (Math.floor(k / cols) + 0.5); o.r[i] = st * 0.4; o.c[i] = ink(i); });
      const tail = Math.max(...Array.from({ length: 26 }, (_, k) => seen[k + 32] || 0)) + 1, line = X(31), high = base - st * Math.ceil(most / cols); o.labels.push({ line: [line, high - 34, base + 8] }, text("30 minutes", line, high - 48, { weight: 640 }), text("on time", X(18), high - 14), text("late", X(37), base - st * Math.ceil(tail / cols) - 26, { color: "#e5402a" }), ...[20, 40, 50].map((t) => text(up ? t : t + " min", X(t) + bw / 2, base + 22 + big, { size: 14 + big, color: "#8f8f8f", weight: 500 })));
      road.forEach((i, k) => { o.x[i] = w + 30; o.y[i] = h * 0.3; o.c[i] = RING; o.r[i] = 0; }); if (out) { const cx = w * 0.79, cy = h * 0.27, r = heap(o, road, cx, cy, 0, { ink: () => RING, step: Math.max(7, st * 1.25) }); o.labels.push(text("still on the road", cx, cy + r + 24)); } return o; };
    l.push(hist(false), hist(true));
    const park = (o) => road.forEach((i, k) => { o.x[i] = w + 30; o.y[i] = h * 0.3; o.r[i] = 0; o.c[i] = RING; });
    // 4. all of them in one block
    { const o = blank(N), H = h * (up ? 0.86 : 0.74), W = Math.min(w * 0.94, H * 1.5); block(o, [...yes, ...no], (w - W) / 2, (h - H) / 2, W, H, { ink }); park(o); l.push(o); }
    // 5. by day and hour
    const grid = () => { const o = blank(N), x0 = up ? 44 : 62 + big * 4, y0 = up ? 30 : 58, cw = (w - x0) / 7, ch = (h - y0 - (up ? 46 : 70)) / 5; let st = 20; for (; st > 1; st *= 0.985) if (Math.ceil(RUSH[2] / Math.floor((ch - 14) / st)) * st <= cw - (up ? 5 : 16)) break;
      HOURS.forEach((t, b) => o.labels.push({ text: t, x: 0, y: y0 + ch * (b + 0.5) - 4, size: up ? 12 : 14 + big, weight: 540 }));
      DAYS.forEach((t, a) => { o.labels.push({ text: t, x: x0 + cw * a, y: y0 - 18, size: up ? 12 : 15 + big, weight: a === RUSH[0] ? 680 : 540 }); HOURS.forEach((_, b) => { const e = block(o, [...yes, ...no].filter((i) => P[i].d === a && P[i].h === b), x0 + cw * a, y0 + ch * b + 4, 0, 0, { step: st, rows: Math.floor((ch - 14) / st), ink: (i) => (P[i].ok ? (isHot.has(i) ? INK : PALE) : MISS) }); if (a === RUSH[0] && b === RUSH[1]) o.labels.push({ box: [x0 + cw * a - 7, y0 + ch * b - 4, e.right - x0 - cw * a + 14, Math.floor((ch - 14) / st) * st + 15] }); }); }); park(o); return o; };
    l.push(grid());
    // 6. Friday at 7, close up
    { const o = grid(), wide = up ? 10 : 10, high = Math.ceil(hot.length / wide), st = Math.min((w * 0.9) / wide, h / 8.2), W = st * wide, H = st * high; o.labels = [{ text: "Friday, 7 to 8 pm", x: w / 2, y: (h - H) / 2 - 26, align: "center", size: 18 + big, weight: 620 }]; home.forEach((i) => { if (!isHot.has(i)) { o.r[i] = 0; o.x[i] = w / 2; o.y[i] = h / 2; } }); hot.forEach((i, k) => { o.x[i] = (w - W) / 2 + st * ((k % wide) + 0.5); o.y[i] = (h - H) / 2 + st * (Math.floor(k / wide) + 0.5); o.r[i] = st * 0.42; o.c[i] = ink(i); }); l.push(o); }
    return l;
  }
  // close up every dot shows that it is a pizza, one slice pulled out like in the first picture
  const slices = (g) => {
    const a = clamp((p - 4.55) / 0.35), T = Math.PI / 3; if (!a) return; g.globalAlpha = a;
    for (const i of hot) {
      const r = dots.r[i], x = dots.x[i], y = dots.y[i], dx = Math.cos(-T / 2) * r * 0.24, dy = Math.sin(-T / 2) * r * 0.24; if (r < 7) continue;
      const wedge = (cx, cy, big) => { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, big, -T, 0); g.closePath(); g.fill(); };
      g.fillStyle = "#fff"; wedge(x, y, r * 1.05); g.fillStyle = P[i].ok ? "#000" : "#e5402a"; wedge(x + dx, y + dy, r);
      g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = Math.max(1, r * 0.07); g.beginPath(); for (let k = 1; k < 5; k++) { g.moveTo(x, y); g.lineTo(x + Math.cos(k * T) * r, y + Math.sin(k * T) * r); } g.stroke();
      g.beginPath(); for (let k = 0; k < 6; k++) { const t = (k - 0.5) * T, q = r * (k % 2 ? 0.68 : 0.58), u = x + Math.cos(t) * q + (k ? 0 : dx), v = y + Math.sin(t) * q + (k ? 0 : dy), z = r * 0.115; g.moveTo(u + z, v); g.arc(u, v, z, 0, 6.2832); } g.fill();
    }
    g.globalAlpha = 1;
  };
  const s = scene($("#think-dots"), (s, dt) => { p += (want - p) * (calm ? 1 : 1 - Math.exp(-dt * 7)); const i = Math.max(0, Math.min(n - 2, Math.floor(p))); dots.mix(L[i], L[i + 1], clamp((p - i - 0.34) / 0.5), 0.5); dots.draw(s.g); slices(s.g); }, (s) => { L = build(s.w, s.h); });
  const ticks = $("#ticks"); art.forEach((a, i) => { const b = el("button"); b.type = "button"; b.setAttribute("aria-label", `Step ${i + 1}: ${$("h3", a).textContent}`); ticks.append(b); });
  thinkStop = (i) => scrollY + sec.getBoundingClientRect().top - 56 + ((sec.offsetHeight - innerHeight + 56) * i) / (n - 1);
  const say = (k) => { if (k === step) return; step = k; art.forEach((a, i) => { a.classList.toggle("on", i === k); a.classList.toggle("gone", i < k); a.setAttribute("aria-hidden", i !== k); }); };
  scroll((q) => { const at = q * (n - 1); want = calm ? Math.round(at) : at; clearTimeout(idle); idle = setTimeout(() => (want = Math.round(at)), 170); say(Math.round(at)); [...ticks.children].forEach((b, i) => b.style.setProperty("--p", clamp(at - i + 1))); if (calm) s.fit(); }, { target: sec, offset: ["start 56px", "end end"] });
  return { ticks: [...ticks.children] };
}
