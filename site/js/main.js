import { $, $$, animate, calm, clamp, motion, nap } from "./kit.js";
import { map } from "./map.js";
import { belt } from "./belt.js";
import { work, jobStop } from "./work.js";
import { build, buildStop, stepStop, waySteps } from "./build.js";
import { gallery } from "./gallery.js";
import { think, thinkStop, thinkSteps } from "./think.js";
import { together, talk } from "./ai.js";
import { Dots, blank, glyph, scene } from "./dots.js";
import { fmt } from "./dash.js";

const tip = $("#tip"), career = map(); belt(tip);
const D = await (await fetch("data.json")).json(), S = D.story;
// numbers in the text come from the data
const words = { young: S.young, wrong: fmt.pct(S.rate_with_young), rate: fmt.pct(S.rate), jobs: fmt.int(S.jobs), wtype: S.worst.type, wregion: S.worst.region, wok: S.worst.covered, wall: S.worst.jobs };
$$("[data-s]").forEach((n) => (n.textContent = words[n.dataset.s]));

const jobs = work(), layers = build(D, tip), rail = gallery($("#rail"), $("#who"), $("#prev"), $("#next"), calm), story = think(D); together(); talk();

// ------------------------------------------------------------------ the last picture: a question becomes an answer
{
  const n = 420, dots = new Dots(n); let L = [], T = null, clock = 0, k = 0;
  const lay = (g) => { const o = blank(n); for (let i = 0; i < n; i++) { const [x, y] = g.pts[Math.floor((i / n) * g.pts.length)]; o.x[i] = x; o.y[i] = y; o.r[i] = g.step * 0.4; } return o; };
  const s = scene($("#end-dots"), (s, dt) => { if (T) { T.p += dt / 1.5; dots.mix(L[T.a], L[T.b], Math.min(1, T.p), 0.8); if (T.p >= 1) { dots.put(L[T.b]); T = null; } } else if (!motion.still) { clock += dt; if (clock > 2.6) { clock = 0; T = { a: k, b: 1 - k, p: 0 }; k = 1 - k; } } dots.draw(s.g); }, (s) => { L = ["?", "!"].map((ch) => lay(glyph(ch, s.w, s.h, n))); T = null; dots.put(L[k]); });
  document.fonts.ready.then(() => s.fit());
}

// ------------------------------------------------------------------ easy scrolling: the bar, one button for the next step, the one-minute tour
let riding = null;
function glide(y, opt) { riding?.stop(); const to = clamp(y, 0, document.documentElement.scrollHeight - innerHeight); if (calm) { scrollTo(0, to); return Promise.resolve(); } return new Promise((r) => { riding = animate(scrollY, to, { type: "spring", stiffness: 62, damping: 18, restDelta: 0.5, ...opt, onUpdate: (v) => scrollTo(0, v), onComplete: r }); }); }
const parts = $$("section[id]").filter((s) => s.id !== "kit"), topOf = (s) => scrollY + s.getBoundingClientRect().top - (s.id === "top" ? 60 : 56);
const doorOf = (s) => (s.id === "work" ? jobStop(0) : s.id === "build" ? buildStop(0) : topOf(s));
$$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => { const s = $(a.getAttribute("href")); if (!s) return; e.preventDefault(); try { history.replaceState(null, "", a.getAttribute("href")); } catch { /* a sandboxed frame may refuse */ } glide(doorOf(s)); }));
jobs.box.addEventListener("pick", (e) => glide(jobStop(e.detail))); layers.steps.forEach((b, i) => (b.onclick = () => glide(buildStop(i)))); $("#frame").addEventListener("step", (e) => glide(stepStop(e.detail))); story.ticks.forEach((b, i) => (b.onclick = () => glide(thinkStop(i))));
{
  // stops inside a section that stays on the screen
  const inner = { work: ["Next company", () => [0, 1, 2, 3].map(jobStop)], build: [(y) => (y > buildStop(1) + 2 && y < buildStop(2) - 2 ? "Next step" : "Next layer"), () => [buildStop(0), ...Array.from({ length: waySteps }, (_, i) => stepStop(i)), buildStop(2)]], thinking: ["Next step", () => Array.from({ length: thinkSteps }, (_, i) => thinkStop(i))], ai: ["AI for others", () => { const b = $("#talk").parentElement.getBoundingClientRect(), t = $("#together").getBoundingClientRect(); return b.top > t.bottom ? [scrollY + b.top - 76] : []; }] };
  const nav = $(".bar nav"), inkBar = $("i", nav), links = $$("a", nav), hop = $("#hop"); let at = null, run = null, geo = { x: 0, w: 0 }, idle;
  const coming = () => { const g = inner[at?.id]; return g ? g[1]().find((y) => y > scrollY + 12) : undefined; }, word = (id, y) => (typeof inner[id][0] === "function" ? inner[id][0](y) : inner[id][0]);
  const see = () => {
    const mid = innerHeight * 0.45; let cur = parts[0]; for (const s of parts) if (s.getBoundingClientRect().top <= mid) cur = s; document.documentElement.style.setProperty("--ruled", scrollY > 8 ? 1 : 0); const moved = cur !== at; at = cur;
    const tour = hop.classList.contains("tour"); hop.hidden = cur.id === "contact" && !tour; if (!tour) { const y = coming(); $("span", hop).textContent = y !== undefined ? word(cur.id, y) : cur.dataset.next || "Contact"; } if (!moved) return;
    const id = cur.id === "quicksight" ? "build" : cur.id, l = links.find((a) => a.hash === "#" + id); links.forEach((a) => a.toggleAttribute("aria-current", a === l));
    if (l && l.offsetWidth) { const a = { ...geo }, b = { x: l.offsetLeft, w: l.offsetWidth }; if (!a.w) a.x = b.x; run?.stop(); inkBar.style.opacity = 1; const put = (q) => { geo = { x: a.x + (b.x - a.x) * q, w: a.w + (b.w - a.w) * q }; inkBar.style.transform = `translateX(${geo.x}px) scaleX(${Math.max(0, geo.w)})`; }; if (calm) put(1); else run = animate(0, 1, { type: "spring", stiffness: 260, damping: 28, onUpdate: put }); } else inkBar.style.opacity = 0;
  };
  addEventListener("scroll", () => { see(); hop.classList.add("away"); clearTimeout(idle); idle = setTimeout(() => hop.classList.remove("away"), 260); }, { passive: true }); addEventListener("resize", () => { at = null; see(); }); see();
  hop.onclick = () => { if (hop.dataset.skip) return void delete hop.dataset.skip; const y = coming(); if (y !== undefined) return glide(y); const next = parts[parts.indexOf(at) + 1]; if (next) glide(doorOf(next)); };
}
{
  const b = $("#tour"), word = $("span", b), hop = $("#hop"), LONG = 60; let on = 0, clock = 0; const rest = word.textContent;
  const stop = () => { if (!on) return; on = 0; riding?.stop(); clearInterval(clock); word.textContent = rest; b.classList.remove("on"); hop.classList.remove("tour"); career.hold(false); dispatchEvent(new Event("resize")); };
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => addEventListener(t, (e) => { if (!on || b.contains(e.target)) return; if (t === "pointerdown" && hop.contains(e.target)) hop.dataset.skip = 1; stop(); }, { passive: true }));
  b.onclick = async () => {
    if (on) return stop(); const me = (on = Date.now()), ok = () => on === me; word.textContent = "Stop"; b.classList.add("on"); hop.classList.add("tour"); const tell = () => ($("span", hop).textContent = `Stop, ${Math.max(0, Math.round(LONG - (Date.now() - me) / 1000))} seconds left`); tell(); clock = setInterval(tell, 250);
    const ride = (y, d = 1.2, ease = "easeInOut") => glide(y, { type: "tween", duration: d, ease }), who = (k, s) => () => { career.hold(true); career.show(k); return nap(s); };
    const plan = [who(0, 1.4), who(1, 1.7), who(2, 1.7), who(3, 1.4), who(4, 1.4), ...[0, 1, 2, 3].flatMap((k) => [() => ride(jobStop(k), k ? 0.6 : 1.1), () => nap([4.4, 3.2, 1.8, 1.8][k])]), () => ride(buildStop(0), 1.1), () => nap(1.4), () => ride(buildStop(1), 1.8), () => nap(0.6), () => ride(stepStop(waySteps - 1), 2.2, "linear"), () => nap(0.4), () => ride(buildStop(2), 2), () => nap(3), () => ride(topOf($("#quicksight"))), () => nap(0.8), () => { rail.roll(); return nap(1.8); }, () => ride(topOf($("#ai")), 1.1), () => nap(5.2), () => ride(thinkStop(0), 1.1), () => nap(0.6), () => ride(thinkStop(thinkSteps - 1), 10.5, "linear"), () => nap(0.6), () => ride(document.documentElement.scrollHeight, 1.4), () => nap(0.6)];
    for (const step of plan) { await step(); if (!ok()) return; } stop();
  };
}
// "Email me" opens the mail program and also keeps the address on the clipboard, for people who write in the browser
$("#mail").addEventListener("click", async (e) => { const t = $("span", e.currentTarget); try { await navigator.clipboard.writeText("m.juneju.darad@gmail.com"); t.textContent = "Address copied"; setTimeout(() => (t.textContent = "Email me"), 2400); } catch { /* the mail program opens anyway */ } });
