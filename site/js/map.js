// The whole career in one moving diagram. Every row is a pipeline he built. The four employers light up one after the other.
import { $, animate, calm, clamp, el, loop, motion, pic, sv } from "./kit.js";
import { tool } from "./tools.js";

// A = ArqentisTech, F = FundedNext, R = Robi, M = Markopolo.ai. A logo or a line lights up only for the employers where he used it.
// key: row, place along the row in percent, name, [logo, employers], employers, drawing instead of a logo
const N = {
  trades: [0, 6, "Live trades", [], "F", "pulse"], kafka: [0, 23, "Kafka", [["kafka", "F"]], "F"], s3: [0, 36.5, "Amazon S3", [["s3", "FA"]], "FA"],
  db: [1, 6, "Databases", [["mysql", "F"], ["postgresql", "F"]], "F"], dms: [1, 23, "AWS DMS", [["dms", "F"]], "F"], red: [1, 46.5, "Amazon Redshift", [["redshift", "FA"]], "FA"], dbt: [1, 60.5, "dbt, SQL", [["dbt", "FA"]], "FA"], quick: [1, 94, "QuickSight, Tableau", [["quicksight", "FA"], ["tableau", ""]], "FA"],
  files: [2, 6, "Files and APIs", [], "FA", "file"], flow: [2, 23, "Airflow", [["airflow", "FA"]], "FA"], team: [2, 94, "Business teams", [], "F", "people"],
  apps: [3, 6, "Business apps", [["intercom", "F"], ["meta", "F"], ["googleads", "F"]], "FA"], five: [3, 23, "Fivetran, Boomi", [["fivetran", "FA"], ["boomi", "A"]], "FA"],
  docs: [4, 6, "Documents", [], "A", "doc"], vec: [4, 42, "Qdrant", [["qdrant", "A"]], "A"], agent: [4, 60.5, "LangGraph, LangChain", [["langgraph", "A"], ["langchain", "FA"]], "FA"], llm: [4, 77.5, "OpenAI, Anthropic, Gemini", [["openai", "FA"], ["anthropic", "A"], ["gemini", "A"]], "FA"], assist: [4, 94, "AI assistants", [["fastapi", "FA"], ["react", "F"]], "FA"],
  web: [5, 6, "Web pages, posts", [], "M", "globe"], py: [5, 23, "Python, Selenium, Shell", [["python", "ARM"], ["selenium", "M"], ["bash", "R"]], "ARM"], nlp: [5, 51, "Hugging Face, GPT-3", [["huggingface", "M"], ["openai", "M"]], "M"], api: [5, 94, "Client dashboards", [["django", "M"]], "M"],
  tel: [6, 6, "Telecom records", [], "R", "tower"], had: [6, 42, "Hadoop, Hive, Oracle", [["hadoop", "R"], ["hive", "R"], ["oracle", "R"]], "R"], spark: [6, 60.5, "Spark", [["spark", "R"]], "R"], marts: [6, 94, "Data marts", [], "R", "table"],
};
// from-to, employers, how the line runs: "" along the row (with a bend at the given place when the rows differ), "turn" along and then across into the side, "drop" straight across
const E = [
  ["trades-kafka", "F"], ["kafka-s3", "F"], ["s3-red", "FA", "turn"], ["db-dms", "F"], ["dms-red", "F"], ["red-dbt", "FA"], ["dbt-quick", "FA"], ["dbt-team", "F", "", 87.8], ["files-flow", "FA"], ["flow-red", "FA", "turn"], ["apps-five", "FA"], ["five-red", "FA", "turn"],
  ["docs-py", "A", "", 14.5], ["web-py", "M"], ["tel-py", "R", "", 14.5], ["py-vec", "A", "", 31], ["py-nlp", "M"], ["py-had", "R", "", 31], ["vec-agent", "A"], ["dbt-agent", "F", "drop"], ["agent-llm", "FA"], ["llm-assist", "FA"], ["nlp-api", "M"], ["had-spark", "R"], ["spark-marts", "R"],
];
// logos without a line: what everything runs on, and what else he used. Place from-to on a wide screen, [rows from-to, percent from-to] on a narrow one
const MORE = [
  ["Runs on", 62.6, 87.6, [-0.3, 0.42, 61, 96], [["aws", "FA"], ["gcp", "A"], ["docker", "FA"], ["kubernetes", "A"], ["terraform", "A"], ["github", "FA"], ["actions", "FA"], ["jenkins", "A"]]],
  ["Also used", 62.6, 85.8, [2.4, 3.1, 64, 88], [["databricks", "A"], ["mlflow", "A"], ["redis", "A"], ["mongodb", "A"], ["bigquery", "A"], ["elasticsearch", "A"]]],
];
const HEADS = [["Data comes in", 6], ["I collect it", 23], ["I store it", 42], ["I model it", 60.5], ["People use it", 94]];
const STATES = [
  ["Everything", "", "Every row is a pipeline I have built. Point at a logo to see where.", 5],
  ["ArqentisTech", "A", "194 legal professionals ask cases and documents in plain English, on top of one clean warehouse.", 4],
  ["FundedNext", "F", "Live trades in seconds, one warehouse for every team, and an assistant that answers 30+ people.", 4],
  ["Robi", "R", "50 billion telecom records a day, more than 4.5 terabytes of ETL.", 3.6],
  ["Markopolo.ai", "M", "Public posts, scraped and read by language models, live in client dashboards.", 3.6],
];
const GLYPH = {
  pulse: "M2 14h6l3.500-9 5 17 3.500-8h6", file: "M6 3h10l5 5v17H6zM16 3v5h5M9.500 14h8M9.500 18.500h8", doc: "M5 3h12v18H5zM9 25h12V8M8.500 8h5M8.500 12h5M8.500 16h5", people: "M10 13a4.300 4.300 0 1 0 0-8.600 4.300 4.300 0 0 0 0 8.600zM2.500 24c0-5 3.200-8 7.500-8s7.500 3 7.500 8M18.500 13.300a3.600 3.600 0 1 0-1.700-6.800M20 16.300c3.500.5 5.500 3.400 5.500 7.700",
  globe: "M14 3a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM3 14h22M14 3c-7 6-7 16 0 22M14 3c7 6 7 16 0 22", tower: "M14 12v13M9.500 25l4.500-13 4.500 13M11 20.500h6M8.500 16a7.500 7.500 0 0 1 0-9M19.500 16a7.500 7.500 0 0 0 0-9M5 19a12.500 12.500 0 0 1 0-15M23 19a12.500 12.500 0 0 0 0-15", table: "M3 5h22v18H3zM3 11h22M3 17h22M11 5v18",
};

// on a narrow screen the rows become columns: the same places, spread so that two-line names fit
const DOWN = { 6: 0, 14.5: 12, 23: 18, 31: 26, 36.5: 35, 42: 38, 46.5: 46, 51: 51, 60.5: 59, 77.5: 77, 94: 100, 33: 28, 87: 88, 87.8: 91 };

/** a line through points with round corners */
const round = (P, r) => P.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const n = P[i + 1]; if (!n) return `L${x} ${y}`; const [a, b] = P[i - 1], d1 = Math.hypot(x - a, y - b), d2 = Math.hypot(n[0] - x, n[1] - y), q = Math.min(r, d1 / 2, d2 / 2); return `L${x - ((x - a) / (d1 || 1)) * q} ${y - ((y - b) / (d1 || 1)) * q}Q${x} ${y} ${x + ((n[0] - x) / (d2 || 1)) * q} ${y + ((n[1] - y) / (d2 || 1)) * q}`; }).join("");

export function map() {
  const root = $("#map"), note = $("#map-note"), tabs = $("#map-who"), svg = sv("svg", { "aria-hidden": "true" }), box = el("div", "ai-box"), nodes = {}, lines = [], logos = [], clusters = [], heads = [];
  root.append(box, svg);
  const logo = (f, who) => { const i = pic(tool[f].light, tool[f].name); i.dataset.who = who; i.dataset.f = f; logos.push(i); return i; };
  for (const k in N) { const [, , name, L, who, glyph] = N[k], n = el("div", "part" + (k === "py" ? " hub" : "")), ic = el("span", "ic"); if (glyph) { const s = sv("svg", { viewBox: "0 0 28 28" }); s.append(sv("path", { d: GLYPH[glyph] })); ic.append(s); } ic.append(...L.map(([f, w]) => logo(f, w))); n.append(ic, el("b", "", name)); n.dataset.who = who; root.append(n); nodes[k] = n; }
  for (const [title, , , , L] of MORE) { const c = el("div", "extra"), g = el("div"); g.append(...L.map(([f, w]) => logo(f, w))); c.append(el("span", "", title), g); root.append(c); clusters.push(c); }
  for (const [t] of HEADS) { const h = el("span", "head", t); root.append(h); heads.push(h); }
  for (const [e, who, how, bend] of E) { const g = sv("g"), p = ["edge", "hot", "run"].map((c) => sv("path", { class: c, ...(c === "hot" ? { pathLength: 100 } : {}) })), tip = sv("path", { class: "tip-arrow", d: "M-6 -4 L0 0 L-6 4" }); g.append(...p, tip); svg.append(g); lines.push({ e, who, how, bend, g, p, tip }); }

  let W = 0, H = 0, tall = false;
  function place() {
    W = root.clientWidth; H = root.clientHeight; if (!W || !H) return; tall = matchMedia("(max-width:1000px)").matches; root.classList.toggle("tall", tall);
    const across = tall ? W : H, gap = tall ? 5 : 13, text = tall ? 0 : 17, top = tall ? 0 : 24, room = across - top, ic = tall ? clamp((W / 7) * 0.32, 17, 34) : clamp(((room - 2 * gap) / 7) * 0.47, 19, 38), step = tall ? (W - 4 * gap) / 7 : (room - ic - text - 2 * gap) / 6;
    root.style.setProperty("--ic", ic.toFixed(1) + "px"); root.style.setProperty("--fs", (tall ? clamp(W / 52, 10.5, 13.5) : clamp(Math.min(ic * 0.47, W / 84), 12, 16)).toFixed(1) + "px"); root.style.setProperty("--lane", (tall ? step - 4 : W * 0.15).toFixed(0) + "px");
    const row = (i) => (tall ? step * (i + 0.5) : top + ic / 2 + step * i) + gap * (i > 3.6 ? 1 : 0) * (tall ? 2 : 1) + gap * (i > 5.6 ? 1 : 0) * (tall ? 2 : 1);
    const foot = tall ? 40 : 0, along = (p) => (tall ? ic / 2 + 2 + (DOWN[p] / 100) * (H - ic - foot) : (W * p) / 100), at = (r, p) => (tall ? [row(r), along(p)] : [along(p), row(r)]);
    for (const k in N) { const [x, y] = at(N[k][0], N[k][1]); nodes[k].style.left = x + "px"; nodes[k].style.top = y + "px"; }
    HEADS.forEach(([, p], i) => { heads[i].style.left = along(p) + "px"; });
    const [ax, ay] = at(4, 33), [bx, by] = at(5, 87), pad = tall ? step / 2 + gap * 0.6 : 0, put = (n, l, t, r, b) => Object.assign(n.style, { left: l + "px", top: t + "px", width: r - l + "px", height: b - t + "px" });
    const B = tall ? [ax - pad, ay, bx + pad, by] : [ax, ay - ic / 2 - gap + 2, bx, by + ic / 2 + text + gap - 6]; put(box, ...B);
    MORE.forEach(([, p1, p2, [r1, r2, d1, d2]], i) => {
      if (tall) return put(clusters[i], Math.max(0, row(r1) - (i ? 0 : step * 0.18)), (H * d1) / 100, row(r2) + (i ? step * 0.1 : 0), (H * d2) / 100);
      const x1 = along(p1), x2 = along(p2), n = MORE[0][4].length, full = along(MORE[0][2]) - x1, wide = (label) => Math.min(ic * 0.8, (full - label) / (n * 1.44)), above = row(1) - 17, room = above - top - 8;
      const up = full < 300 && wide(0) + 23 < room, s = wide(up ? 0 : 78), h = up ? s + 23 : s, below = row(1) + ic / 2 + text + 6, y = i ? (below + B[1] - 8 - h) / 2 : above - h; // the first stands on the line from dbt to QuickSight, the second in the middle under it
      clusters[i].classList.toggle("up", up); clusters[i].style.setProperty("--s", s.toFixed(1) + "px"); put(clusters[i], x1, y, x2, y + h);
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const spot = (k) => { const n = nodes[k], i = n.firstChild, x = parseFloat(n.style.left), y = parseFloat(n.style.top); return { x, y, w: i.offsetWidth / 2 + 8, t: ic / 2 + 6, b: n.offsetHeight - ic / 2 + 5 }; };
    for (const l of lines) {
      const [f, t] = l.e.split("-"), a = spot(f), z = spot(t); let P, ang;
      if (!tall) {
        if (l.how === "turn") { const down = z.y > a.y; P = [[a.x + a.w, a.y], [z.x, a.y], [z.x, down ? z.y - z.t : z.y + z.b]]; ang = down ? 90 : -90; }
        else if (l.how === "drop") { P = [[a.x, a.y + a.b], [z.x, z.y - z.t]]; ang = 90; }
        else if (Math.abs(a.y - z.y) < 2) { P = [[a.x + a.w, a.y], [z.x - z.w, z.y]]; ang = 0; } else { const m = along(l.bend); P = [[a.x + a.w, a.y], [m, a.y], [m, z.y], [z.x - z.w, z.y]]; ang = 0; }
      } else {
        if (l.how === "turn") { const right = z.x > a.x; P = [[a.x, a.y + a.b], [a.x, z.y], [right ? z.x - z.w : z.x + z.w, z.y]]; ang = right ? 0 : 180; }
        else if (l.how === "drop") { P = [[a.x + a.w, a.y], [z.x - z.w, z.y]]; ang = 0; }
        else if (Math.abs(a.x - z.x) < 2) { P = [[a.x, a.y + a.b], [z.x, z.y - z.t]]; ang = 90; } else { const m = along(l.bend); P = [[a.x, a.y + a.b], [a.x, m], [z.x, m], [z.x, z.y - z.t]]; ang = 90; }
      }
      const d = round(P, 10), end = P.at(-1); l.p.forEach((n) => n.setAttribute("d", d)); l.tip.setAttribute("transform", `translate(${end[0]} ${end[1]}) rotate(${ang})`);
    }
  }

  let cur = -1, clock = 0, held = false, over = false; const say = (b, t) => note.replaceChildren(...(b ? [el("b", "", b + " ")] : []), t);
  const pill = el("i"); tabs.append(pill); let seat = { x: 0, w: 0 }, slide = null;
  const buttons = STATES.map(([t], k) => { const b = el("button"); b.type = "button"; b.append(el("span", k ? "" : "long", t), ...(k ? [] : [el("span", "short", "All")])); b.onclick = () => { held = k > 0; show(k); }; tabs.append(b); return b; });
  const sit = (soft) => { const b = buttons[cur], to = { x: b.offsetLeft, w: b.offsetWidth }, from = { ...seat }; slide?.stop(); const put = (q) => { seat = { x: from.x + (to.x - from.x) * q, w: from.w + (to.w - from.w) * q }; pill.style.transform = `translateX(${seat.x}px)`; pill.style.width = seat.w + "px"; }; if (soft && !calm && from.w) slide = animate(0, 1, { type: "spring", stiffness: 300, damping: 30, onUpdate: put }); else put(1); };
  function show(k) {
    const [name, who, text] = STATES[k], has = (s) => !who || s.includes(who); cur = k; clock = 0; root.dataset.who = who; buttons.forEach((b, i) => b.setAttribute("aria-pressed", i === k)); pill.style.setProperty("--p", held || motion.still ? 1 : 0); sit(true);
    for (const k in nodes) nodes[k].classList.toggle("dim", !has(N[k][4])); logos.forEach((i) => i.classList.toggle("dim", !has(i.dataset.who))); clusters.forEach((c, i) => c.classList.toggle("dim", !!who && !MORE[i][4].some(([, w]) => w.includes(who))));
    for (const l of lines) { const on = !!who && l.who.includes(who); l.g.classList.toggle("on", on); l.g.classList.toggle("off", !!who && !on); if (on && !calm && !motion.still) animate(l.p[1], { strokeDashoffset: [100, 0] }, { duration: 0.42, delay: (N[l.e.split("-")[0]][1] / 94) * 0.95, ease: "easeInOut" }); }
    say(who ? name + "." : "", text);
  }
  root.addEventListener("pointerover", (e) => { const i = e.target.closest("img"); if (i) { over = true; const t = tool[i.dataset.f], gpt = i.dataset.f === "openai" && i.dataset.who === "M"; say(gpt ? "GPT-3." : t.name + ".", gpt ? "Ad copy in Bangla and search keywords, at Markopolo.ai." : t.where); } else if (over) { over = false; say(cur ? STATES[cur][0] + "." : "", STATES[cur][2]); } });
  root.addEventListener("pointerleave", () => { if (over) { over = false; say(cur ? STATES[cur][0] + "." : "", STATES[cur][2]); } });
  new ResizeObserver(() => { place(); if (cur >= 0) sit(); }).observe(root); document.fonts.ready.then(() => { place(); if (cur >= 0) sit(); }); Promise.all(logos.map((i) => i.decode().catch(() => {}))).then(place); place(); show(0);
  loop(root, (dt) => { if (motion.still || held || over) return; clock += dt; const long = STATES[cur][3]; pill.style.setProperty("--p", clamp(clock / long)); if (clock > long) show((cur + 1) % STATES.length); });
  return { show, hold: (v) => (held = v) };
}
