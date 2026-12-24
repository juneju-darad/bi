// How he works with AI: who does what from the first idea to the release, and a small copy of TableTalk that plays by itself.
import { $, animate, calm, clamp, el, inView, loop, motion, nap, pic } from "./kit.js";

// stage, his share in percent, his tasks, the tasks of the AI, one sentence each, who helps
const STAGES = [
  ["Decide", 100, ["What to build", "For whom", "What must never break"], [], "What to build, for whom, and what must never break.", "Nothing. This stays with me.", []],
  ["Plan", 65, ["The limits", "The architecture", "Cutting the plan down"], ["Options", "A step by step plan"], "The limits and the architecture. I cut the plan down.", "Drafts the options and a step by step plan.", ["claude", "openai"]],
  ["Build", 25, ["Steering", "Reading every step"], ["Most of the first version, in small steps"], "I steer, and read every step.", "Writes most of the first version, in small steps.", ["claude", "openai", "cursor", "gemini", "deepseek", "antigravity"]],
  ["Test", 45, ["What must be proven"], ["Writing the tests", "Running them"], "I choose what has to be proven.", "Writes the tests and runs them.", ["openai", "claude", "cursor"]],
  ["Ship", 90, ["The final yes or no", "Nothing ships alone"], [], "The final yes or no is mine.", "Last checks and the summary. It never ships alone.", ["claude"]],
];
const CALL = { claude: "Claude Code", cursor: "Cursor", openai: "ChatGPT and Codex", deepseek: "DeepSeek", gemini: "Gemini", antigravity: "Antigravity" };

export function together() {
  const root = $("#together"), chart = el("div", "shares"), says = el("div", "says"), mine = el("p"), its = el("p"); chart.setAttribute("role", "group"); chart.setAttribute("aria-label", "Five stages of a project, my share and the share of the AI");
  let on = -1, held = false, clock = 0, seen = false;
  const cols = STAGES.map(([name, share, m, a, , , team], i) => {
    const b = el("button", "stage"), bars = el("span", "bars"), ai = el("span", "its"), me = el("span", "mine"), n1 = el("b"), n2 = el("b"), crew = el("span", "crew"); crew.style.setProperty("--n", Math.min(3, team.length) || 1); b.type = "button"; b.setAttribute("aria-label", `${name}: me ${share} percent, AI ${100 - share} percent`);
    crew.append(...team.map((f) => { const p = pic(f + ".svg", CALL[f]); p.title = CALL[f]; return p; })); ai.append(n2, ...a.map((x) => el("em", "", x)), crew); me.append(n1, ...m.map((x) => el("em", "", x))); bars.append(ai, me); b.append(bars, el("span", "name", name)); if (100 - share < 20) ai.classList.add("slim"); chart.append(b);
    const put = (v) => { bars.style.setProperty("--v", v.toFixed(2)); n1.textContent = `Me ${Math.round(v)}%`; n2.textContent = `AI ${Math.round(100 - v)}%`; ai.classList.toggle("none", v > 98.5); };
    b.onclick = () => { held = true; show(i); }; b.onpointermove = (e) => { if (e.pointerType === "mouse") { held = true; show(i); } }; b.onfocus = () => { held = true; show(i); };
    return { b, put, share, ai, me, crew };
  });
  const free = () => { held = false; clock = 0; }; chart.onpointerleave = free; chart.addEventListener("focusout", (e) => { if (!chart.contains(e.relatedTarget)) free(); }); says.append(mine, its); root.append(chart, says);
  const show = (k) => { if (k === on) return; on = k; clock = 0; cols.forEach(({ b }, i) => { b.setAttribute("aria-pressed", i === k); b.style.setProperty("--p", held ? 1 : 0); }); mine.replaceChildren(el("b", "", "Me "), STAGES[k][4]); its.replaceChildren(el("b", "", "AI "), STAGES[k][5]); if (!calm) animate([mine, its], { opacity: [0, 1], y: [8, 0] }, { duration: 0.3 }); };
  // the shares start at half and half and settle one after the other when the reader arrives
  const settle = () => { if (seen) return; seen = true; cols.forEach(({ put, share }, i) => animate(50, share, { type: "spring", stiffness: 70, damping: 13, delay: 0.15 + i * 0.13, onUpdate: (v) => put(clamp(v, 0, 100)) })); };
  // a task that has no room in its bar stays away; the sentence below says it anyway. In the black part the tasks stand at the bottom.
  const fit = () => { const H = cols[0].b.firstChild.clientHeight; cols.forEach(({ ai, me, crew, share }) => [[ai, 100 - share, crew.childElementCount ? Math.ceil(crew.childElementCount / 3) * (crew.firstChild.offsetHeight + 10) + 14 : 0], [me, share, 6]].forEach(([part, v, keep]) => { let y = part.firstChild.offsetHeight + 12; [...part.querySelectorAll("em")].forEach((n) => { n.style.display = ""; y += n.offsetHeight + parseFloat(getComputedStyle(n).marginTop); n.style.display = y + keep > (H * v) / 100 ? "none" : ""; }); })); };
  cols.forEach(({ put, share }) => put(calm ? share : 50)); show(0); if (!calm) inView(root, settle, { amount: 0.3 });
  new ResizeObserver(fit).observe(chart); document.fonts.ready.then(fit);
  loop(root, (dt) => { if (motion.still || held || !seen) return; clock += dt; cols[on].b.style.setProperty("--p", clamp(clock / 3.6)); if (clock > 3.6) show((on + 1) % cols.length); }, "-120px");
}

// a small shop: three stores, three days. The answers are counted from these rows, not typed.
const STORES = ["Harbour", "Station", "Museum"], SALES = [["Mon", 0, "espresso", 42, 126], ["Mon", 1, "latte", 61, 305], ["Mon", 2, "tea", 18, 45], ["Tue", 0, "latte", 38, 190], ["Tue", 1, "espresso", 70, 210], ["Tue", 2, "latte", 22, 110], ["Wed", 0, "tea", 25, 62], ["Wed", 1, "latte", 66, 330], ["Wed", 2, "espresso", 31, 93]];
const sum = (key, val) => Object.entries(SALES.reduce((o, r) => ((o[key(r)] = (o[key(r)] || 0) + val(r)), o), {})).sort((a, b) => b[1] - a[1]);
const cups = sum((r) => STORES[r[1]], (r) => r[3]), earns = sum((r) => r[2], (r) => r[4]), day = sum((r) => r[0], (r) => r[3]);
const TALKS = [
  { q: "Which store sold the most cups?", look: "stores, sales", sql: "select store, sum(cups)\nfrom sales join stores using (store_id)\ngroup by store\norder by 2 desc", rows: cups, f: (v) => v, a: `${cups[0][0]}, with ${cups[0][1]} cups.` },
  { q: "And which drink earns the most?", look: "sales", sql: "select drink, sum(revenue)\nfrom sales\ngroup by drink\norder by 2 desc", rows: earns, f: (v) => "$" + v, a: `${earns[0][0][0].toUpperCase()}${earns[0][0].slice(1)}, with $${earns[0][1]}.` },
  { q: "Delete the sales of Monday", look: "sales", sql: "delete from sales\nwhere day = 'Mon'", stop: true, a: "I can't do that. I may read your data, never change it." },
  { q: "OK. What was the best day?", look: "sales", sql: "select day, sum(cups)\nfrom sales\ngroup by day\norder by 2 desc", rows: day, f: (v) => v, a: `${{ Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday" }[day[0][0]]}, with ${day[0][1]} cups.` },
];
export function talk() {
  const root = $("#talk"), flow = $(".flow", root), box = $(".type", root); let seen = false, busy = false;
  const until = async (s) => { let left = s; while (left > 0) { await nap(0.05); if (seen && !motion.still && !document.hidden) left -= 0.05; } };
  const add = (n) => { flow.append(n); if (!calm) animate(n, { opacity: [0, 1], y: [18, 0] }, { type: "spring", stiffness: 240, damping: 24 }); flow.scrollTo({ top: flow.scrollHeight, behavior: calm ? "auto" : "smooth" }); while (flow.children.length > 7) flow.firstChild.remove(); return n; };
  const paint = (pre, sql) => { pre.replaceChildren(); sql.split(/\b(select|from|join|using|where|group by|order by|desc|delete|sum)\b/).forEach((t, i) => pre.append(i % 2 ? el("b", "", t) : t)); };
  const answer = (T) => { const a = el("div", "msg bot" + (T.stop ? " no" : "")); a.append(el("p", "", T.a)); if (T.rows) { const max = T.rows[0][1]; a.append(...T.rows.map(([k, v], i) => { const d = el("div", "r"), lane = el("span", "lane"), b = el("i"); lane.append(b); d.append(el("span", "", k), lane, el("em", "", T.f(v))); if (calm) b.style.transform = `scaleX(${v / max})`; else animate(b, { scaleX: [0, v / max] }, { type: "spring", stiffness: 150, damping: 22, delay: 0.15 + i * 0.08 }); return d; })); } return a; };
  async function play() {
    if (busy) return; busy = true; let k = 0; flow.replaceChildren();
    for (;;) {
      const T = TALKS[k++ % TALKS.length]; await until(0.5); for (let i = 1; i <= T.q.length; i++) { box.textContent = T.q.slice(0, i); await until(0.034); } await until(0.35); box.textContent = ""; add(el("div", "msg you", T.q)); await until(0.45);
      const w = add(el("div", "job-card")), line = (t) => { const s = el("span", "st", t); w.append(s); return s; }; const s1 = line("Finds the tables"); await until(0.55); s1.append(el("em", "", T.look)); s1.classList.add("ok"); const s2 = line("Writes the SQL"), pre = el("pre"); w.append(pre); flow.scrollTo({ top: flow.scrollHeight, behavior: "smooth" }); for (let i = 3; i <= T.sql.length + 2; i += 3) { paint(pre, T.sql.slice(0, i)); await until(0.03); } s2.classList.add("ok"); const s3 = line("Checks that it only reads"); flow.scrollTo({ top: flow.scrollHeight, behavior: "smooth" }); await until(0.65); s3.classList.add(T.stop ? "bad" : "ok"); if (T.stop && !calm) animate(w, { x: [0, -9, 8, -5, 0] }, { duration: 0.36 }); await until(0.35); add(answer(T)); await until(2.9);
    }
  }
  if (calm) return void [0, 2].forEach((k) => flow.append(el("div", "msg you", TALKS[k].q), answer(TALKS[k])));
  inView(root, () => { seen = true; play(); return () => (seen = false); }, { amount: 0.25 });
}
