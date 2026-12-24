-- The first number of the dashboard, counted a second time straight from the fact table.
with from_report as (

    select
        work_orders_published,
        work_orders_filled
    from {{ ref('rpt_marketplace_health') }}
    where period_key = 'last_28_days'
        and region = 'All regions'
        and type_of_work = 'All types'
        and buyer_segment = 'All buyers'

),

from_fact as (

    select
        count(*) as work_orders_published,
        sum(work_orders.was_filled_in_window) as work_orders_filled
    from {{ ref('fct_work_orders') }} as work_orders
    cross join {{ ref('int_data_window') }} as data_window
    where work_orders.was_published = 1
        and work_orders.first_available_date between {{ dbt.dateadd('day', -27, 'data_window.last_settled_date') }} and data_window.last_settled_date

)

select
    from_report.work_orders_published as report_published,
    from_fact.work_orders_published as fact_published,
    from_report.work_orders_filled as report_filled,
    from_fact.work_orders_filled as fact_filled
from from_report
cross join from_fact
where from_report.work_orders_published <> from_fact.work_orders_published
    or from_report.work_orders_filled <> from_fact.work_orders_filled
