// Four employers on a timeline. The open one shows its best result as a small moving picture, what he did, and the tools with their names.
import { $, $$, animate, calm, clamp, el, mix, motion, pic, scroll, smooth, stagger } from "./kit.js";
import { scene } from "./dots.js";
import { rabbit, turtle } from "./animals.js";
import { DATES } from "./dates.js";
import { tool } from "./tools.js";

const DAY = 86400, opened = performance.now(), font = (g, w, s) => (g.font = `${w} ${s}px "Mona Sans",sans-serif`), cache = {};
const logo = (f) => (cache[f] ||= Object.assign(new Image(), { src: `logos/${f}` })), stamp = (g, f, x, y, s) => { const i = logo(f); if (i.complete && i.naturalWidth) { const k = s / Math.max(i.naturalWidth, i.naturalHeight); g.drawImage(i, x, y + (s - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k); } };
const lit = (g, a, fn) => { g.globalAlpha = clamp(a); fn(); g.globalAlpha = 1; };
const tick = (g, x, y, r, q) => { if (q <= 0) return; g.fillStyle = "#57c98f"; g.beginPath(); g.arc(x, y, r * Math.min(1, q * 1.25 - (q > 0.8 ? (q - 0.8) * 1.25 : 0)), 0, 7); g.fill(); g.strokeStyle = "#000"; g.lineWidth = r * 0.24; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(x - r * 0.4, y + r * 0.02); g.lineTo(x - r * 0.08, y + r * 0.34); g.lineTo(x + r * 0.44, y - r * 0.32); g.stroke(); };

/** FundedNext: the same report on the old database and on Redshift. The rabbit needs a third of the time, exactly. */
function race(g, w, h, t) {
  const fast = 1.75, slow = fast * 3, T = slow + 2.1, p = t % T, side = w > 430, left = side ? clamp(w * 0.23, 118, 176) : 0, lane = h / 2, room = lane - (side ? 5 : 20), k = clamp(room / 74, 0.4, 1.35), end = 62, x0 = left + 58 * k, x1 = w - end - 52 * k, Y = [lane - 3, h - 3];
  const qs = clamp((p - 0.5) / slow), lin = clamp((p - 0.5) / fast), qf = smooth(lin) * 0.35 + lin * 0.65, out = clamp((p - (T - 0.35)) / 0.35);
  Y.forEach((y, i) => {
    g.strokeStyle = "#3d3d3d"; g.lineWidth = 2; g.beginPath(); g.moveTo(left, y + 1.5); g.lineTo(w, y + 1.5); g.stroke(); g.textAlign = "left"; g.textBaseline = "middle";
    if (side) { const c = y - lane / 2 + 2; stamp(g, i ? "redshift.svg" : "postgresql.svg", 0, c - 13, 26); font(g, 450, 14); g.fillStyle = "#a8a8a8"; g.fillText(i ? "after" : "before", 36, c - 9); font(g, 600, 16); g.fillStyle = "#fff"; g.fillText(i ? "Redshift" : "PostgreSQL", 36, c + 9); }
    else { const c = y - lane + 11; stamp(g, i ? "redshift.svg" : "postgresql.svg", 0, c - 8, 16); font(g, 560, 14); g.fillStyle = i ? "#fff" : "#a8a8a8"; g.fillText(i ? "After: Redshift" : "Before: PostgreSQL", 22, c); }
  });
  const fx = w - end - 4; g.strokeStyle = "#6a6a6a"; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(fx, side ? 4 : 22); g.lineTo(fx, Y[1]); g.stroke(); g.setLineDash([]);
  lit(g, 1 - out, () => {
    turtle(g, mix(x0, x1, qs), Y[0], k, p < 0.5 || qs >= 1 ? 0 : (p * 1.15) % 1, qs >= 1 ? 1 : 0.6 + 0.4 * Math.sin(p * 1.4));
    const run = p > 0.5 && lin < 1, x = mix(x0, x1, qf); if (run) { g.lineCap = "round"; g.strokeStyle = "#fff"; for (let i = 0; i < 4; i++) { const L = (30 + 46 * Math.abs(Math.sin(p * 19 + i * 2.1))) * k, sx = x - (58 + i * 5) * k; g.globalAlpha = 0.6 - i * 0.11; g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(Math.max(left, sx), Y[1] - (14 + i * 11) * k); g.lineTo(Math.max(left, sx - L), Y[1] - (14 + i * 11) * k); g.stroke(); } g.globalAlpha = 1 - out; }
    const after = clamp((p - 0.5 - fast) / 0.3); rabbit(g, x, Y[1], k, run ? (p * 3.1) % 1 : 0, run ? 0 : p < 0.5 ? 1 - clamp((p - 0.3) / 0.2) : after, Math.sin(p * 5) * (Math.sin(p * 1.7) > 0.5 ? 1 : 0));
    font(g, 600, 14); g.textAlign = "left"; g.textBaseline = "middle"; const X = fx + 12, done = (y, when, c) => { const q = clamp((p - when) / 0.3); tick(g, X + 11, y - lane * 0.62, 11, q); lit(g, (1 - out) * q, () => { g.fillStyle = c; g.fillText("ready", X, y - lane * 0.62 + 24); }); }; done(Y[1], 0.5 + fast, "#fff"); done(Y[0], 0.5 + slow, "#a8a8a8");
  });
}

/** ArqentisTech: ask the live cases in plain words. The machine reads, finds, answers, and never writes. */
// question, files found, answer, the SQL that the agent writes. Examples, not real queries
const ASK = [
  ["Which cases still wait for documents?", 12, "12 cases", ["select case_no, missing_papers", "from open_cases", "where papers = 'waiting'", "order by days_open desc"]],
  ["Which clients called this week?", 7, "7 clients", ["select client, count(*) as calls", "from phone_calls", "where day >= current_date - 7", "group by client"]],
  ["Delete the old cases", 0, "Not allowed", ["delete from open_cases", "where days_open > 365"]],
];
function ask(g, w, h, t) {
  const T = 6.6, n = Math.floor(t / T) % 3, p = t % T, [q, hits, say, sql] = ASK[n], small = w < 460, out = clamp((p - (T - 0.3)) / 0.3), typed = q.slice(0, Math.floor(clamp((p - 0.15) / 0.95) * q.length)); g.globalAlpha = 1 - out; g.textAlign = "left"; g.textBaseline = "middle";
  let X = 0, Y = 46, foot = 22;
  if (small) { g.fillStyle = "#fff"; g.beginPath(); g.roundRect(0, 2, w - 12, 34, 14); g.fill(); font(g, 560, 14); g.fillStyle = "#000"; g.fillText(typed, 16, 19); }
  else {
    // the left side always fills the height: question, three steps, and as much of the SQL as there is room for
    const L = w * 0.47; font(g, 560, 17); const long = Math.max(...ASK.map((x) => g.measureText(x[0]).width)); font(g, 450, 14.5); const most = (L - 44) / Math.max(...ASK.flatMap((x) => x[3]).map((x) => g.measureText(x).width));
    let two, bub, rows, k; const all = (n) => bub + 12 + 78 + (n ? 28 + n * 20 : 0); // the question on one line when there is room, else on two
    for (two of [false, true]) { bub = two ? 58 : 40; rows = 4; while (rows && all(rows) * 0.84 > h) rows--; k = clamp(h / all(rows), 0.62, rows ? Math.min(1.5, most) : 1.05); if (long * k < L - 110) break; }
    const air = Math.max(0, h - all(rows) * k) / (rows ? 5 : 3), s = 17 * k; let y = 1; 
    g.fillStyle = "#fff"; g.beginPath(); g.roundRect(0, y, L - 12, bub * k, 14); g.fill(); font(g, 560, s); g.fillStyle = "#000"; const cut = two && q.length > 26 && typed.length > 24 ? typed.lastIndexOf(" ", 24) : 0, mid = y + (bub * k) / 2;
    if (cut > 0) { g.fillText(typed.slice(0, cut), 16, mid - s * 0.58); g.fillText(typed.slice(cut + 1), 16, mid + s * 0.62); } else g.fillText(typed, 16, mid);
    font(g, 450, 12); g.fillStyle = "#8a8a8a"; g.textAlign = "right"; if (!two || L > 210) g.fillText("example", L - 26, two ? y + bub * k - 13 : mid); g.textAlign = "left"; y += (bub + 12) * k + air;
    const line = (x, at, bad) => { const on = clamp((p - at) / 0.2), m = y + 11 * k; font(g, 450, 15.5 * k); g.fillStyle = on ? "#fff" : "#6a6a6a"; g.fillText(x, 30 * k, m); if (bad && on) { g.strokeStyle = "#ff7a66"; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath(); g.moveTo(5, m - 5); g.lineTo(15, m + 5); g.moveTo(15, m - 5); g.lineTo(5, m + 5); g.stroke(); } else if (on) tick(g, 10 * k, m, 8 * k, on); else { g.strokeStyle = "#4a4a4a"; g.lineWidth = 1.5; g.beginPath(); g.arc(10 * k, m, 7 * k, 0, 7); g.stroke(); } y += 26 * k + air; };
    line("reads the question", 1.2); line("writes the SQL", 2.45);
    if (rows) {
      const bh = (18 + rows * 20) * k, stop = !hits && p > 2.9, shake = stop && p < 3.3 ? Math.sin(p * 70) * 2.5 : 0; g.fillStyle = "#171717"; g.strokeStyle = stop ? "#ff7a66" : "#333"; g.lineWidth = 1.2; g.beginPath(); g.roundRect(shake, y, L - 12, bh, 8); g.fill(); g.stroke();
      let left = Math.floor(clamp((p - 1.35) / 1.05) * sql.join("").length); sql.slice(0, rows).forEach((x, i) => { const part = x.slice(0, Math.max(0, left)); left -= x.length; let cx = 14 + shake; part.split(/\b(select|from|where|order by|group by|desc|delete|as|count)\b/).forEach((bit, j) => { font(g, j % 2 ? 640 : 450, 14.5 * k); g.fillStyle = j % 2 ? "#fff" : "#b4b4b4"; g.fillText(bit, cx, y + (19 + i * 20) * k); cx += g.measureText(bit).width; }); }); if (stop && rows > 3) { font(g, 560, 14.5 * k); g.fillStyle = "#ff7a66"; g.fillText("blocked: read only", 14 + shake, y + (19 + 60) * k); } y += bh + 10 * k + air;
    }
    line(hits ? "only reads, never writes" : "tries to write: stopped", 2.9, !hits); X = L + 12; Y = 2; foot = 44;
  }
  // the cases, as files: the picture fills its side whatever its size
  const W = w - X, H = h - Y - foot, rows = clamp(Math.floor(H / 21), 1, small ? 2 : 9), ch = Math.min(H / rows, 34), cols = Math.floor(W / (ch * 0.8)), cw = W / cols, u = ch / 21, N = cols * rows, scan = clamp((p - (small ? 1.55 : 3.05)) / 1.05), sx = X + W * scan, set = new Set(Array.from({ length: hits }, (_, i) => Math.floor((Math.abs(Math.sin((i + 1) * 12.9898 + n * 7.3)) * 43758.5) % N))), no = !hits && p > (small ? 2.1 : 2.9);
  for (let i = 0; i < N; i++) { const x = X + (i % cols) * cw, y = Y + Math.floor(i / cols) * ch, hot = set.has(i) && x < sx - 4 && scan > 0, r = hot ? 1.6 : 0; g.fillStyle = hot ? "#fff" : no ? "#4b2b27" : "#303030"; g.beginPath(); g.roundRect(x - r, y - r, 11 * u + 2 * r, 14 * u + 2 * r, 2.5 * u); g.fill(); if (hot) { g.strokeStyle = "#000"; g.lineWidth = 1.3 * u; g.beginPath(); g.moveTo(x + 2 * u, y + 5 * u); g.lineTo(x + 9 * u, y + 5 * u); g.moveTo(x + 2 * u, y + 9 * u); g.lineTo(x + 7 * u, y + 9 * u); g.stroke(); } }
  if (scan > 0 && scan < 1 && hits) { const gr = g.createLinearGradient(sx - 50, 0, sx, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,.28)"); g.fillStyle = gr; g.fillRect(Math.max(X, sx - 50), Y - 2, Math.min(50, sx - X), rows * ch); g.fillStyle = "#fff"; g.fillRect(sx, Y - 2, 2, rows * ch); }
  lit(g, (1 - out) * clamp((p - (small ? 2.7 : hits ? 4.15 : 3.1)) / 0.25), () => { font(g, 660, small ? 20 : 26); g.fillStyle = hits ? "#fff" : "#ff7a66"; g.textBaseline = "alphabetic"; g.fillText(say, X, h - (small ? 4 : 8)); const m = g.measureText(say).width; font(g, 450, 14); g.fillStyle = "#a8a8a8"; const more = hits ? (small ? "found, an example" : "found, nothing changed") : "it can only read"; g.fillText(g.measureText(more).width < W - m - 14 ? more : hits ? "found" : "", X + m + 12, h - (small ? 5 : 9)); }); g.globalAlpha = 1;
}

/** Robi: what goes by while somebody reads this page */
function rain(g, w, h, t) {
  g.fillStyle = "#fff"; const deep = Math.max(h * 0.5, h - clamp(w * 0.062, 22, 40) - 44), many = Math.round(150 * clamp(deep / 105, 1, 2)); for (let i = 0; i < many; i++) { const a = Math.sin(i * 91.7) * 43758.5, r = a - Math.floor(a), b = Math.sin(i * 47.3) * 24634.6, q = b - Math.floor(b), x = (r + t * (0.16 + q * 0.34)) % 1; g.globalAlpha = (0.16 + q * 0.5) * clamp(x * 9) * clamp((1 - x) * 9); g.fillRect(x * w, ((i * 53) % 97) / 97 * deep, 8 + q * 26, 2.4); } g.globalAlpha = 1;
  const s = (performance.now() - opened) / 1000, rec = Math.floor((s * 50e9) / DAY).toLocaleString("en-US"), gb = (s * 4500) / DAY, size = clamp(w * 0.062, 22, 40), half = w * 0.55; g.textAlign = "left"; g.textBaseline = "alphabetic"; font(g, 660, size); g.fillStyle = "#fff"; g.fillText(rec, 0, h - 26); g.fillText(gb < 1 ? Math.round(gb * 1000) + " MB" : gb.toFixed(1) + " GB", half, h - 26); font(g, 450, w < 340 ? 12 : 14); g.fillStyle = "#a8a8a8"; g.fillText("records since you came", 0, h - 5); g.fillText("of data since you came", half, h - 5);
}

/** Markopolo.ai: posts come in and are sorted by mood */
const LANE = [0, 1, 0, 2, 0, 0, 1];
function posts(g, w, h, t) {
  const lanes = [["good", "#fff"], ["neutral", "#8d8d8d"], ["bad", "#ff7a66"]], wide = w > 430, u = clamp(h / 175, 0.8, 1.15), y1 = (k) => h * (0.17 + k * 0.33), gate = w * (wide ? 0.38 : 0.3), end = w - 66, R = h > 230 ? 3 : h > 165 ? 2 : 1, n = 7 * Math.max(1, Math.round((((end + 80) / 94) * R) / 4)), left = Math.max(2, Math.floor(h / (31 * u)));
  lanes.forEach(([x, c], k) => { g.strokeStyle = "#2c2c2c"; g.lineWidth = 1.5; if (k) { g.beginPath(); g.moveTo(gate + 34, h * (0.005 + k * 0.33)); g.lineTo(w, h * (0.005 + k * 0.33)); g.stroke(); } font(g, 560, 15 * Math.min(u, 1.2)); g.fillStyle = c; g.textAlign = "right"; g.textBaseline = "middle"; g.fillText(x, w - 2, y1(k)); });
  for (let i = 0; i < n; i++) {
    const p = (t * 0.115 + i / n) % 1, k = LANE[i % 7], q = ((i / 7) | 0) * LANE.filter((x) => x === k).length + LANE.slice(0, i % 7).filter((x) => x === k).length, W = (44 + ((i * 37) % 30)) * u, H = 23 * u, x = mix(-W, end, p), mid = x + W / 2, z = clamp((mid - gate) / (w * 0.13)), e = z * z * (3 - 2 * z), y = mix(((((i * 3) % left) + 0.5) / left) * h, y1(k) + ((q % R) - (R - 1) / 2) * 30 * u, e);
    g.globalAlpha = clamp((mid + 10) / 50) * clamp((end - x - W * 0.6) / 46); g.fillStyle = mid > gate ? lanes[k][1] : "#4a4a4a"; g.beginPath(); g.roundRect(x, y - H / 2, W, H, 8 * u); g.fill(); g.beginPath(); g.moveTo(x + 10 * u, y + H / 2 - 4); g.lineTo(x + 8 * u, y + H / 2 + 6 * u); g.lineTo(x + 20 * u, y + H / 2 - 2); g.fill(); g.fillStyle = "#000"; g.globalAlpha *= 0.55; g.fillRect(x + 9 * u, y - 6 * u, W - 22 * u, 3 * u); g.fillRect(x + 9 * u, y + 1 * u, (W - 22 * u) * 0.6, 3 * u);
  }
  // the model that reads them
  g.globalAlpha = 1; g.fillStyle = "#3a3a3a"; g.beginPath(); g.roundRect(gate - 2, 30, 4, h - 32, 2); g.fill(); const at = 30 + (h - 78) * (0.5 + 0.5 * Math.sin(t * 2.4)); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(gate - 2.5, at, 5, 46, 2.5); g.fill(); stamp(g, "huggingface.svg", gate - 13, 0, 26);
}

const JOBS = [
  { name: "ArqentisTech", logos: ["arqentis"], role: "Senior AI & Data Engineer", field: "Legal tech", place: "USA, remote", big: "6,367", short: "live cases people can just ask", lead: "live legal cases. 194 legal professionals ask them in plain English, and my AI agents answer.", li: ["The agents only read, they change nothing", "942 documents searched in under 200 ms", "dbt and QuickSight for cases and billing", "About 24% less unplanned AI spend"], kit: ["openai", "anthropic", "langgraph", "qdrant", "fastapi", "mysql", "redshift", "dbt", "quicksight", "airflow", "s3", "databricks", "kubernetes", "mlflow", "boomi"], draw: ask },
  { name: "FundedNext", logos: ["fundednext-mark"], role: "Senior Data Engineer", field: "Fintech", place: "Bangladesh", big: "3×", short: "faster analytics", lead: "faster analytics after I moved the warehouse to Amazon Redshift, for about $585 a month less.", li: ["Metrics agreed with the product team", "120+ Airflow DAGs replaced 7 old servers", "Live trades in seconds, not minutes", "My AI TableTalk cut the SQL backlog by 40%"], kit: ["redshift", "dbt", "quicksight", "airflow", "kafka", "s3", "dms", "fivetran", "postgresql", "mysql", "spark", "langchain", "fastapi", "react", "actions"], draw: race },
  { name: "Robi Axiata Limited", logos: ["robi", "airtel"], role: "Specialist, Data Engineering", field: "Telecom", place: "Bangladesh", big: "50B", short: "records a day", lead: "records a day, for 54.5 million telecom users. That is 4.5+ terabytes of ETL every day.", li: ["Kept the data marts filled and on time", "Alerts for late tables and failed jobs", "400M records moved, Oracle and Cloudera", "Pipelines in Shell, Python and PL/SQL"], kit: ["hadoop", "hive", "spark", "cloudera", "oracle", "python", "bash"], draw: rain },
  { name: "Markopolo.ai", logos: ["markopolo-mark"], role: "Machine Learning Engineer", field: "Marketing tech", place: "USA, remote", big: "Live", short: "mood of a brand, read by AI", lead: "An AI platform that reads what people say about a brand, the moment they say it.", li: ["Mood, awareness, audience, rivals and NPS", "GPT-3 wrote ad copy and search keywords", "Posts scraped into clean tables", "QuickSight for brands, ads, influencers"], kit: ["python", "huggingface", "openai:GPT-3", "selenium", "django", "quicksight"], draw: posts },
];
const NAMES = { quicksight: "QuickSight", redshift: "Redshift", s3: "S3", huggingface: "Hugging Face", actions: "GitHub Actions", dms: "AWS DMS" };
const light = new Set(["robi", "airtel"]); // these two read well on black as they are

export let openJob = () => {}, jobStop = () => 0;
export function work() {
  const sec = $("#work"), box = $("#jobs"), fillLine = $("#jobs-line"), P = [], n = JOBS.length;
  JOBS.forEach((J, k) => {
    const job = el("div", "job"), when = el("div", "when"), a = el("article", "panel"); when.append(el("i"), el("b", "", DATES[J.name]), el("span", "", J.field));
    a.tabIndex = 0; a.setAttribute("role", "button"); a.setAttribute("aria-label", `${J.name}, ${J.role}`);
    a.innerHTML = `<div class="top"><span class="brand"></span><span class="place"></span></div><div class="who"><h3></h3><p class="role"></p><p class="span"></p></div><div class="shut"><b class="big"></b><p></p></div><div class="open"><canvas aria-hidden="true"></canvas><div class="result"><b class="big"></b><p></p></div><ul></ul><div class="kits"></div></div>`;
    $(".brand", a).append(...J.logos.flatMap((l, i) => { const on = pic(light.has(l) ? `${l}.png` : `${l}-w.png`, J.name), off = pic(`${l}.png`, ""); on.className = "on" + (i ? " more" : ""); off.className = "off" + (i ? " more" : ""); return [on, off]; })); $(".place", a).textContent = J.place; $(".span", a).textContent = DATES[J.name];
    $("h3", a).textContent = J.name; $(".role", a).textContent = J.role; $$(".big", a).forEach((b) => (b.textContent = J.big)); $(".shut p", a).textContent = J.short; $(".result p", a).textContent = J.lead; $("ul", a).append(...J.li.map((t) => el("li", "", t)));
    $(".kits", a).append(...J.kit.map((k) => { const [f, own] = k.split(":"), s = el("span"); s.append(pic(tool[f].dark), el("em", "", own || NAMES[f] || tool[f].name)); return s; }));
    job.append(when, a); box.append(job); P.push(a); let clock = 0; scene($("canvas", a), (s, dt) => { if (a.getAttribute("aria-expanded") !== "true") return; clock += motion.still ? 0 : dt; J.draw(s.g, s.w, s.h, clock || (calm ? 3.4 : 0.01)); }, () => {});
    a.reset = () => (clock = 0); a.onclick = () => a.getAttribute("aria-expanded") !== "true" && box.dispatchEvent(new CustomEvent("pick", { detail: k })); a.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { a.onclick(); e.preventDefault(); } };
  });
  $(".first b").textContent = DATES["ADA"];
  // wide: four columns, narrow: four rows. One set of weights moves both
  let w = P.map(() => 0), run = null, now = -1; const shutH = () => (innerWidth < 600 ? 56 : innerHeight < 860 ? 52 : 66);
  const put = () => {
    const W = box.clientWidth - (n - 1) * 10, shut = Math.max(140, W / 7.3), big = W / shut - (n - 1); // a closed column stays wide enough for its dates
    box.style.setProperty("--cols", w.map((v) => `minmax(0,${(1 + v * (big - 1)).toFixed(4)}fr)`).join(" "));
    const H = box.clientHeight, gap = 8, c = shutH(), o = Math.max(320, H - (n - 1) * c - (n - 1) * gap); box.style.setProperty("--rows", w.map((v) => mix(c, o, v).toFixed(1) + "px").join(" ")); box.style.setProperty("--open-h", o + "px");
    box.style.setProperty("--shut", shut + "px"); box.style.setProperty("--open", shut * big + "px");
  };
  openJob = (k) => {
    if (k === now) return; now = k; P.forEach((p, i) => { p.setAttribute("aria-expanded", i === k); p.parentElement.classList.toggle("is-open", i === k); p.parentElement.classList.toggle("is-past", i < k); }); P[k].reset();
    const a = w.slice(); run?.stop(); const go = (q) => { w = a.map((v, i) => mix(v, i === k ? 1 : 0, q)); put(); }; if (calm) go(1); else run = animate(0, 1, { type: "spring", stiffness: 170, damping: 26, onUpdate: go });
    if (!calm) { animate($(".result .big", P[k]), { opacity: [0, 1], y: [34, 0] }, { type: "spring", stiffness: 180, damping: 22, delay: 0.14 }); animate($$(".open li, .kits span", P[k]), { opacity: [0, 1], y: [12, 0] }, { duration: 0.34, delay: stagger(0.024, { startDelay: 0.18 }) }); }
  };
  new ResizeObserver(put).observe(box); openJob(0); put();
  scroll((p) => { openJob(clamp(Math.floor(p * n * 0.999), 0, n - 1)); fillLine.style.setProperty("--p", clamp(p * 1.02)); }, { target: sec, offset: ["start 56px", "end end"] });
  jobStop = (k) => scrollY + sec.getBoundingClientRect().top - 56 + ((k + 0.45) / n) * (sec.offsetHeight - innerHeight + 56);
  return { box };
}
