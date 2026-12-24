// From a question to a decision, told by the same dots. One dot is one job of the sample company.
import { $, $$, calm, clamp, el, scroll } from "./kit.js";
import { Dots, INK, MISS, RING, blank, block, heap, scene } from "./dots.js";

export let thinkStop = () => 0; export const thinkSteps = 6;
export function think(D) {
  const S = D.story, J = D.dots, N = J.ok.length, all = Array.from({ length: N }, (_, i) => i), old = all.filter((i) => J.old[i]), young = all.filter((i) => !J.old[i]);
  const okFirst = (l) => [...l.filter((i) => J.ok[i]), ...l.filter((i) => !J.ok[i])], ink = (i) => (J.ok[i] ? INK : MISS);
  const sec = $("#thinking"), art = $$("#steps article"), n = art.length, dots = new Dots(N); let L = [], want = 0, p = 0, idle = 0, step = -1;
  const no = old.filter((i) => !J.ok[i]), yes = old.filter((i) => J.ok[i]), tR = D.regions.indexOf(S.worst.region), tT = D.types.indexOf(S.worst.type), hot = okFirst(old.filter((i) => J.region[i] === tR && J.type[i] === tT)), isHot = new Set(hot), mixed = all.slice().sort((a, b) => ((a * 7919) % N) - ((b * 7919) % N));
  function build(w, h) {
    const m = Math.min(w, h), up = w < 620, l = [];
    { const o = blank(N); heap(o, mixed, w / 2, h / 2, m * 0.43, { ink: () => INK }); l.push(o); }
    const two = (y, x, extra) => { const o = blank(N), R = m * (up ? 0.3 : 0.315), st = R / Math.sqrt(y.length), r2 = st * Math.sqrt(x.length), cx = w * (up ? 0.33 : 0.37), bx = w * 0.85; heap(o, y, cx, h * 0.46, R, { ink: () => INK, step: st }); heap(o, x, bx, h * 0.34, r2, { ink: () => MISS, step: st }); o.labels.push({ text: "within a day", x: cx, y: h * 0.46 + R + 26, align: "center", size: 16, weight: 560 }, { text: "not", x: bx, y: h * 0.34 + r2 + 22, align: "center", size: 16, weight: 560 }); if (extra) { const r3 = heap(o, young, bx, h * 0.72, 0, { ink: () => RING, step: st }); o.labels.push({ text: "too new", x: bx, y: h * 0.72 + r3 + 22, align: "center", size: 16, weight: 560 }); } return o; };
    l.push(two([...yes, ...young.filter((i) => J.ok[i])], [...no, ...young.filter((i) => !J.ok[i])]), two(yes, no, true));
    const park = (o) => young.forEach((i, k) => { o.x[i] = w * 0.5 + (((k * 37) % 101) / 101 - 0.5) * w * 0.9; o.y[i] = h + 40; o.r[i] = 0; o.c[i] = RING; });
    { const o = blank(N), H = h * (up ? 0.86 : 0.74), W = Math.min(w * 0.94, H * 1.5); block(o, [...yes, ...no], (w - W) / 2, (h - H) / 2, W, H, { ink }); park(o); l.push(o); }
    const grid = () => { const o = blank(N), x0 = up ? 90 : 112, y0 = up ? 30 : 62, cw = (w - x0 - 6) / 6, ch = (h - y0 - (up ? 54 : 62)) / 6, most = Math.max(...D.regions.flatMap((_, r) => D.types.map((_, t) => old.filter((i) => J.region[i] === r && J.type[i] === t).length))); let st = 12; for (; st > 1; st *= 0.985) if (Math.ceil(most / Math.floor((ch - 12) / st)) * st <= cw - 10) break;
      D.regions.forEach((r, a) => { o.labels.push({ text: r, x: 0, y: y0 + ch * (a + 0.5), size: up ? 12 : 14, weight: 540 }); D.types.forEach((t, b) => { if (!a) o.labels.push({ text: up ? { Networking: "Net", Cabling: "Cable", "Security cameras": "Cams", "AV and signage": "AV", "Point of sale": "POS", "Desktop and printer": "Desk" }[t] : { "Security cameras": "Cameras", "AV and signage": "AV", "Desktop and printer": "Desktop" }[t] || t, x: x0 + cw * b, y: y0 - 18, size: up ? 11 : 14, weight: 540 }); const list = okFirst(old.filter((i) => J.region[i] === a && J.type[i] === b)); const e = block(o, list, x0 + cw * b, y0 + ch * a + 6, 0, 0, { step: st, rows: Math.floor((ch - 12) / st), ink }); if (a === tR && b === tT) o.labels.push({ text: Math.round((S.worst.covered / S.worst.jobs) * 100) + "%", x: e.right + 6, y: y0 + ch * (a + 0.5), size: up ? 13 : 17, weight: 700, color: "#e5402a" }); }); }); park(o); return o; };
    l.push(grid());
    { const o = grid(), wide = Math.ceil(hot.length / 5), st = Math.min((w * 0.76) / wide, h / 7.4), W = st * wide, H = st * 5; o.labels = [{ text: `${S.worst.type}, ${S.worst.region}`, x: w / 2, y: (h - H) / 2 - 24, align: "center", size: 18, weight: 620 }]; old.forEach((i) => { if (!isHot.has(i)) { o.r[i] = 0; o.x[i] = w / 2; o.y[i] = h / 2; } }); block(o, hot, (w - W) / 2, (h - H) / 2, 0, 0, { step: st, rows: 5, ink, size: 0.4 }); l.push(o); }
    return l;
  }
  const s = scene($("#think-dots"), (s, dt) => { p += (want - p) * (calm ? 1 : 1 - Math.exp(-dt * 7)); const i = Math.max(0, Math.min(n - 2, Math.floor(p))); dots.mix(L[i], L[i + 1], clamp((p - i - 0.34) / 0.5), 0.5); dots.draw(s.g); }, (s) => { L = build(s.w, s.h); });
  const ticks = $("#ticks"); art.forEach((a, i) => { const b = el("button"); b.type = "button"; b.setAttribute("aria-label", `Step ${i + 1}: ${$("h3", a).textContent}`); ticks.append(b); });
  thinkStop = (i) => scrollY + sec.getBoundingClientRect().top - 56 + ((sec.offsetHeight - innerHeight + 56) * i) / (n - 1);
  const say = (k) => { if (k === step) return; step = k; art.forEach((a, i) => { a.classList.toggle("on", i === k); a.classList.toggle("gone", i < k); a.setAttribute("aria-hidden", i !== k); }); };
  scroll((q) => { const at = q * (n - 1); want = calm ? Math.round(at) : at; clearTimeout(idle); idle = setTimeout(() => (want = Math.round(at)), 170); say(Math.round(at)); [...ticks.children].forEach((b, i) => b.style.setProperty("--p", clamp(at - i + 1))); if (calm) s.fit(); }, { target: sec, offset: ["start 56px", "end end"] });
  return { ticks: [...ticks.children] };
}
