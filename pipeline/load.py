#!/usr/bin/env python3
"""Load the landing files into the raw schema of the warehouse, one day at a time.

This is the "E and L" that sits in front of dbt. Each landing folder (dt=YYYY-MM-DD) is loaded once.
A table of loads remembers what is in, so a second run adds only the new days.
The load time written to each row is the night after its day, not the clock of this machine:
a full rebuild and a night-by-night build give the same rows.

    python pipeline/load.py                 # add the days that are not in yet
    python pipeline/load.py --full-refresh  # drop the raw schema first
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
WAREHOUSE = Path(os.environ.get("WAREHOUSE_PATH", ROOT / ".warehouse" / "marketplace.duckdb"))
STORAGE = os.environ.get("WAREHOUSE_STORAGE_VERSION", "v1.4.0")
TABLES = ["work_orders", "assignments", "payments", "feedback", "providers", "provider_skills", "buyers", "demo_ad_spend", "demo_ai_calls", "demo_brand_mentions"]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--landing", default=str(ROOT / "landing"))
    ap.add_argument("--full-refresh", action="store_true")
    args = ap.parse_args()
    WAREHOUSE.parent.mkdir(parents=True, exist_ok=True)
    # dbt brings its own DuckDB, which may be older than the one installed here. The file format is pinned so both can open it.
    con = duckdb.connect(str(WAREHOUSE), config={"storage_compatibility_version": STORAGE})
    if args.full_refresh:
        con.execute("drop schema if exists raw cascade")
    con.execute("create schema if not exists raw")
    con.execute("create table if not exists raw._loads (table_name varchar, dt date, row_count bigint, loaded_at timestamp)")
    report = {"tables": {}, "days": []}
    for table in TABLES:
        folder = Path(args.landing) / table
        have = {r[0] for r in con.execute("select dt from raw._loads where table_name = ?", [table]).fetchall()}
        todo = sorted(d for d in (p.name.removeprefix("dt=") for p in folder.glob("dt=*")) if d not in {str(h) for h in have})
        rows = 0
        for day in todo:
            source = f"read_parquet('{folder}/dt={day}/*.parquet', hive_partitioning = false)"
            stamp = f"cast(date '{day}' as timestamp) + interval '1 day 10 minutes'"
            exists = con.execute("select count(*) from information_schema.tables where table_schema = 'raw' and table_name = ?", [table]).fetchone()[0]
            verb = f"insert into raw.{table}" if exists else f"create table raw.{table} as"
            con.execute(f"{verb} select *, {stamp} as _loaded_at from {source}")
            n = con.execute(f"select count(*) from {source}").fetchone()[0]
            con.execute(f"insert into raw._loads values (?, ?, ?, {stamp})", [table, day, n])
            rows += n
        report["tables"][table] = {"days_loaded": len(todo), "rows_loaded": rows}
        if todo:
            report["days"] = sorted(set(report["days"]) | set(todo))
        print(f"  raw.{table:16} +{len(todo):>3} days  +{rows:>8,} rows")
    total = con.execute("select count(distinct dt), min(dt), max(dt) from raw._loads").fetchone()
    report.update(days_in_warehouse=total[0], first_day=str(total[1]), last_day=str(total[2]), new_days=len(report.pop("days")))
    report["mode"] = "incremental" if 0 < report["new_days"] < total[0] else "full" if report["new_days"] else "nothing new"
    (WAREHOUSE.parent / "load_report.json").write_text(json.dumps(report, indent=1))
    print(f"warehouse {WAREHOUSE.name}: {total[0]} days, {total[1]} to {total[2]} ({report['mode']}, {report['new_days']} new)")


if __name__ == "__main__":
    main()
