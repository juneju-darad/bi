-- Work orders in their funnel cohorts: by the day they were created, in every time window and every filter combination.
-- One work order sits in many rows here, so nothing is counted from this table without grouping by all four keys.
with work_orders as (

    select
        work_order_id,
        created_date,
        region,
        type_of_work_name,
        buyer_segment,
        furthest_stage,
        funnel_outcome,
        lost_reason,
        was_published,
        was_ever_assigned,
        was_work_done,
        was_approved,
        was_paid,
        minutes_in_draft,
        minutes_to_first_assignment,
        minutes_assigned_to_work_done,
        minutes_work_done_to_approved,
        minutes_approved_to_paid
    from {{ ref('fct_work_orders') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

-- The funnel looks at longer windows than the other dashboards: a work order needs weeks to get from draft to paid.
periods as (

    select
        period_key,
        starts_on,
        ends_on
    from {{ ref('int_report_periods') }}
    where period_key in ('last_28_days', 'last_90_days')

    union all

    select
        'all_time' as period_key,
        cast('2000-01-01' as date) as starts_on,
        last_loaded_date as ends_on
    from data_window

),

regions as (

    {{ all_and_each(ref('dim_metros'), 'region', 'All regions') }}

),

types as (

    {{ all_and_each(ref('dim_types_of_work'), 'type_of_work_name', 'All types') }}

),

segments as (

    {{ all_and_each(ref('dim_buyers'), 'buyer_segment', 'All buyers') }}

)

select
    periods.period_key,
    regions.shown_as as region,
    types.shown_as as type_of_work,
    segments.shown_as as buyer_segment,
    work_orders.work_order_id,
    work_orders.furthest_stage,
    work_orders.funnel_outcome,
    work_orders.lost_reason,
    work_orders.was_published,
    work_orders.was_ever_assigned,
    work_orders.was_work_done,
    work_orders.was_approved,
    work_orders.was_paid,
    work_orders.minutes_in_draft,
    work_orders.minutes_to_first_assignment,
    work_orders.minutes_assigned_to_work_done,
    work_orders.minutes_work_done_to_approved,
    work_orders.minutes_approved_to_paid
from work_orders
inner join periods
    on work_orders.created_date between periods.starts_on and periods.ends_on
inner join regions
    on work_orders.region = regions.value
inner join types
    on work_orders.type_of_work_name = types.value
inner join segments
    on work_orders.buyer_segment = segments.value
