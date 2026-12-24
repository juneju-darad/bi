// The platform he built at FundedNext, as an architecture diagram. One route after the other lights up and says what it is good for.
import { $, animate, calm, el, loop, motion, pic, sv } from "./kit.js";

// key: name, small line, logos, place on a wide screen [x, y], place on a narrow screen [x, y], in percent of the drawing
const N = {
  trade: ["Trading systems", "live events", [], [6.5, 14], [10, 9], "pulse"], app: ["App database", "MySQL", ["mysql"], [6.5, 32.5], [30, 9]], help: ["Support chats", "Intercom", ["intercom"], [6.5, 51], [50, 9]], ads: ["Ad platforms", "Meta, Google and more", ["meta", "googleads"], [6.5, 69.5], [70, 9]], pay: ["Payment files", "from providers", [], [6.5, 88], [90, 9], "file"],
  kafka: ["Kafka", "streaming", ["kafka"], [27, 14], [12, 31]], dms: ["AWS DMS", "every change", ["dms"], [27, 38], [37, 31]], five: ["Fivetran", "ready-made load", ["fivetran"], [27, 60], [62, 31]], flow: ["Airflow", "120+ DAGs", ["airflow"], [27, 84], [87, 31]],
  s3: ["Amazon S3", "data lake", ["s3"], [48, 22], [20, 55]], red: ["Amazon Redshift", "data warehouse", ["redshift"], [62, 50], [50, 55]], dbt: ["dbt and SQL", "metrics, tests", ["dbt"], [48, 78], [80, 55]],
  quick: ["Amazon QuickSight", "dashboards", ["quicksight"], [90, 20], [16, 86]], talk: ["TableTalk", "questions in plain words", ["langchain", "fastapi"], [90, 50], [50, 86]], team: ["BI, finance, marketing", "ready tables", [], [90, 80], [84, 86], "people"],
};
const E = ["trade-kafka", "kafka-s3", "app-dms", "dms-s3", "dms-red", "help-five", "five-red", "ads-flow", "pay-flow", "flow-red", "s3-red", "dbt-red", "red-quick", "red-talk", "red-team"];
const ROUTES = [
  ["trade-kafka kafka-s3 s3-red red-quick", "Live trades", "reach the warehouse in seconds instead of minutes."],
  ["app-dms dms-s3 dms-red red-quick", "Orders and accounts", "are copied as they change, so no report ever touches the live database."],
  ["ads-flow flow-red red-team", "Ad cost and sales", "meet in one table a day, with an alert when a day is missing."],
  ["pay-flow flow-red red-quick", "Payment files", "are checked against our own numbers, with an alert when a file is missing."],
  ["dbt-red red-quick", "Every metric", "is agreed with the product team and defined once."],
  ["help-five five-red red-quick", "Support chats", "become a daily report on the top five problems."],
  ["red-talk", "Any other question", "goes to TableTalk: 30+ people ask in plain words and get checked SQL."],
];
const GLYPH = { pulse: "M3 13h5l3-8 5 15 3-7h5", file: "M6 3h9l5 5v15H6zM15 3v5h5M9.5 13h7M9.5 17.5h7", people: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 23c0-5 3-8 7-8s7 3 7 8M18 12.5a3.4 3.4 0 1 0-1.6-6.4M19 15.6c3.3.5 5.3 3.200 5.300 7.400" };

export function arch(root, note) {
  const svg = sv("svg", { "aria-hidden": "true" }), nodes = {}, edges = {}, groups = ["Sources", "Load", "AWS", "Used by"].map((t, i) => { const g = el("div", "group g" + i); g.append(el("span", "", t)); return g; });
  root.append(...groups, svg);
  for (const k in N) { const [name, sub, logos, , , glyph] = N[k], n = el("div", "node"); n.dataset.k = k; const ic = el("span", "ic"); if (glyph) { const s = sv("svg", { viewBox: "0 0 27 26" }); s.append(sv("path", { d: GLYPH[glyph], fill: "none", stroke: "#000", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })); ic.append(s); } ic.append(...logos.map((f) => pic(f + ".svg", ""))); n.append(ic, el("b", "", name), el("em", "", sub)); n.tabIndex = 0; root.append(n); nodes[k] = n; }
  E.forEach((e) => { const base = sv("path", { class: "edge" }), hot = sv("path", { class: "hot", pathLength: 100 }), run = sv("path", { class: "run" }), tip = sv("path", { class: "tip-arrow", d: "M-7 -4.5 L0 0 L-7 4.5" }); svg.append(base, hot, run, tip); edges[e] = { base, hot, run, tip }; });
  let W = 0, H = 0, tall = false, cur = -1, clock = 0, held = false;
  const place = () => {
    const b = root.getBoundingClientRect(), k = root.offsetWidth / (b.width || 1); W = root.offsetWidth; H = root.offsetHeight; if (!W) return; tall = W < 860; root.classList.toggle("tall", tall); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    for (const key in N) { const [x, y] = N[key][tall ? 4 : 3]; nodes[key].style.left = x + "%"; nodes[key].style.top = y + "%"; }
    const spot = (key) => { const ic = nodes[key].firstChild, n = nodes[key]; return { x: n.offsetLeft, y: n.offsetTop - n.offsetHeight / 2 + ic.offsetTop + ic.offsetHeight / 2, r: ic.offsetHeight / 2 + 7, w: ic.offsetWidth / 2 + 9, up: n.offsetHeight / 2 }; };
    for (const e in edges) {
      const [f, t] = e.split("-"), a = spot(f), z = spot(t); let d, end, ang; const c = 12;
      if (tall) { const same = Math.abs(a.y - z.y) < 30; if (same) { const s = Math.sign(z.x - a.x); d = `M${a.x + s * a.w} ${a.y}H${z.x - s * z.w}`; end = [z.x - s * z.w, z.y]; ang = s > 0 ? 0 : 180; } else { const y0 = a.y + nodes[f].offsetHeight - a.r + 12, y1 = z.y - z.r, m = y0 + (y1 - y0) * (0.35 + 0.3 * ((E.indexOf(e) % 3) / 2)), s = Math.sign(z.x - a.x), q = Math.min(c, Math.abs(z.x - a.x) / 2, Math.abs(m - y0), Math.abs(y1 - m)); d = Math.abs(z.x - a.x) < 3 ? `M${a.x} ${y0}V${y1}` : `M${a.x} ${y0}V${m - q}q0 ${q} ${s * q} ${q}H${z.x - s * q}q${s * q} 0 ${s * q} ${q}V${y1}`; end = [z.x, y1]; ang = 90; } }
      else { const x0 = a.x + a.w, x1 = z.x - z.w; if (f === "s3" || f === "dbt") { const s = Math.sign(z.y - a.y), y1 = z.y - s * (s > 0 ? z.r : nodes[t].offsetHeight - z.r + 15); d = `M${x0} ${a.y}H${z.x - c}q${c} 0 ${c} ${s * c}V${y1}`; end = [z.x, y1]; ang = s * 90; } else { const m = x0 + (x1 - x0) * (f === "red" ? 0.5 : 0.34 + 0.32 * ((E.indexOf(e) % 4) / 3)), s = Math.sign(z.y - a.y), q = Math.min(c, Math.abs(z.y - a.y) / 2); d = Math.abs(z.y - a.y) < 3 ? `M${x0} ${a.y}H${x1}` : `M${x0} ${a.y}H${m - q}q${q} 0 ${q} ${s * q}V${z.y - s * q}q0 ${s * q} ${q} ${s * q}H${x1}`; end = [x1, z.y]; ang = 0; } }
      edges[e].base.setAttribute("d", d); edges[e].hot.setAttribute("d", d); edges[e].run.setAttribute("d", d); edges[e].tip.setAttribute("transform", `translate(${end[0]} ${end[1]}) rotate(${ang})`);
    }
  };
  const light = (k) => { cur = k; clock = 0; const on = new Set(ROUTES[k][0].split(" ")), ns = new Set([...on].flatMap((e) => e.split("-"))); for (const e in edges) { const h = on.has(e); edges[e].hot.classList.toggle("on", h); edges[e].run.classList.toggle("on", h); edges[e].tip.classList.toggle("on", h); if (h && !calm) animate(edges[e].hot, { strokeDashoffset: [100, 0] }, { duration: 0.55, delay: [...on].indexOf(e) * 0.32, ease: "easeInOut" }); } for (const n in nodes) nodes[n].classList.toggle("dim", !ns.has(n)); note.replaceChildren(el("b", "", ROUTES[k][1] + " "), ROUTES[k][2]); };
  const pick = (key) => { const i = ROUTES.findIndex((r) => r[0].split(/[ -]/).includes(key)); if (i >= 0) { held = true; light(i); } };
  for (const k in nodes) { nodes[k].onpointerenter = () => pick(k); nodes[k].onfocus = () => pick(k); nodes[k].onclick = () => pick(k); nodes[k].onpointerleave = () => { held = false; clock = 0; }; }
  new ResizeObserver(place).observe(root); document.fonts.ready.then(place); place(); light(0);
  loop(root, (dt) => { if (motion.still || held || root.dataset.on !== "1") return; clock += dt; if (clock > 3.4) light((cur + 1) % ROUTES.length); });
  return { place, home: () => { const n = nodes.dbt; return { x: n.offsetLeft / W, y: (n.offsetTop - 14) / H }; }, start: () => light(0) };
}
