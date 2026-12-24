#!/usr/bin/env python3
"""Make up a field service marketplace, day by day.

Everything here is invented. The same seed and the same dates always give the same rows,
so a full rebuild and a night-by-night build end with the same warehouse.

The files look like what a change-data-capture load (AWS DMS style) leaves in a data lake:
one row per change, with an operation (I = insert, U = update), a commit time and a
sequence number, one folder per table and day:

    landing/<table>/dt=YYYY-MM-DD/data_0.parquet

Two things real loads do are built in on purpose: a few rows arrive one day late,
and a few arrive twice. The staging models have to deal with both.

    python pipeline/generate.py --through 2026-12-23
    python pipeline/generate.py seeds        # reference tables for dbt
"""
from __future__ import annotations

import argparse
import bisect
import csv
import datetime as dt
import math
import random
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = "marketplace-1"
START = dt.date(2026, 7, 6)            # a Monday: the first day of the made-up history
HORIZON = 730                          # the world (buyers, technicians) is fixed this many days ahead
RELEASE = dt.date(2026, 11, 16)        # made-up feature release: pay guidance when a work order is published
RELEASE_REGIONS = ("Northeast", "Midwest", "Pacific")   # first wave of the rollout
EPOCH = dt.datetime(1970, 1, 1)

# code, name, region, share of demand, local cost level
METROS = [
    ("NYC", "New York", "Northeast", 1.60, 1.22), ("BOS", "Boston", "Northeast", 0.80, 1.15), ("PHL", "Philadelphia", "Northeast", 0.80, 1.05),
    ("ATL", "Atlanta", "Southeast", 1.10, 0.98), ("MIA", "Miami", "Southeast", 0.80, 1.00), ("CLT", "Charlotte", "Southeast", 0.60, 0.95),
    ("CHI", "Chicago", "Midwest", 1.30, 1.05), ("MSP", "Minneapolis", "Midwest", 0.70, 1.00), ("DET", "Detroit", "Midwest", 0.60, 0.95),
    ("DFW", "Dallas", "South Central", 1.20, 0.97), ("HOU", "Houston", "South Central", 1.00, 0.96), ("AUS", "Austin", "South Central", 0.50, 1.00),
    ("DEN", "Denver", "Mountain", 0.60, 1.02), ("PHX", "Phoenix", "Mountain", 0.70, 0.97), ("SLC", "Salt Lake City", "Mountain", 0.35, 0.95),
    ("LAX", "Los Angeles", "Pacific", 1.40, 1.18), ("SEA", "Seattle", "Pacific", 0.70, 1.14), ("SFO", "San Francisco", "Pacific", 0.80, 1.25),
]
# code, name, share of demand, usual pay (USD), usual hours on site, how often work is sent back, how often a second visit is needed
TYPES = [
    ("pos", "Point of sale", 0.24, 165, 2.0, 0.045, 0.04),
    ("net", "Networking", 0.22, 210, 2.5, 0.060, 0.06),
    ("cab", "Cabling", 0.16, 260, 4.0, 0.075, 0.08),
    ("avs", "AV and signage", 0.14, 230, 3.0, 0.065, 0.07),
    ("sec", "Security cameras", 0.12, 240, 3.5, 0.070, 0.07),
    ("dsk", "Desktop and printer", 0.12, 130, 1.5, 0.035, 0.03),
]
SEGMENTS = [("Enterprise", 0.12), ("Mid-market", 0.38), ("Small business", 0.50)]
INDUSTRIES = {   # which types of work an industry asks for
    "Retail": {"pos": 5, "net": 2, "avs": 2, "sec": 1, "dsk": 1, "cab": 1},
    "Restaurants": {"pos": 6, "net": 2, "avs": 1, "sec": 1},
    "Telecom": {"net": 5, "cab": 4, "sec": 1},
    "Hospitality": {"avs": 4, "net": 3, "pos": 2, "sec": 2, "cab": 1},
    "Healthcare": {"dsk": 4, "net": 3, "sec": 2, "cab": 2, "avs": 1},
    "Financial services": {"sec": 4, "net": 3, "dsk": 3, "cab": 1},
}
# Supply compared with demand. 1 = enough technicians. These cells are short on purpose, so that coverage has a story.
THIN = {("DEN", "cab"): 0.30, ("PHX", "cab"): 0.28, ("SLC", "cab"): 0.22, ("SEA", "sec"): 0.55, ("SFO", "sec"): 0.60, ("LAX", "sec"): 0.68,
        ("MIA", "net"): 0.62, ("DFW", "avs"): 0.42, ("HOU", "avs"): 0.40, ("AUS", "avs"): 0.38}
RECRUITED = {("DFW", "avs"): 16, ("HOU", "avs"): 14, ("AUS", "avs"): 7}     # technicians who join in a recruiting drive
RECRUIT_DAYS = (91, 103)                                                  # 5 to 17 October 2026
HOUR_WEIGHTS = [.6, .4, .25, .15, .1, .08, .08, .08, .1, .12, .2, .4, .8, 1.6, 2.4, 2.8, 2.8, 2.6, 2.6, 2.4, 2.2, 1.8, 1.3, .9]
WEEKDAY = [1.15, 1.20, 1.20, 1.15, 1.00, 0.34, 0.24]
HOLIDAYS = {dt.date(2026, 9, 7): .45, dt.date(2026, 11, 26): .30, dt.date(2026, 11, 27): .55, dt.date(2026, 12, 24): .60, dt.date(2026, 12, 25): .22,
            dt.date(2026, 12, 31): .65, dt.date(2027, 1, 1): .25, dt.date(2027, 1, 18): .7, dt.date(2027, 2, 15): .7, dt.date(2027, 5, 31): .45, dt.date(2027, 7, 5): .4}
BASE_PER_DAY = 236
PROVIDER_BASE = 150


def R(*key) -> random.Random:
    """A random stream of its own for every thing that is made up, so the order of the work never matters."""
    return random.Random("|".join(str(k) for k in (SEED, *key)))


def lognorm(r: random.Random, median: float, sigma: float) -> float:
    return median * math.exp(r.gauss(0, sigma))


def poisson(r: random.Random, lam: float) -> int:
    if lam <= 0:
        return 0
    limit, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= r.random()
        if p <= limit:
            return k
        k += 1


def weighted(r: random.Random, items, weights):
    x, acc = r.random() * sum(weights), 0.0
    for item, w in zip(items, weights):
        acc += w
        if x < acc:
            return item
    return items[-1]


def day_start(day_idx: int) -> dt.datetime:
    return dt.datetime.combine(START + dt.timedelta(days=day_idx), dt.time())


class World:
    """Buyers and technicians. Fixed for the whole horizon, so every night sees the same people."""

    def __init__(self):
        self.metro = {m[0]: m for m in METROS}
        self.type = {t[0]: t for t in TYPES}
        self.providers, self.pool = self._providers()
        self.buyers, self.buyer_days, self.buyer_cum = self._buyers()

    # ---- technicians
    def _providers(self):
        r, out, pid = R("providers"), [], 20000
        for code, _, _, demand, _ in METROS:
            for t in TYPES:
                want = PROVIDER_BASE * demand * t[2] * THIN.get((code, t[0]), r.uniform(0.86, 1.22))
                for _ in range(max(2, round(want))):
                    pid += 1
                    out.append(self._provider(r, pid, code, t[0], None))
        for (code, skill), n in RECRUITED.items():
            for _ in range(n):
                pid += 1
                out.append(self._provider(r, pid, code, skill, r.randint(*RECRUIT_DAYS)))
        pool = {}
        for p in out:
            for skill in p["skills"]:
                pool.setdefault((p["metro"], skill), []).append(p)
        cells = {}
        for key, members in pool.items():
            members.sort(key=lambda p: (p["join_day"], p["id"]))
            cum, acc = [], 0.0
            for p in members:
                acc += p["activity"] * (1.0 if p["skills"][0] == key[1] else 0.45)   # a second skill counts for less
                cum.append(acc)
            cells[key] = ([p["join_day"] for p in members], cum, members)
        return out, cells

    def _provider(self, r, pid, metro, skill, join_day):
        if join_day is None:
            join_day = -r.randint(20, 900) if r.random() < 0.80 else r.randint(0, HORIZON)
        skills = [skill]
        if r.random() < 0.34:
            other = weighted(r, [t[0] for t in TYPES], [t[2] for t in TYPES])
            if other != skill and THIN.get((metro, other), 1) >= 0.7:
                skills.append(other)
        flaky = r.random() < 0.06
        return {
            "id": pid, "metro": metro, "skills": skills, "join_day": join_day,
            "joined_at": day_start(join_day) + dt.timedelta(minutes=r.randrange(1440)),
            "activity": lognorm(r, 1.0, 0.9),
            "punctual": r.betavariate(16, 1.8),
            "backout": r.betavariate(4, 18) if flaky else r.betavariate(1.3, 24),
            "no_show": 0.36 if flaky else 0.12,
            "quality": r.betavariate(12, 1.6),
            "quit_day": join_day + r.randint(60, 700) if r.random() < 0.10 else None,
        }

    def coverage(self, metro: str, skill: str, at: dt.datetime) -> float:
        """Technicians in this metro with this skill, compared with the usual demand. 1 = enough."""
        days, cum, _ = self.pool[(metro, skill)]
        k = bisect.bisect_right(days, (at.date() - START).days)
        have = cum[k - 1] if k else 0.0
        need = PROVIDER_BASE * self.metro[metro][3] * self.type[skill][2] * 1.5 * 0.80 * 1.18
        return max(0.05, have / need)

    def pick_provider(self, r, metro, skill, at, not_these=()):
        days, cum, members = self.pool[(metro, skill)]
        day = (at.date() - START).days
        k = bisect.bisect_right(days, day)
        for _ in range(8):
            p = members[min(k - 1, bisect.bisect_left(cum, r.random() * cum[k - 1], 0, k))]
            if p["id"] not in not_these and (p["quit_day"] is None or p["quit_day"] > day):
                return p
        return p

    # ---- buyers
    def _buyers(self):
        r, out = R("buyers"), []
        regions = sorted({m[2] for m in METROS})
        for n in range(260):
            segment = weighted(r, [s[0] for s in SEGMENTS], [s[1] for s in SEGMENTS])
            industry = r.choice(list(INDUSTRIES))
            if segment == "Enterprise":
                metros = r.sample([m[0] for m in METROS], r.randint(7, 18))
            elif segment == "Mid-market":
                home = r.sample(regions, r.randint(1, 2))
                metros = [m[0] for m in METROS if m[2] in home]
                metros = r.sample(metros, min(len(metros), r.randint(2, 5)))
            else:
                metros = [weighted(r, [m[0] for m in METROS], [m[3] for m in METROS])]
            mix = INDUSTRIES[industry]
            types = r.sample(list(mix), min(len(mix), r.randint(1, 3)))
            join_day = -r.randint(30, 1200) if r.random() < 0.82 else r.randint(0, HORIZON)
            out.append({
                "id": 5001 + n, "segment": segment, "industry": industry, "join_day": join_day,
                "signed_up_at": day_start(join_day) + dt.timedelta(minutes=r.randrange(1440)),
                "home_region": self.metro[metros[0]][2],
                "metros": metros, "metro_w": [self.metro[m][3] for m in metros],
                "types": types, "type_w": [mix[t] for t in types],
                "volume": lognorm(r, {"Enterprise": 14, "Mid-market": 3, "Small business": 1}[segment], 0.7),
                "p_routed": {"Enterprise": .46, "Mid-market": .26, "Small business": .10}[segment],
                "p_publish": {"Enterprise": .975, "Mid-market": .94, "Small business": .895}[segment],
                "draft_min": {"Enterprise": 6, "Mid-market": 18, "Small business": 35}[segment],
                "p_urgent": r.uniform(0.08, 0.30),
                "pay_bias": r.gauss(-0.02, 0.06),
                "picky": lognorm(r, 1.0, 0.35),
                "review_h": {"Enterprise": 30, "Mid-market": 16, "Small business": 9}[segment] * r.uniform(0.7, 1.4),
                "terms": r.choice({"Enterprise": [14, 30, 30], "Mid-market": [7, 14, 14], "Small business": [3, 7, 7]}[segment]),
                "adopts": r.randint(0, 10) if r.random() < 0.85 else None,     # days after the release until this buyer uses pay guidance
            })
        out.sort(key=lambda b: (b["join_day"], b["id"]))
        cum, acc = [], 0.0
        for b in out:
            acc += b["volume"]
            cum.append(acc)
        return out, [b["join_day"] for b in out], cum

    def pick_buyer(self, r, day_idx):
        k = bisect.bisect_right(self.buyer_days, day_idx)
        return self.buyers[min(k - 1, bisect.bisect_left(self.buyer_cum, r.random() * self.buyer_cum[k - 1], 0, k))]


class Changes:
    """Collects change rows the way a replication task would write them."""

    COLUMNS = {
        "work_orders": ["work_order_id", "buyer_id", "type_of_work", "metro_code", "publish_mode", "pay_type", "pay_amount", "est_hours",
                        "scheduled_start_at", "status", "status_changed_at", "counter_offers", "cancel_reason", "created_at", "updated_at"],
        "assignments": ["assignment_id", "work_order_id", "provider_id", "status", "assigned_at", "scheduled_start_at", "checked_in_at", "checked_out_at", "visits",
                        "backout_type", "backed_out_at", "updated_at"],
        "payments": ["payment_id", "work_order_id", "provider_id", "amount", "service_fee", "status", "initiated_at", "paid_at", "updated_at"],
        "feedback": ["feedback_id", "work_order_id", "provider_id", "rating", "blocked_provider", "created_at"],
        "providers": ["provider_id", "home_metro", "status", "joined_at", "updated_at"],
        "provider_skills": ["provider_id", "type_of_work", "added_at"],
        "buyers": ["buyer_id", "segment", "industry", "home_region", "signed_up_at"],
        # three small made-up tables for the side demos on the page: one row per day and thing, insert only
        "demo_ad_spend": ["row_id", "activity_date", "channel", "ad_cost", "clicks", "purchases", "revenue"],
        "demo_ai_calls": ["row_id", "activity_date", "service", "calls", "cost", "p50_ms", "p95_ms", "answers_rated", "answers_good"],
        "demo_brand_mentions": ["row_id", "activity_date", "brand", "positive", "neutral", "negative", "promoters", "passives", "detractors"],
    }
    KEY = {"work_orders": "work_order_id", "assignments": "assignment_id", "payments": "payment_id", "feedback": "feedback_id",
           "providers": "provider_id", "provider_skills": "provider_id", "buyers": "buyer_id",
           "demo_ad_spend": "row_id", "demo_ai_calls": "row_id", "demo_brand_mentions": "row_id"}

    def __init__(self, through: dt.date):
        self.through, self.rows, self.n = through, {t: [] for t in self.COLUMNS}, {}

    def put(self, table: str, op: str, at: dt.datetime, row: dict, tidy: bool = False):
        key = (table, row[self.KEY[table]])
        n = self.n[key] = self.n.get(key, 0) + 1
        r = R("land", table, row[self.KEY[table]], n)
        landed = at.date() + dt.timedelta(days=1 if r.random() < 0.004 and not tidy else 0)   # a few rows are a day late
        if landed > self.through:
            return
        seq = int((at - EPOCH).total_seconds() * 1000) * 1000 + n
        line = [op, at, seq, *(row.get(c) for c in self.COLUMNS[table]), landed]
        self.rows[table].append(line)
        if r.random() < 0.003 and not tidy:                                          # and a few arrive twice
            self.rows[table].append(line)


def simulate(day_idx: int, i: int, W: World, out: Changes):
    """One work order from draft to paid, or to wherever it gets stuck."""
    r = R("wo", day_idx, i)
    wid = 1_000_000 + day_idx * 1000 + i
    created = day_start(day_idx) + dt.timedelta(hours=weighted(r, range(24), HOUR_WEIGHTS), minutes=r.randrange(60), seconds=r.randrange(60))
    b = W.pick_buyer(r, day_idx)
    metro, skill = weighted(r, b["metros"], b["metro_w"]), weighted(r, b["types"], b["type_w"])
    region, kind = W.metro[metro][2], W.type[skill]
    routed = r.random() < b["p_routed"]
    u = r.random()
    lead_h = r.uniform(4, 30) if u < b["p_urgent"] else r.uniform(36, 168) if u < b["p_urgent"] + 0.62 else r.uniform(168, 504)
    sched = created + dt.timedelta(hours=lead_h)
    sched = sched.replace(minute=30 if sched.minute >= 30 else 0, second=0)
    if lead_h > 30:                                                                    # planned visits start in the working day
        sched = sched.replace(hour=r.randint(13, 22))
    hours = round(kind[4] * lognorm(r, 1.0, 0.2) * 2) / 2 or 0.5
    attract = math.exp(r.gauss(b["pay_bias"], 0.20))                                   # offered pay compared with the going rate
    pay_type = "hourly" if r.random() < 0.3 else "fixed"
    wo = {"work_order_id": wid, "buyer_id": b["id"], "type_of_work": skill, "metro_code": metro, "publish_mode": "routed" if routed else "open",
          "pay_type": pay_type, "pay_amount": 0.0, "est_hours": hours, "scheduled_start_at": sched, "status": "draft",
          "status_changed_at": created, "counter_offers": 0, "cancel_reason": None, "created_at": created, "updated_at": created}

    def price():
        wo["pay_amount"] = round(kind[3] * W.metro[metro][4] * (hours / kind[4]) ** 0.8 * attract / 5) * 5.0

    def change(at, **cols):
        assert at >= wo["updated_at"], f"work order {wid} goes back in time"
        wo.update(cols, updated_at=at)
        if "status" in cols:
            wo["status_changed_at"] = at
        out.put("work_orders", "U", at, wo)

    price()
    out.put("work_orders", "I", created, wo)

    # draft -> published or routed
    new_buyer = day_idx - b["join_day"] < 14
    if r.random() > b["p_publish"] - (0.07 if new_buyer else 0):
        if r.random() < 0.4:
            change(created + dt.timedelta(hours=r.uniform(20, 240)), status="cancelled", cancel_reason="draft_discarded")
        return
    t = created + dt.timedelta(minutes=min(7200, lognorm(r, b["draft_min"] * (1.8 if new_buyer else 1), 1.3)))
    treated = region in RELEASE_REGIONS and b["adopts"] is not None and t.date() >= RELEASE + dt.timedelta(days=b["adopts"])
    if treated:                                                                        # pay guidance lifts the low offers
        attract = max(attract, math.exp(r.gauss(0.02, 0.05)))
        price()
    if sched < t + dt.timedelta(hours=3):                                              # the draft sat too long: the buyer sets a new time
        sched = (t + dt.timedelta(hours=r.uniform(6, 72))).replace(minute=0, second=0)
    change(t, status="routed" if routed else "published", pay_amount=wo["pay_amount"], scheduled_start_at=sched)
    if r.random() < 0.012:                                                             # posted twice by mistake
        change(t + dt.timedelta(minutes=r.uniform(4, 40)), status="cancelled", cancel_reason="duplicate")
        return
    if r.random() < 0.025:                                                             # taken back to draft to fix something
        back = t + dt.timedelta(minutes=r.uniform(10, 120))
        change(back, status="draft")
        if r.random() > 0.8:
            if r.random() < 0.5:
                change(back + dt.timedelta(hours=r.uniform(1, 72)), status="cancelled", cancel_reason="buyer_cancelled")
            return
        t = back + dt.timedelta(minutes=lognorm(r, 45, 1.0))
        change(t, status="routed" if routed else "published")

    available, attempt, moved, used = t, 0, False, []
    while True:
        attempt += 1
        first = attempt == 1
        cover = W.coverage(metro, skill, available)
        x = 2.95 + 1.7 * math.log(cover) + 3.2 * math.log(attract) + (0.45 if routed and first else 0) - (0.5 if sched.weekday() >= 5 else 0) - (0 if first else 0.35)
        median = 85 * cover ** -1.15 * attract ** -1.6 * (0.55 if routed and first else 1) * (1.35 if available.weekday() >= 5 else 1)
        wait = dt.timedelta(minutes=lognorm(r, median, 1.2))
        fills = r.random() < 1 / (1 + math.exp(-x))
        deadline = sched - dt.timedelta(minutes=30)
        got = fills and available + wait < deadline
        end = available + wait if got else min(deadline, available + dt.timedelta(hours=48))
        waiting = []
        if routed and first and wait > dt.timedelta(hours=8) and r.random() < 0.55 and available + dt.timedelta(hours=10) < end:
            waiting.append((available + dt.timedelta(hours=r.uniform(8, 10)), "open"))    # nobody from the list took it: opened to everyone
        offers = min(4, poisson(r, 2.0 * max(0.0, 1.03 - attract))) if end > available else 0
        waiting += [(available + (end - available) * r.uniform(0.05, 0.95), "offer") for _ in range(offers)]
        for at, what in sorted(waiting):
            if what == "open":
                change(at, status="published")
            else:
                change(at, counter_offers=wo["counter_offers"] + 1)
        if not got:
            if not moved and r.random() < 0.35:                                        # the buyer moves the visit and tries again
                moved, at = True, max(deadline, wo["updated_at"]) + dt.timedelta(minutes=r.uniform(1, 60))
                sched += dt.timedelta(days=r.randint(2, 5))
                if r.random() < 0.5:
                    attract *= 1.1
                    price()
                change(at, scheduled_start_at=sched, pay_amount=wo["pay_amount"])
                available = at
                continue
            change(max(deadline, wo["updated_at"]) + dt.timedelta(minutes=r.uniform(1, 180)), status="cancelled", cancel_reason="no_provider")
            return
        at = available + wait
        if offers and r.random() < 0.5:                                                # a counter-offer is accepted
            attract *= r.uniform(1.06, 1.20)
            price()
        p = W.pick_provider(r, metro, skill, at, used)
        used.append(p["id"])
        aid = wid * 10 + attempt
        a = {"assignment_id": aid, "work_order_id": wid, "provider_id": p["id"], "status": "assigned", "assigned_at": at, "scheduled_start_at": sched, "checked_in_at": None,
             "checked_out_at": None, "visits": 0, "backout_type": None, "backed_out_at": None, "updated_at": at}
        out.put("assignments", "I", at, a)
        change(at, status="assigned", pay_amount=wo["pay_amount"])

        def assignment(when, **cols):
            assert when >= a["updated_at"], f"assignment {aid} goes back in time"
            a.update(cols, updated_at=when)
            out.put("assignments", "U", when, a)

        if r.random() < 0.012 and sched - at > dt.timedelta(hours=6):                  # the buyer's project is called off
            when = at + (sched - at) * r.uniform(0.1, 0.9)
            assignment(when, status="removed")
            change(when, status="cancelled", cancel_reason="buyer_cancelled")
            return
        new = (at - p["joined_at"]).days < 30
        risk = p["backout"] * (1.7 if new else 1) * (1.25 if sched - at > dt.timedelta(days=7) else 1) * (1.6 if HOLIDAYS.get(sched.date(), 1) < 0.6 else 1)
        if r.random() < min(0.6, risk):
            early_ok = sched - at > dt.timedelta(hours=30)
            how = "no_show" if r.random() < p["no_show"] else "early" if early_ok and r.random() < 0.62 else "late"
            if how == "early":
                when = at + (sched - dt.timedelta(hours=24) - at) * r.uniform(0.1, 1.0)
            elif how == "late":
                when = max(at + dt.timedelta(minutes=20), sched - dt.timedelta(hours=r.uniform(0.5, 24)))
            else:
                when = sched + dt.timedelta(minutes=r.uniform(45, 150))
            assignment(when, status="backed_out", backout_type=how, backed_out_at=when)
            change(when, status="published")
            if attempt >= 3 or r.random() < (0.12 if how == "early" else 0.25):
                change(when + dt.timedelta(minutes=r.uniform(5, 240)), status="cancelled", cancel_reason="provider_backout")
                return
            if how != "early" or sched - when < dt.timedelta(hours=12):
                sched += dt.timedelta(days=r.randint(1, 3))
                change(when + dt.timedelta(minutes=r.uniform(2, 50)), scheduled_start_at=sched)
            available, routed = wo["updated_at"], False
            continue

        # the visit
        on_time = r.random() < p["punctual"] * (0.93 if new else 1)
        late_min = r.uniform(-25, 10) if on_time else min(300, 16 + lognorm(r, 28, 0.9))
        check_in = sched + dt.timedelta(minutes=late_min)
        on_site = dt.timedelta(hours=hours * lognorm(r, 1.0, 0.25))
        check_out, visits = check_in + on_site, 1
        assignment(check_in, status="checked_in", checked_in_at=check_in, visits=1)
        if r.random() < kind[6] * (1.3 - 0.5 * p["quality"]):                          # parts missing: a second visit
            visits, check_out = 2, check_out + dt.timedelta(hours=r.uniform(18, 72)) + on_site / 2
        assignment(check_out, status="completed", checked_out_at=check_out, visits=visits)
        done = check_out + dt.timedelta(minutes=r.uniform(3, 45))
        change(done, status="work_done")
        review = done + dt.timedelta(hours=min(168, lognorm(r, b["review_h"], 0.9)))
        sent_back = r.random() < kind[5] * (1.9 - 1.1 * p["quality"]) * b["picky"] * (1.5 if visits > 1 else 1)
        if sent_back:                                                                  # the buyer marks the work incomplete
            change(review, status="assigned")
            assignment(review, status="checked_in")
            if r.random() < 0.6:
                visits += 1
                fixed = review + dt.timedelta(hours=r.uniform(20, 96))
            else:
                fixed = review + dt.timedelta(hours=r.uniform(1, 30))
            assignment(fixed, status="completed", checked_out_at=fixed, visits=visits)
            done = fixed + dt.timedelta(minutes=r.uniform(3, 45))
            change(done, status="work_done")
            review = done + dt.timedelta(hours=min(168, lognorm(r, b["review_h"], 0.9)))
        worked = (on_site.total_seconds() / 3600) * (1.5 if visits > 1 else 1)
        final = wo["pay_amount"] if pay_type == "fixed" else round(min(1.5, worked / hours) * wo["pay_amount"], 2)
        change(review, status="approved", pay_amount=final)
        pay = {"payment_id": wid, "work_order_id": wid, "provider_id": p["id"], "amount": final, "service_fee": round(final * 0.10, 2), "status": "pending",
               "initiated_at": review, "paid_at": None, "updated_at": review}
        out.put("payments", "I", review, pay)
        paid = review + dt.timedelta(days=b["terms"], hours=r.uniform(0, 20))
        pay.update(status="paid", paid_at=paid, updated_at=paid)
        out.put("payments", "U", paid, pay)
        change(paid, status="paid")
        if r.random() < 0.62:
            lateness = 0 if on_time else min(1.0, late_min / 60)
            stars = 4.75 - 1.1 * lateness - 0.9 * (visits > 1) - 0.8 * sent_back - 2.2 * (1 - p["quality"]) + r.gauss(0, 0.55)
            stars = max(1, min(5, round(stars)))
            said = review + dt.timedelta(hours=r.uniform(0.1, 72))
            out.put("feedback", "I", said, {"feedback_id": wid, "work_order_id": wid, "provider_id": p["id"], "rating": stars,
                                            "blocked_provider": stars <= 2 and r.random() < 0.25, "created_at": said})
        return


def per_day(day_idx: int) -> int:
    day = START + dt.timedelta(days=day_idx)
    season = 1.16 if dt.date(2026, 11, 9) <= day <= dt.date(2026, 12, 13) else 1.0     # busy weeks before the holidays
    mean = BASE_PER_DAY * WEEKDAY[day.weekday()] * (1 + 0.0011 * day_idx) * season * HOLIDAYS.get(day, 1.0)
    return max(3, min(990, round(lognorm(R("day", day_idx), mean, 0.06))))


def people(W: World, out: Changes):
    for b in W.buyers:
        out.put("buyers", "I", b["signed_up_at"], {"buyer_id": b["id"], "segment": b["segment"], "industry": b["industry"],
                                                    "home_region": b["home_region"], "signed_up_at": b["signed_up_at"]})
    for p in W.providers:
        row = {"provider_id": p["id"], "home_metro": p["metro"], "status": "active", "joined_at": p["joined_at"], "updated_at": p["joined_at"]}
        out.put("providers", "I", p["joined_at"], row)
        for skill in p["skills"]:
            out.put("provider_skills", "I", p["joined_at"], {"provider_id": p["id"], "type_of_work": skill, "added_at": p["joined_at"]})
        if p["quit_day"] is not None:
            at = day_start(p["quit_day"]) + dt.timedelta(hours=15)
            out.put("providers", "U", at, dict(row, status="inactive", updated_at=at))


def side_demos(out: Changes, days: int):
    """Three small made-up tables of other kinds of dashboards. Nothing here has to do with the marketplace."""
    channels = [("Meta", 2300, 0.92, 0.021, 64), ("Google", 1900, 1.35, 0.034, 71), ("TikTok", 900, 0.48, 0.011, 52),
                ("Bing", 420, 1.10, 0.030, 68), ("X", 260, 0.71, 0.014, 58)]            # name, daily cost, cost per click, purchases per click, order value
    services = [("Chat assistant", 5200, 0.0042, 900, 2600, 0.90), ("Speech to text", 1400, 0.0190, 1500, 4200, 0.93),
                ("Document summaries", 800, 0.0310, 3800, 9500, 0.88)]                  # name, calls a day, cost per call, p50 ms, p95 ms, good answers
    brands = [("Our brand", 420, 0.44, 0.17), ("Competitor A", 610, 0.36, 0.24), ("Competitor B", 300, 0.40, 0.20), ("Competitor C", 180, 0.33, 0.27)]
    for d in range(days):
        day = START + dt.timedelta(days=d)
        at = day_start(d) + dt.timedelta(hours=23, minutes=59)
        weekend = 0.82 if day.weekday() >= 5 else 1.0
        for i, (name, cost, cpc, rate, value) in enumerate(channels):
            r = R("ads", d, name)
            push = 1.45 if name in ("Meta", "TikTok") and dt.date(2026, 11, 20) <= day <= dt.date(2026, 11, 30) else 1.0    # a sale week
            spend = cost * push * (1 + 0.0015 * d) * lognorm(r, 1.0, 0.10)
            clicks = spend / (cpc * lognorm(r, 1.0, 0.08))
            buys = clicks * rate * weekend * (1.25 if push > 1 else 1) * lognorm(r, 1.0, 0.12)
            out.put("demo_ad_spend", "I", at, {"row_id": d * 10 + i, "activity_date": day, "channel": name, "ad_cost": round(spend, 2), "clicks": round(clicks),
                                               "purchases": round(buys), "revenue": round(round(buys) * value * lognorm(r, 1.0, 0.07), 2)}, tidy=True)
        for i, (name, calls, unit, p50, p95, good) in enumerate(services):
            r = R("ai", d, name)
            cheaper = 0.72 if name == "Chat assistant" and day >= dt.date(2026, 10, 19) else 1.0       # answers that repeat are kept, not asked again
            slow = 2.6 if day == dt.date(2026, 12, 3) and name != "Document summaries" else 1.0          # one bad day at a supplier
            n = round(calls * (0.55 if day.weekday() >= 5 else 1.0) * (1 + 0.002 * d) * lognorm(r, 1.0, 0.07))
            rated = round(n * 0.08 * lognorm(r, 1.0, 0.1))
            out.put("demo_ai_calls", "I", at, {"row_id": d * 10 + i, "activity_date": day, "service": name, "calls": n,
                                               "cost": round(n * unit * cheaper * lognorm(r, 1.0, 0.05), 2), "p50_ms": round(p50 * lognorm(r, 1.0, 0.05) * (1.3 if slow > 1 else 1)),
                                               "p95_ms": round(p95 * slow * lognorm(r, 1.0, 0.09)), "answers_rated": rated,
                                               "answers_good": round(rated * min(0.99, good * lognorm(r, 1.0, 0.025) * (0.93 if slow > 1 else 1)))}, tidy=True)
        for i, (name, mentions, pos, neg) in enumerate(brands):
            r = R("brand", d, name)
            trouble = name == "Our brand" and dt.date(2026, 9, 14) <= day <= dt.date(2026, 9, 24)      # a delivery problem that people talked about
            launch = name == "Our brand" and day >= dt.date(2026, 11, 2)                                # a product launch
            total = mentions * (1.9 if trouble else 1.25 if launch else 1.0) * lognorm(r, 1.0, 0.14)
            bad = neg * (2.4 if trouble else 0.85 if launch else 1.0) * lognorm(r, 1.0, 0.10)
            fine = pos * (0.7 if trouble else 1.12 if launch else 1.0) * lognorm(r, 1.0, 0.08)
            answers = round(30 * lognorm(r, 1.0, 0.2)) if name == "Our brand" else 0
            promoters = round(answers * (0.38 if trouble else 0.55 if launch else 0.49) * lognorm(r, 1.0, 0.08))
            detractors = round(answers * (0.30 if trouble else 0.13 if launch else 0.17) * lognorm(r, 1.0, 0.12))
            out.put("demo_brand_mentions", "I", at, {"row_id": d * 10 + i, "activity_date": day, "brand": name, "positive": round(total * min(0.9, fine)),
                                                     "negative": round(total * min(0.9, bad)), "neutral": round(total * max(0.05, 1 - min(0.9, fine) - min(0.9, bad))),
                                                     "promoters": promoters, "passives": max(0, answers - promoters - detractors), "detractors": detractors}, tidy=True)


TYPES_SQL = {
    "work_orders": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, work_order_id BIGINT, buyer_id INTEGER, type_of_work VARCHAR, metro_code VARCHAR, "
                   "publish_mode VARCHAR, pay_type VARCHAR, pay_amount DECIMAL(10,2), est_hours DECIMAL(5,1), scheduled_start_at TIMESTAMP, status VARCHAR, "
                   "status_changed_at TIMESTAMP, counter_offers INTEGER, cancel_reason VARCHAR, created_at TIMESTAMP, updated_at TIMESTAMP, dt DATE",
    "assignments": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, assignment_id BIGINT, work_order_id BIGINT, provider_id INTEGER, status VARCHAR, "
                   "assigned_at TIMESTAMP, scheduled_start_at TIMESTAMP, checked_in_at TIMESTAMP, checked_out_at TIMESTAMP, visits INTEGER, backout_type VARCHAR, backed_out_at TIMESTAMP, "
                   "updated_at TIMESTAMP, dt DATE",
    "payments": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, payment_id BIGINT, work_order_id BIGINT, provider_id INTEGER, amount DECIMAL(10,2), "
                "service_fee DECIMAL(10,2), status VARCHAR, initiated_at TIMESTAMP, paid_at TIMESTAMP, updated_at TIMESTAMP, dt DATE",
    "feedback": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, feedback_id BIGINT, work_order_id BIGINT, provider_id INTEGER, rating INTEGER, "
                "blocked_provider BOOLEAN, created_at TIMESTAMP, dt DATE",
    "providers": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, provider_id INTEGER, home_metro VARCHAR, status VARCHAR, joined_at TIMESTAMP, "
                 "updated_at TIMESTAMP, dt DATE",
    "provider_skills": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, provider_id INTEGER, type_of_work VARCHAR, added_at TIMESTAMP, dt DATE",
    "buyers": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, buyer_id INTEGER, segment VARCHAR, industry VARCHAR, home_region VARCHAR, "
              "signed_up_at TIMESTAMP, dt DATE",
    "demo_ad_spend": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, row_id INTEGER, activity_date DATE, channel VARCHAR, ad_cost DECIMAL(12,2), clicks INTEGER, "
                     "purchases INTEGER, revenue DECIMAL(12,2), dt DATE",
    "demo_ai_calls": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, row_id INTEGER, activity_date DATE, service VARCHAR, calls INTEGER, cost DECIMAL(12,2), "
                     "p50_ms INTEGER, p95_ms INTEGER, answers_rated INTEGER, answers_good INTEGER, dt DATE",
    "demo_brand_mentions": "op VARCHAR, cdc_at TIMESTAMP, cdc_seq BIGINT, row_id INTEGER, activity_date DATE, brand VARCHAR, positive INTEGER, neutral INTEGER, "
                           "negative INTEGER, promoters INTEGER, passives INTEGER, detractors INTEGER, dt DATE",
}


def write(out: Changes, landing: Path):
    import duckdb

    con = duckdb.connect()
    if landing.exists():
        shutil.rmtree(landing)
    landing.mkdir(parents=True)
    with tempfile.TemporaryDirectory() as tmp:
        for table, rows in out.rows.items():
            file = Path(tmp) / f"{table}.csv"
            with file.open("w", newline="") as f:
                w = csv.writer(f)
                for line in rows:
                    # People who were there before the history starts land with its first day, like a first full load.
                    line[-1] = max(line[-1], START)
                    w.writerow(["" if v is None else v.isoformat(sep=" ") if isinstance(v, dt.datetime) else v.isoformat() if isinstance(v, dt.date) else v
                                for v in line])
            columns = ", ".join(f"'{c.split()[0]}': '{c.split(None, 1)[1]}'" for c in TYPES_SQL[table].split(", "))
            con.execute(f"""
                copy (select * from read_csv('{file}', header = false, columns = {{{columns}}}, nullstr = '') order by dt, cdc_seq)
                to '{landing / table}' (format parquet, partition_by (dt), compression zstd, write_partition_columns true)""")
            print(f"  {table:16} {len(rows):>8,} change rows")


def seeds(folder: Path):
    folder.mkdir(parents=True, exist_ok=True)
    with (folder / "metros.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["metro_code", "metro_name", "region"])
        w.writerows(m[:3] for m in METROS)
    with (folder / "types_of_work.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["type_of_work", "type_of_work_name"])
        w.writerows(t[:2] for t in TYPES)
    with (folder / "feature_releases.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["release_key", "release_name", "region", "released_on"])
        w.writerows(["pay_guidance", "Pay guidance at publish", region, RELEASE.isoformat()] for region in RELEASE_REGIONS)
    with (folder / "chart_notes.csv").open("w", newline="") as f:      # things that happened in the made-up world, for the notes on the charts
        w = csv.writer(f)
        w.writerow(["note_key", "noted_on", "note"])
        w.writerow(["recruiting_drive", (START + dt.timedelta(days=RECRUIT_DAYS[0])).isoformat(), "AV technicians recruited in Dallas, Houston and Austin"])
        w.writerow(["demo_ads_sale", "2026-11-20", "A sale week with more advertising on Meta and TikTok"])
        w.writerow(["demo_ai_answers_kept", "2026-10-19", "Answers that repeat are kept, not asked again"])
        w.writerow(["demo_ai_slow_day", "2026-12-03", "One bad day at a supplier"])
        w.writerow(["demo_brand_trouble", "2026-09-14", "A delivery problem people talked about"])
        w.writerow(["demo_brand_launch", "2026-11-02", "A product launch"])
    print(f"seeds written to {folder}")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("what", nargs="?", default="landing", choices=["landing", "seeds"])
    ap.add_argument("--through", help="last day to make up, YYYY-MM-DD (default: yesterday, UTC)")
    ap.add_argument("--out", default=str(ROOT / "landing"))
    args = ap.parse_args()
    if args.what == "seeds":
        return seeds(ROOT / "warehouse" / "seeds")
    through = dt.date.fromisoformat(args.through) if args.through else dt.datetime.now(dt.timezone.utc).date() - dt.timedelta(days=1)
    if through < START:
        sys.exit(f"--through must not be before {START}")
    W, out = World(), Changes(through)
    people(W, out)
    days = (through - START).days + 1
    made = 0
    for day_idx in range(days):
        for i in range(per_day(day_idx)):
            simulate(day_idx, i, W, out)
            made += 1
    side_demos(out, days)
    print(f"{made:,} work orders made up for {START} to {through} ({days} days), {len(W.providers):,} technicians, {len(W.buyers)} buyers")
    write(out, Path(args.out))


if __name__ == "__main__":
    main()
