#!/usr/bin/env python3
"""One night's run from start to end. The GitHub Action calls this, and so can you.

    python pipeline/run.py                      # make up yesterday, load it, run dbt, write the page
    python pipeline/run.py --through 2026-12-23
    python pipeline/run.py --full-refresh       # throw the warehouse away and build it again from the first day

Steps: make up the new day, load it into the raw schema, check that it arrived (dbt source freshness),
build and test everything (dbt build), compile every model for Redshift, cut the numbers for the page, put the page together.
If a model, a test or the cut fails, this script stops with an error and writes no page. The page of the night before stays.
"""
from __future__ import annotations

import argparse
import datetime as dt
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECT = ROOT / "warehouse"
DBT = os.environ.get("DBT", "dbt")
PY = sys.executable


def step(title: str, command: list[str], cwd: Path = ROOT, fatal: bool = True) -> int:
    print(f"\n== {title}\n   $ {' '.join(command)}", flush=True)
    started = time.time()
    done = subprocess.run(command, cwd=cwd, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    tail = "\n".join(done.stdout.strip().splitlines()[-14:])
    print("   " + tail.replace("\n", "\n   "), flush=True)
    print(f"   -> {'ok' if done.returncode == 0 else 'FAILED'} in {time.time() - started:.1f} s", flush=True)
    if done.returncode and fatal:
        print(f"\n{title}: failed. No page was written, the one from the night before stays.", flush=True)
        sys.exit(done.returncode)
    return done.returncode


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--through", help="last day to load, YYYY-MM-DD (default: yesterday, UTC)")
    ap.add_argument("--full-refresh", action="store_true")
    ap.add_argument("--skip-site", action="store_true", help="stop after the warehouse, write no page")
    args = ap.parse_args()
    through = args.through or (dt.datetime.now(dt.timezone.utc).date() - dt.timedelta(days=1)).isoformat()
    refresh = ["--full-refresh"] if args.full_refresh else []
    here = ["--profiles-dir", "."]

    step("Make up the marketplace through " + through, [PY, "pipeline/generate.py", "--through", through])
    step("Load the new days into the raw schema", [PY, "pipeline/load.py", *refresh])
    if not (PROJECT / "dbt_packages").exists():
        step("Install dbt packages", [DBT, "deps", *here], PROJECT)
    step("Did the new day arrive? (dbt source freshness)", [DBT, "source", "freshness", *here], PROJECT, fatal=False)
    (PROJECT / "target" / "build_results.json").unlink(missing_ok=True)
    step("Build and test everything (dbt build)", [DBT, "build", *here, *refresh], PROJECT)
    # later dbt commands write their own results over this file
    shutil.copyfile(PROJECT / "target" / "run_results.json", PROJECT / "target" / "build_results.json")
    shutil.rmtree(PROJECT / "target_redshift", ignore_errors=True)
    step("Compile every model for Redshift, without a cluster",
         [DBT, "compile", *here, "--target", "redshift", "--vars", "{offline: true}", "--target-path", "target_redshift"], PROJECT)
    if args.skip_site:
        return
    step("Cut the numbers for the page", [PY, "pipeline/cut_data.py"])
    step("Put the page together", [PY, "pipeline/build_site.py"])


if __name__ == "__main__":
    main()
