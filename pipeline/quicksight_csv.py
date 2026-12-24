#!/usr/bin/env python3
"""Write three tables of the warehouse as CSV files, to load into Amazon QuickSight by hand: local/quicksight/.

Only rows the dashboards count: work orders that are at least 24 hours old, visits whose time has passed.
So a dashboard built on these files shows the same numbers as the page on the same day.

    python pipeline/run.py               # first: the warehouse
    python pipeline/quicksight_csv.py    # then: local/quicksight/*.csv
"""
from __future__ import annotations

import os
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
WAREHOUSE = Path(os.environ.get("WAREHOUSE_PATH", ROOT / ".warehouse" / "marketplace.duckdb"))
OUT = ROOT / "local" / "quicksight"
FILES = {
    "work_orders.csv": """select work_order_id, first_available_date as published_date, region, metro_name, type_of_work_name as type_of_work, buyer_segment,
                                 publish_mode, offered_pay, counter_offers, minutes_to_first_assignment,
                                 coalesce(minutes_to_first_assignment, 100000000) as minutes_to_assign_or_never,
                                 was_filled_in_window, was_ever_assigned, had_counter_offer, rollout_group, current_status
                          from marts.fct_work_orders where was_published = 1 and is_old_enough_for_fill_rate = 1 order by first_available_at""",
    "assignments.csv": """select assignment_id, work_order_id, provider_id, visit_due_date, region, metro_name, type_of_work_name as type_of_work, tenure_band,
                                 outcome, minutes_after_start, visits, rating, was_backed_out, was_backed_out_early, was_backed_out_late,
                                 was_no_show, was_checked_in, was_on_time, was_approved, was_done_in_one_visit, has_rating, has_good_rating
                          from marts.fct_assignments where is_visit_due = 1 order by scheduled_start_at""",
    "technician_scores.csv": """select provider_id, home_metro_name, home_region, provider_status, days_since_joined, skills, assignments_counted, backouts,
                                       visits_counted, late_starts, ratings_counted, good_ratings, average_rating, timeliness_score, backout_score,
                                       satisfaction_score, reliability_score, score_band, score_band_order
                                from reporting.rpt_provider_scorecard order by provider_id""",
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(str(WAREHOUSE), read_only=True)
    for name, query in FILES.items():
        con.execute(f"copy ({query}) to '{OUT / name}' (header, delimiter ',')")
        print(f"  {name:24} {(OUT / name).stat().st_size / 1024:>8,.0f} KB")
    day = con.execute("select max(dt) from raw._loads").fetchone()[0]
    print(f"local/quicksight/: data to {day}")


if __name__ == "__main__":
    main()
