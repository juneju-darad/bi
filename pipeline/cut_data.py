#!/usr/bin/env python3
"""Cut last night's dbt run down to the one file the page reads: site/data.json, about 160 KB.

Every number on the page comes from here, also the ones in the text. Only the small pictures in js/gallery.js are made up.
The SQL lines, the tests and the sample rows of the page behind the dashboard come from the dbt project itself.
It stops with an error when the dots do not add up to the report, when a line it shows is gone or when a test it names has failed.
Then no page is written, and the one from the night before stays.

    python pipeline/run.py              # the whole night, this file is its last step but one
    python pipeline/cut_data.py         # only this step: site/data.json
"""
import json
import os
import re
import sys
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "warehouse" / "target"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "site" / "data.json"
c = duckdb.connect(os.environ.get("WAREHOUSE_PATH", str(ROOT / ".warehouse" / "marketplace.duckdb")), read_only=True)
rows = lambda sql: c.execute(sql).fetchall()


# ---------------------------------------------------------------- what dbt knows: models, tests, what is built from what
def leading_comment(sql):
    lines = []
    for line in sql.strip().splitlines():
        if line.strip().startswith("--"):
            lines.append(line.strip().lstrip("-").strip())
        elif line.strip():
            break
    return " ".join(lines)


def test_says(node):
    """One plain sentence for what a test checks."""
    meta, col = node.get("test_metadata"), node.get("column_name")
    if not meta:
        return leading_comment(node.get("raw_code") or "")
    kw, name = meta.get("kwargs", {}), meta["name"]
    if name == "unique":
        return f"No value of {col} appears twice."
    if name == "not_null":
        return f"{col} is never empty."
    if name == "accepted_values":
        return f"{col} is one of: {', '.join(str(v) for v in kw.get('values', []))}."
    if name == "relationships":
        to = re.sub(r"ref\(.(.+?).\)", r"\1", str(kw.get("to")))
        return f"Every {col} exists in {to}."
    if name == "unique_combination_of_columns":
        return f"No two rows share the same {', '.join(kw.get('combination_of_columns', []))}."
    if name == "accepted_range":
        low, high = kw.get("min_value"), kw.get("max_value")
        return f"{col} is {'between ' + str(low) + ' and ' + str(high) if high is not None else 'never below ' + str(low)}."
    if name == "expression_is_true":
        return f"Always true: {kw.get('expression')}."
    return name


def project():
    """dbt's own files of the last build, as one list of tables and one list of tests."""
    manifest = json.loads((TARGET / "manifest.json").read_text())
    results = TARGET / "build_results.json"          # run.py keeps the results of dbt build under this name
    result_of = {r["unique_id"]: r for r in json.loads((results if results.exists() else TARGET / "run_results.json").read_text())["results"]}
    mine, nodes, tests = manifest["metadata"]["project_name"], {}, []
    for uid, s in manifest["sources"].items():
        nodes[uid] = {"id": uid, "name": s["name"], "kind": "source", "layer": "raw", "relation": f"raw.{s['name']}",
                      "description": s.get("description", ""), "depends_on": [], "file": s.get("original_file_path")}
    for uid, n in manifest["nodes"].items():
        if n["resource_type"] in ("model", "seed") and n["package_name"] == mine:
            nodes[uid] = {"id": uid, "name": n["name"], "kind": n["resource_type"], "layer": n["schema"], "relation": f"{n['schema']}.{n['name']}",
                          "description": n.get("description", ""), "file": n["original_file_path"],
                          "depends_on": [d for d in n["depends_on"]["nodes"] if d in manifest["nodes"] or d in manifest["sources"]]}
    for uid, e in manifest["exposures"].items():
        nodes[uid] = {"id": uid, "name": e["name"], "kind": "exposure", "layer": "exposure", "description": e.get("description", ""), "depends_on": e["depends_on"]["nodes"]}
    for node in nodes.values():
        if node["kind"] != "exposure":
            node["rows"] = rows(f"select count(*) from {node['relation']}")[0][0]
    for uid, n in manifest["nodes"].items():
        if n["resource_type"] == "test":
            tests.append({"name": n["name"], "kind": "data test" if n.get("test_metadata") else "data test, written by hand",
                          "on": [d for d in n["depends_on"]["nodes"] if d in nodes], "says": test_says(n), "status": result_of.get(uid, {}).get("status", "not run")})
    for uid, u in manifest.get("unit_tests", {}).items():
        tests.append({"name": u["name"], "kind": "unit test", "on": [u.get("tested_node_unique_id")], "says": u.get("description", ""),
                      "status": result_of.get(uid, {}).get("status", "not run")})
    return {"nodes": list(nodes.values()), "tests": tests}


REGIONS = ["Northeast", "Midwest", "Southeast", "Pacific", "South Central", "Mountain"]
TYPES = ["Networking", "Cabling", "Security cameras", "AV and signage", "Point of sale", "Desktop and printer"]
RA, TA = ["All regions"] + REGIONS, ["All types"] + TYPES
num = lambda v, d=4: None if v is None else round(float(v), d)

# ---------------------------------------------------------------- one dot is one job
start, end = rows("select starts_on, ends_on from intermediate.int_report_periods where period_key='last_7_days'")[0]
jobs = rows(f"""
  select region, type_of_work_name, metro_name, minutes_to_first_assignment, is_old_enough_for_fill_rate, was_filled_in_window
  from marts.fct_work_orders where was_published=1 and first_available_date >= '{start}'
  order by hash(work_order_id)""")
metros = sorted({j[2] for j in jobs})
dots = {"region": [REGIONS.index(j[0]) for j in jobs], "type": [TYPES.index(j[1]) for j in jobs], "metro": [metros.index(j[2]) for j in jobs],
        "minutes": [-1 if j[3] is None else int(j[3]) for j in jobs], "old": [int(j[4]) for j in jobs], "ok": [int(j[5]) for j in jobs]}
settled = [j for j in jobs if j[4]]
n, f = len(settled), sum(j[5] for j in settled)
young, young_ok = len(jobs) - n, sum(j[5] for j in jobs if not j[4])
rep = rows("select work_orders_published, work_orders_filled, fill_rate, median_minutes_to_assign from reporting.rpt_marketplace_health where period_key='last_7_days' and region='All regions' and type_of_work='All types' and buyer_segment='All buyers'")[0]
assert (n, f) == (rep[0], int(rep[1])), "the dots do not add up to the report"
cells = {}
for j in settled:
    a = cells.setdefault((j[0], j[1]), [0, 0]); a[0] += 1; a[1] += j[5]
worst = min((k for k, v in cells.items() if v[0] >= 30), key=lambda k: cells[k][1] / cells[k][0])
story = {"jobs": n, "covered": f, "rate": num(rep[2]), "median": int(rep[3]), "young": young, "young_ok": int(young_ok),
         "rate_with_young": round((f + young_ok) / (n + young), 4), "worst": {"region": worst[0], "type": worst[1], "jobs": cells[worst][0], "covered": int(cells[worst][1])}}

# ---------------------------------------------------------------- the three dashboards
P = {"7": "7_days", "28": "28_days", "90": "90_days"}
market, reliab = {}, {}
for key, p in P.items():
    for which in ("last", "previous"):
        for r, t, fr, md, pub in rows(f"select region,type_of_work,fill_rate,median_minutes_to_assign,work_orders_published from reporting.rpt_marketplace_health where period_key='{which}_{p}' and buyer_segment='All buyers' order by 1, 2"):
            market.setdefault(f"{key}|{RA.index(r)}|{TA.index(t)}", {})[which] = [num(fr), num(md, 0), int(pub)]
        for r, t, a, b, d, g, v in rows(f"select region,type_of_work,on_time_rate,backout_rate,first_visit_rate,good_rating_rate,visits_due from reporting.rpt_reliability_health where period_key='{which}_{p}' and tenure_band like 'All%' order by 1, 2"):
            reliab.setdefault(f"{key}|{RA.index(r)}|{TA.index(t)}", {})[which] = [num(a), num(b), num(d), num(g), int(v)]
weeks = [str(w[0]) for w in rows("select distinct week_start from reporting.rpt_marketplace_weekly order by 1")]
def weekly(sql, k):
    out = {}
    for r, t, w, *v in rows(sql):
        s = out.setdefault(f"{RA.index(r)}|{TA.index(t)}", [[None] * len(weeks) for _ in range(k)])
        for i in range(k): s[i][weeks.index(str(w))] = num(v[i], 3)
    return out
market_w = weekly("select region,type_of_work,week_start,fill_rate,median_minutes_to_assign,work_orders_published from reporting.rpt_marketplace_weekly where buyer_segment='All buyers' order by 1, 2, 3", 3)
reliab_w = weekly("select region,type_of_work,week_start,on_time_rate,backout_rate,first_visit_rate,good_rating_rate from reporting.rpt_reliability_weekly where tenure_band like 'All%' order by 1, 2, 3", 4)
bands = {}
for r, b, k in rows("select region,score_band,technicians from reporting.rpt_provider_score_bands order by region,score_band_order"):
    bands.setdefault(str(RA.index(r)), []).append([b, int(k)])
waiting = {}
for r, t, k in rows("select region,type_of_work_name,count(*) from reporting.rpt_open_work_orders group by 1,2 order by 1,2"):
    for a in ("All regions", r):
        for b in ("All types", t):
            i = f"{RA.index(a)}|{TA.index(b)}"; waiting[i] = waiting.get(i, 0) + int(k)
FP = {"28": "last_28_days", "90": "last_90_days", "all": "all_time"}
funnel, losses = {}, {}
for key, p in FP.items():
    for r, t, *v in rows(f"select region,type_of_work,created,published,assigned,work_done,approved,paid from reporting.rpt_funnel where period_key='{p}' and buyer_segment='All buyers' order by 1, 2"):
        funnel[f"{key}|{RA.index(r)}|{TA.index(t)}"] = [int(x) for x in v]
    for r, t, why, k in rows(f"select region,type_of_work,lost_reason,sum(work_orders) from reporting.rpt_funnel_losses where period_key='{p}' and buyer_segment='All buyers' group by 1,2,3 order by 1, 2, 4 desc, 3"):
        losses.setdefault(f"{key}|{RA.index(r)}|{TA.index(t)}", []).append([why, int(k)])
losses = {k: v[:6] for k, v in losses.items()}

# ---------------------------------------------------------------- what stands behind them
proj = project()
nodes = {x["id"]: x for x in proj["nodes"]}; by_name = {x["name"]: x for x in proj["nodes"]}
def upstream(name):
    seen, todo = set(), [by_name[name]["id"]]
    while todo:
        i = todo.pop()
        if i in seen or i not in nodes: continue
        seen.add(i); todo += nodes[i]["depends_on"]
    return seen
short = lambda name: name.replace("stg_marketplace__", "stg_")
# the main way of each dashboard from the raw rows to its report, with a plain word for every step
WAY = {
    "market": {"work_orders": "Raw changes", "stg_marketplace__work_order_changes": "Copies removed", "int_work_order_status_history": "Status changes", "int_work_order_milestones": "One row per job", "fct_work_orders": "Counting rules", "rpt_marketplace_health": "Report"},
    "reliability": {"assignments": "Raw changes", "stg_marketplace__assignment_changes": "Copies removed", "int_assignments_latest": "Latest state", "fct_assignments": "Counting rules", "int_reliability_daily": "Counted per day", "rpt_reliability_health": "Report"},
    "funnel": {"work_orders": "Raw changes", "stg_marketplace__work_order_changes": "Copies removed", "int_work_order_status_history": "Status changes", "int_work_order_milestones": "One row per job", "fct_work_orders": "Counting rules", "rpt_funnel": "Report"},
}
COPIES = [(r"^numbered as \($", 9), (r"^from numbered$", 2)]
LATEST = [(r"^(numbered|latest|from_latest) as \($", 9), (r"^from (numbered|latest|from_latest)", 2)]
# which lines of a model the page shows (first line, how many), and which of them carry the idea
SHOW = {
    "stg_marketplace__work_order_changes": (COPIES, "partition by|where copy_number"),
    "stg_marketplace__assignment_changes": (COPIES, "partition by|where copy_number"),
    "stg_marketplace__feedback": (COPIES, "partition by|where copy_number"),
    "stg_marketplace__buyers": (LATEST, "partition by|where version"),
    "stg_marketplace__providers": (LATEST, "partition by|where version"),
    "int_work_orders_latest": ([(r"^from_latest as \($", 11), (r"^where latest", 1)], "partition by|where latest"),
    "int_assignments_latest": (LATEST, "partition by|where version"),
    "int_work_order_status_history": ([(r"^        lag\(status\) over", 4), (r"^-- Most changes touch pay", 9)], "lag\\(status|previous_status <> status"),
    "int_work_order_milestones": ([(r"^    select$", 11)], "first_available_at|first_assigned_at"),
    "int_data_window": ([(r"^select$", 5)], "known_until_at"),
    "int_report_periods": ([(r"^\{% set windows", 1), (r"^\{% for days", 9)], "starts_on|ends_on"),
    "int_reliability_daily": ([(r"^visits as \($", 22)], "as backouts,|check_ins_on_time"),
    "int_funnel_cohorts": ([(r"^from work_orders$", 9)], "between"),
    "dim_buyers": ([(r"^first_work as \($", 10)], "first_work_order_at"),
    "dim_metros": ([(r"^select$", 12)], "as rollout_group"),
    "dim_providers": ([(r"^skills as \($", 12)], "skill_count"),
    "fct_work_orders": ([(r"as was_published,$", 9)], "is_old_enough_for_fill_rate|was_filled_in_window"),
    "fct_assignments": ([(r"assignment_status = 'backed_out'\"\) \}\} as was_backed_out", 13)], "as was_backed_out,|as was_on_time|as was_done_in_one_visit|as has_good_rating"),
    "rpt_marketplace_health": ([(r"^select$", 20)], ""),
    "rpt_funnel": ([(r"^select$", 7)], ""),
    "rpt_reliability_health": ([(r"sum\(visits_due\) as visits_due", 15)], ""),
}
# the line of the report that makes each number on the dashboard, in the order of the four numbers
NUMBERS = {"rpt_marketplace_health": ["as fill_rate", "as median_minutes_to_assign", "as work_orders_published"], "rpt_reliability_health": ["as on_time_rate", "as backout_rate", "as first_visit_rate", "as good_rating_rate"],
           "rpt_funnel": [r"counts\.\*", "as assigned_rate", "as work_done_rate", "as approved_rate"]}
MACRO = {"rpt_reliability_health": "macros/reliability_measures.sql"}
# tests written by hand, in one short sentence
SAYS = {
    "all_regions_is_the_sum_of_the_regions": 'The six regions together give the "All regions" row.',
    "report_matches_the_fact_table": "The number on the dashboard, counted a second time straight from the jobs.",
    "status_history_matches_the_change_rows": "The short nightly run gives the same history as a full rebuild.",
    "no_work_order_is_lost_between_layers": "Every job in the raw data comes out at the end, once.",
    "lifecycle_steps_are_in_order": "The steps of a job are in order: published, assigned, done, approved, paid.",
    "funnel_adds_up": "The funnel adds up: every job is paid, lost or still moving.",
    "on_time_has_15_minutes_of_grace": "A technician who checks in up to 15 minutes late counts as on time.",
    "the_first_publish_and_the_first_technician_count": "Published twice, two technicians: the first of each counts.",
    "pay_changes_are_no_status_changes_and_late_rows_find_their_place": "A change of pay is no change of status, and a late row finds its place.",
}
def sentence(t):
    if t["name"] in SAYS: return SAYS[t["name"]]
    says = re.sub(r"ref\('([^']+)'\)", r"\1", t["says"]).replace("stg_marketplace__", "stg_")
    return says if t["kind"] == "data test" else re.split(r"(?<=[.!?]) (?=[A-Z])", says)[0]
def code(x):
    """The lines worth reading: [line number, text, 1 when it carries the idea, which number on the dashboard it makes]."""
    file = MACRO.get(x["name"], x["file"]); lines = (ROOT / "warehouse" / file).read_text().splitlines(); parts, idea = SHOW.get(x["name"], ([(r"^select", 16)], "")); out = []
    for start, n in parts:
        hits = [i for i, l in enumerate(lines) if re.search(start, l)]; assert hits, f"{file}: no line {start}"
        i = hits[-1] if start == r"^select$" else hits[0]
        out += [[i + k + 1, l] for k, l in enumerate(lines[i:i + n])]
    out = [l for l in out if l[1].strip()]; pad = min(len(l[1]) - len(l[1].lstrip()) for l in out); nums = NUMBERS.get(x["name"], [])
    for l in out:
        l[1] = l[1][pad:]; l += [int(bool(idea and re.search(idea, l[1]))), next((k for k, r in enumerate(nums) if re.search(r, l[1])), -1)]
    assert len([l for l in out if l[3] >= 0]) == len(nums), f"{file}: a number of the dashboard has no line"
    return file, out
NOTES = {"rpt_marketplace_health": "The dashboard does not calculate. Every number it shows is one cell of this table.", "rpt_funnel": "How many jobs reached each step, and how many were lost there.", "rpt_reliability_health": "One row per time window, region, type of work and tenure.",
         "int_work_order_milestones": "When each job first reached each step, and how often it went back.", "dim_providers": "One row per technician."}
def notes(x):
    if x["name"] in NOTES: return NOTES[x["name"]]
    text = []
    for l in (ROOT / "warehouse" / x["file"]).read_text().splitlines():
        if l.startswith("-- "): text.append(l[3:].strip())
        elif text: break
    return " ".join(text[:2])
def sample(x):
    """A few real rows of a raw table. For the change tables: one job, with a row that arrived twice."""
    t = x["relation"]; cols = [r[0] for r in rows(f"describe {t}")]; key = {"work_orders": "work_order_id", "assignments": "assignment_id"}.get(x["name"])
    if key:
        pick = ["op", key, "status", "pay_amount" if key == "work_order_id" else "provider_id", "cdc_at", "_loaded_at"]
        one = rows(f"with d as (select {key} k, count(*) n, count(distinct cdc_seq) u from {t} group by 1) select k from d where n = u + 1 and n between 6 and 9 order by k desc limit 1")[0][0]
        got = rows(f"select {', '.join(pick)}, cdc_seq from {t} where {key} = {one} order by cdc_seq, _loaded_at limit 8"); seqs = [g[-1] for g in got]
        return {"head": pick, "body": [[str(v)[:16] for v in g[:-1]] for g in got], "twice": [i for i, q in enumerate(seqs) if seqs.count(q) > 1]}
    pick = [c for c in cols if c not in ("op", "cdc_seq", "cdc_at", "dt", "_loaded_at")][:5]
    return {"head": pick, "body": [[str(v)[:22] for v in g] for g in rows(f"select {', '.join(pick)} from {t} order by 1 limit 6")], "twice": []}
behind, models = {}, {}
for key, way in WAY.items():
    up = upstream(list(way)[-1]); steps = []
    for i in sorted(up):
        x = nodes[i]; name = short(x["name"])
        if name in models or x["layer"] == "exposure": continue
        own = sorted((t for t in proj["tests"] if i in t["on"]), key=lambda t: (t["kind"] == "data test", t["kind"] == "unit test")); assert all(t["status"] == "pass" for t in own)
        m = models[name] = {"rows": x.get("rows"), "tests": [sentence(t) for t in own], "from": [short(nodes[d]["name"]) for d in x["depends_on"] if d in nodes]}
        if x["kind"] == "model": m["says"] = notes(x); m["file"], m["sql"] = code(x)
        else: m["says"] = re.split(r"(?<=[.!?]) (?=[A-Z])", x["description"].strip())[0].replace(" of the made-up marketplace", ""); m["file"] = x["relation"]; m["table"] = sample(x)
    behind[key] = {"models": len([i for i in up if nodes[i]["kind"] == "model"]), "tests": len([t for t in proj["tests"] if set(t["on"]) & up]), "way": [[short(n), word] for n, word in way.items()]}

data = {"regions": REGIONS, "types": TYPES, "from": str(start), "to": str(end), "story": story, "dots": dots,
        "weeks": weeks, "market": market, "marketWeekly": market_w, "waiting": waiting, "reliability": reliab, "reliabilityWeekly": reliab_w, "bands": bands,
        "funnel": funnel, "losses": losses, "behind": behind, "models": models}
OUT.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
print(f"{OUT.name}: {OUT.stat().st_size / 1000:.0f} KB, {story['jobs']} dots, {story['rate']:.1%} covered, weak spot {worst[1]} in {worst[0]}")
