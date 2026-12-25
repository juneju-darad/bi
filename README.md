# M J Darad, Senior AI & Data Engineer

The code behind my portfolio: https://juneju-darad.github.io/

The same page also stands at https://juneju-darad.github.io/bi/.

The page shows where I worked and what changed there, and it lets you use a dashboard of the kind I build.
That dashboard is not a picture. A small pipeline stands behind it and runs every night:

- a made-up field service marketplace: work orders, technicians, buyers, payments
- a dbt project that turns its raw change rows into reporting tables: 39 models, 104 tests
- three dashboards that read those tables, with filters, and a second page that shows the SQL and the tests behind each number
- a GitHub Action that makes up one more day every night, runs dbt, cuts the numbers for the page and puts it online

Everything in the marketplace is invented. The page calls it sample data. The dashboards in the row
"Dashboards I built in Amazon QuickSight" are redrawn with made-up numbers, because the real ones belong to my employers.
I built this with AI coding agents: I set the questions, the rules and the checks.

## What is where

| Folder | What it holds |
|---|---|
| `pipeline/generate.py` | Makes up the marketplace, day by day. The same seed and dates always give the same rows. The files look like a change-data-capture load: one row per change, some late, some twice. |
| `pipeline/load.py` | Loads the new days into the `raw` schema of the warehouse. |
| `warehouse/` | The dbt project: staging, intermediate, marts, reporting. |
| `pipeline/cut_data.py` | Cuts the run down to the one file the page reads, `site/data.json`: the numbers, the SQL lines, the tests. It stops when a line the page shows is gone or a test has failed. |
| `pipeline/build_site.py` | Puts the page together in `dist/`: only the files the page loads, about 1 MB. Built as the main site it adds the files of `main_site/`. |
| `main_site/` | What only the main address serves beside the page: the CV the page links to, and a privacy page. |
| `pipeline/run.py` | One night's run, start to end. |
| `site/` | The page: plain HTML, CSS and JavaScript modules. No framework, no build step for the code. |
| `tests/check_page.py` | Tries the whole page in a browser at desktop and phone size. |
| `.github/workflows/nightly.yml` | The nightly run and the deployment to GitHub Pages. |
| `CREDITS.md` | The font, the motion library and the logos, with their licences. |

## The dbt project

```
raw            one row per change, as the load delivers it
  staging      renamed, typed, double rows removed
  intermediate the lifecycle of each work order rebuilt from its changes
  marts        one row per work order, assignment, technician, buyer
  reporting    the tables the dashboards read
```

A few things worth a look:

- **The dashboards do no arithmetic.** Each number is one cell of a reporting table.
  `rpt_marketplace_health` holds one row for every combination of the filters.
- **Metric definitions live in the YAML**, next to the column (`models/reporting/_reporting__models.yml`).
- **One incremental model**, `int_work_order_status_history`: only work orders with new change rows are rebuilt,
  also when a row arrives a day late. A test counts every work order again from zero and compares.
- **A median that does not flatter**, `macros/time_to_reach.sql`: work orders nobody took count as "never"
  and are not left out.
- **Unit tests for the tricky cases**, `models/marts/_marts__unit_tests.yml`: a work order taken back to draft,
  a technician who backs out, a check-in at minute 16.
- **A reliability score per technician**, `models/reporting/rpt_provider_scorecard.sql`: timeliness, backouts and
  buyer satisfaction, with recent work counting more. The weights are my own choice. It is a demo.
- **Written for Redshift, run on DuckDB.** A public page cannot keep a Redshift cluster. Date arithmetic goes through
  dbt's cross-database macros, division through `macros/ratio.sql`, and the models carry distribution and sort keys.
  Every night each model is also compiled for the Redshift target, without a cluster.
  Nothing here was run on Redshift.

## Every night

At 00:17 UTC the Action loads one more day, builds and tests everything, and puts the new page online.
If a model, a test or `cut_data.py` fails, no page is written. The page of the night before stays online and the run is red.

## Run it yourself

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

python pipeline/run.py                      # yesterday is the newest day
python pipeline/build_site.py --serve       # http://127.0.0.1:8791
```

A second run the next day loads only the new day. `python pipeline/run.py --full-refresh` starts again from the first day.
Both ways end with the same tables: the made-up data depends only on the seed and the dates.

To run dbt by hand: `cd warehouse && dbt deps && dbt build --profiles-dir .`

For Redshift, set `REDSHIFT_HOST`, `REDSHIFT_USER`, `REDSHIFT_PASSWORD` and `REDSHIFT_DATABASE`, load the raw tables
into a `raw` schema, and run `dbt build --profiles-dir . --target redshift`.

To try the page in a browser:

```bash
pip install -r requirements-dev.txt && playwright install chromium
python tests/check_page.py
```

## Contact

M J Darad · m.juneju.darad@gmail.com · [LinkedIn](https://www.linkedin.com/in/juneju-darad/) · [main portfolio](https://juneju-darad.github.io/)
