// One quiet row of the tools that count here, always moving, small on purpose. Pointing at one says where he used it.
import { $, $$, animate, calm, el, motion, pic } from "./kit.js";
import { tool } from "./tools.js";

const ROW = ["dbt", "redshift", "quicksight", "python", "airflow", "dms", "github", "kafka", "fivetran", "gcp", "s3", "postgresql", "tableau", "boomi", "spark", "docker", "langchain", "openai"];

export function belt(tip) {
  const root = $("#belt"), track = el("div", "track"), pause = $("#pause"); let run = null, tween = null;
  const item = (f, copy) => { const t = tool[f], b = el("button", "tool"); b.type = "button"; b.dataset.f = f; b.append(pic(t.light), el("span", "", t.name)); if (copy) { b.tabIndex = -1; b.setAttribute("aria-hidden", "true"); } return b; };
  track.append(...ROW.map((f) => item(f)), ...ROW.map((f) => item(f, true)), ...ROW.map((f) => item(f, true))); $(".belt-stage", root).append(track);
  const start = () => { const at = run ? run.time : 0; run?.stop(); const W = track.scrollWidth / 3; run = animate(track, { x: [0, -W] }, { duration: W / 26, ease: "linear", repeat: Infinity }); run.time = at; if (motion.still) run.speed = 0; };
  Promise.all([document.fonts.ready, ...$$("img", track).map((i) => i.decode().catch(() => {}))]).then(start);
  const pace = (v) => { tween?.stop(); tween = animate(run?.speed ?? 1, v, { duration: 0.4, onUpdate: (x) => run && (run.speed = x) }); };
  const say = (b) => { const r = b.getBoundingClientRect(); tip.textContent = tool[b.dataset.f].where; tip.hidden = false; const w = tip.offsetWidth; tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px, ${r.top - tip.offsetHeight - 6}px)`; }, hush = () => (tip.hidden = true);
  track.addEventListener("pointerover", (e) => { const b = e.target.closest(".tool"); if (!b) return; if (e.pointerType === "mouse" && !motion.still) pace(0); say(b); }); track.addEventListener("pointerleave", () => { hush(); if (!motion.still) pace(1); });
  track.addEventListener("focusin", (e) => { pace(0); say(e.target); }); track.addEventListener("focusout", () => { hush(); if (!motion.still) pace(1); }); addEventListener("scroll", hush, { passive: true });
  const set = () => { const t = motion.still ? "Play motion" : "Pause motion"; pause.setAttribute("aria-label", t); pause.title = t; pause.setAttribute("aria-pressed", motion.still); document.body.classList.toggle("still", motion.still); }; set();
  pause.onclick = () => { motion.still = !motion.still; set(); pace(motion.still ? 0 : 1); }; if (calm) pause.hidden = true;
}
