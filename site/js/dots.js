// Dots that are counted: one dot is one thing. A layout says where each dot stands, how big it is and which ink it wears.
export const INK = 0, MISS = 1, PALE = 2, RING = 3;
export const inks = ["#000", "#e5402a", "#d0d0d0", "ring"];
const ease = (q) => (q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const blank = (n) => ({ x: new Float32Array(n), y: new Float32Array(n), r: new Float32Array(n), c: new Uint8Array(n), labels: [] });

export class Dots {
  constructor(n) {
    this.n = n;
    Object.assign(this, blank(n));
    this.wait = Float32Array.from({ length: n }, Math.random);
    this.bow = Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
    this.fade = [];
  }
  put(l) { this.x.set(l.x); this.y.set(l.y); this.r.set(l.r); this.c.set(l.c); this.fade = [[l.labels, 1]]; }
  copy() { return { x: this.x.slice(), y: this.y.slice(), r: this.r.slice(), c: this.c.slice(), labels: this.fade.at(-1)?.[0] || [] }; }
  /** stand between two layouts; p runs from 0 to 1, each dot leaves at its own moment */
  mix(a, b, p, late = 0.5) {
    for (let i = 0; i < this.n; i++) {
      const q = ease(clamp(p * (1 + late) - late * this.wait[i])), dx = b.x[i] - a.x[i], dy = b.y[i] - a.y[i], s = Math.sin(Math.PI * q) * this.bow[i] * 0.16;
      this.x[i] = a.x[i] + dx * q - dy * s; this.y[i] = a.y[i] + dy * q + dx * s;
      this.r[i] = a.r[i] + (b.r[i] - a.r[i]) * q; this.c[i] = q > 0.55 ? b.c[i] : a.c[i];
    }
    this.fade = [[a.labels, clamp(1 - p * 3)], [b.labels, clamp(p * 3 - 2)]];
  }
  draw(g) {
    for (let k = 0; k < inks.length; k++) {
      g.beginPath(); let any = false;
      for (let i = 0; i < this.n; i++) if (this.c[i] === k && this.r[i] > 0.05) { const r = this.r[i]; g.moveTo(this.x[i] + r, this.y[i]); g.arc(this.x[i], this.y[i], r, 0, 6.2832); any = true; }
      if (!any) continue;
      if (inks[k] === "ring") { g.lineWidth = 1.1; g.strokeStyle = "#777"; g.stroke(); } else { g.fillStyle = inks[k]; g.fill(); }
    }
    for (const [list, a] of this.fade) if (a > 0) for (const t of list) {
      if (t.box) { g.globalAlpha = a; g.strokeStyle = "#000"; g.lineWidth = 1.5; g.beginPath(); g.roundRect(...t.box, 9); g.stroke(); continue; } // a frame around one group: [x, y, width, height]
      if (t.line) { g.globalAlpha = a; g.fillStyle = "#000"; g.fillRect(t.line[0] - 0.75, t.line[1], 1.5, t.line[2] - t.line[1]); continue; } // an upright line: [x, top, bottom]
      g.globalAlpha = a; g.fillStyle = t.color || "#000"; g.textAlign = t.align || "left"; g.textBaseline = t.base || "middle";
      g.font = `${t.weight || 500} ${t.size || 14}px "Mona Sans", sans-serif`; g.fillText(t.text, t.x, t.y);
    }
    g.globalAlpha = 1;
  }
}

/** a canvas that is sharp, knows its size and only runs while it can be seen */
export function scene(canvas, frame, resize) {
  const g = canvas.getContext("2d"), s = { w: 0, h: 0, seen: false, run: 0, g };
  const fit = () => {
    const b = { width: canvas.clientWidth, height: canvas.clientHeight }, k = Math.min(devicePixelRatio || 1, 2);
    if (!b.width || (s.w === b.width && s.h === b.height)) return;
    s.w = b.width; s.h = b.height; canvas.width = Math.round(s.w * k); canvas.height = Math.round(s.h * k); g.setTransform(k, 0, 0, k, 0, 0); resize(s);
    if (!s.run) { g.clearRect(0, 0, s.w, s.h); frame(s, 0, performance.now()); }
  };
  let last = 0;
  const tick = (t) => { if (!s.seen || document.hidden) { s.run = 0; return; } const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; g.clearRect(0, 0, s.w, s.h); frame(s, dt, t); s.run = requestAnimationFrame(tick); };
  const start = () => { if (s.seen && !s.run && !document.hidden) { last = performance.now(); s.run = requestAnimationFrame(tick); } };
  const look = new IntersectionObserver((e) => { s.seen = e.at(-1).isIntersecting; start(); }, { rootMargin: "80px" });
  const size = new ResizeObserver(fit);
  look.observe(canvas); size.observe(canvas); document.addEventListener("visibilitychange", start); fit();
  s.fit = () => { s.w = 0; fit(); };
  return s;
}

// ------------------------------------------------------------------ ways to stand

/** fill a rectangle column by column; gives back the step between dots */
export function block(out, order, x, y, w, h, { ink, rows, step, size = 0.37, up = false } = {}) {
  const n = order.length; let s = step || Math.sqrt((w * h) / n);
  if (!step) for (let k = 0; k < 400; k++) { const r = rows || Math.max(1, Math.floor(h / s)); if (Math.ceil(n / r) * s <= w && r * s <= h + 0.01) break; s *= 0.992; }
  const r = rows || Math.max(1, Math.floor(h / s));
  order.forEach((i, k) => { const col = Math.floor(k / r), row = k % r; out.x[i] = x + (col + 0.5) * s; out.y[i] = up ? y + h - (row + 0.5) * s : y + (row + 0.5) * s; out.r[i] = s * size; if (ink) out.c[i] = ink(i); });
  return { step: s, rows: r, right: x + Math.ceil(n / r) * s, height: r * s };
}
/** a loose round heap */
export function heap(out, order, cx, cy, R, { ink, size = 0.4, step } = {}) {
  const s = step || R / Math.sqrt(order.length);
  order.forEach((i, k) => { const a = k * 2.399963, d = s * Math.sqrt(k + 0.5); out.x[i] = cx + Math.cos(a) * d; out.y[i] = cy + Math.sin(a) * d; out.r[i] = s * size * 1.5; if (ink) out.c[i] = ink(i); });
  return s * Math.sqrt(order.length);
}
/** the places of a letter, sampled from the typeface itself */
export function glyph(ch, w, h, n) {
  const c = document.createElement("canvas"), k = 3, W = Math.round(w / k), H = Math.round(h / k); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true });
  g.font = `760 ${H * 1.22}px "Mona Sans", sans-serif`; g.textAlign = "center"; g.textBaseline = "alphabetic"; const m = g.measureText(ch); g.fillText(ch, W / 2, H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const d = g.getImageData(0, 0, W, H).data, on = (x, y) => d[(Math.min(H - 1, Math.round(y / k)) * W + Math.min(W - 1, Math.round(x / k))) * 4 + 3] > 120;
  let s = 30, pts = []; for (; s > 3; s *= 0.97) { pts = []; for (let y = s / 2; y < h; y += s) for (let x = s / 2; x < w; x += s) if (on(x, y)) pts.push([x, y]); if (pts.length >= n) break; }
  return { pts: pts.sort((a, b) => a[1] - b[1] || a[0] - b[0]), step: s };
}
