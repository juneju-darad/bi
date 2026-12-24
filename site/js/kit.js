// Small things every part of the page uses.
export const { animate, scroll, inView, stagger, hover } = window.Motion;
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, q) => a + (b - a) * q;
export const smooth = (q) => (q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2);
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
export const motion = { still: calm }; // the pause button sets this
export const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
export const pic = (src, alt = "") => Object.assign(new Image(), { src: `logos/${src}`, alt, decoding: "async" });
const NS = "http://www.w3.org/2000/svg";
export const sv = (tag, a = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (text != null) n.textContent = text; return n; };
export const nap = (s) => new Promise((r) => setTimeout(r, s * 1000));
/** run fn(dt, t) on every frame while the node can be seen */
export function loop(node, fn, margin = "60px") {
  let seen = false, run = 0, last = 0, t = 0;
  const tick = (now) => { if (!seen || document.hidden) { run = 0; return; } const dt = clamp((now - last) / 1000, 0, 0.05); last = now; if (!motion.still) t += dt; fn(motion.still ? 0 : dt, t); run = requestAnimationFrame(tick); };
  const start = () => { if (seen && !run && !document.hidden) { last = performance.now(); run = requestAnimationFrame(tick); } };
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; start(); }, { rootMargin: margin }).observe(node); document.addEventListener("visibilitychange", start);
  return { get seen() { return seen; } };
}
