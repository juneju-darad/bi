-- Marketplace health: one row per time window, region, type of work and buyer segment, each also as "All".
-- The dashboard does not calculate. Every number it shows is one cell of this table.
with work_orders as (

    select
        first_available_date,
        region,
        type_of_work_name,
        buyer_segment,
        was_filled_in_window,
        was_ever_assigned,
        was_filled_before_start,
        had_counter_offer,
        offered_pay,
        minutes_to_first_assignment
    from {{ ref('fct_work_orders') }}
    where was_published = 1
        and is_old_enough_for_fill_rate = 1

),

periods as (

    select * from {{ ref('int_report_periods') }}

),

regions as (

    {{ all_and_each(ref('dim_metros'), 'region', 'All regions') }}

),

types as (

    {{ all_and_each(ref('dim_types_of_work'), 'type_of_work_name', 'All types') }}

),

segments as (

    {{ all_and_each(ref('dim_buyers'), 'buyer_segment', 'All buyers') }}

),

sliced as (

    select
        periods.period_key,
        regions.shown_as as region,
        types.shown_as as type_of_work,
        segments.shown_as as buyer_segment,
        work_orders.was_filled_in_window,
        work_orders.was_ever_assigned,
        work_orders.was_filled_before_start,
        work_orders.had_counter_offer,
        work_orders.offered_pay,
        work_orders.minutes_to_first_assignment
    from work_orders
    inner join periods
        on work_orders.first_available_date between periods.starts_on and periods.ends_on
    inner join regions
        on work_orders.region = regions.value
    inner join types
        on work_orders.type_of_work_name = types.value
    inner join segments
        on work_orders.buyer_segment = segments.value

)

select
    period_key,
    region,
    type_of_work,
    buyer_segment,
    count(*) as work_orders_published,
    sum(was_filled_in_window) as work_orders_filled,
    {{ ratio('sum(was_filled_in_window)', 'count(*)') }} as fill_rate,
    {{ ratio('sum(was_ever_assigned)', 'count(*)') }} as ever_assigned_rate,
    {{ ratio('sum(was_filled_before_start)', 'count(*)') }} as filled_before_start_rate,
    {{ time_to_reach('minutes_to_first_assignment', 0.5) }} as median_minutes_to_assign,
    {{ time_to_reach('minutes_to_first_assignment', 0.9) }} as p90_minutes_to_assign,
    {{ ratio('sum(had_counter_offer)', 'count(*)') }} as counter_offer_rate,
    round(avg(offered_pay), 2) as average_offered_pay,
    {{ flag('count(*) < ' ~ var('small_sample')) }} as is_small_sample
from sliced
group by 1, 2, 3, 4
