-- Marketplace health by week (Monday to Sunday), for the trend lines. Only weeks that are complete and settled.
with work_orders as (

    select
        cast({{ dbt.date_trunc('week', 'first_available_date') }} as date) as week_start,
        region,
        type_of_work_name,
        buyer_segment,
        was_filled_in_window,
        minutes_to_first_assignment
    from {{ ref('fct_work_orders') }}
    where was_published = 1
        and is_old_enough_for_fill_rate = 1

),

data_window as (

    select * from {{ ref('int_data_window') }}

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
        work_orders.week_start,
        regions.shown_as as region,
        types.shown_as as type_of_work,
        segments.shown_as as buyer_segment,
        work_orders.was_filled_in_window,
        work_orders.minutes_to_first_assignment
    from work_orders
    cross join data_window
    inner join regions
        on work_orders.region = regions.value
    inner join types
        on work_orders.type_of_work_name = types.value
    inner join segments
        on work_orders.buyer_segment = segments.value
    where {{ dbt.dateadd('day', 6, 'work_orders.week_start') }} <= data_window.last_settled_date

)

select
    week_start,
    region,
    type_of_work,
    buyer_segment,
    count(*) as work_orders_published,
    sum(was_filled_in_window) as work_orders_filled,
    {{ ratio('sum(was_filled_in_window)', 'count(*)') }} as fill_rate,
    {{ time_to_reach('minutes_to_first_assignment', 0.5) }} as median_minutes_to_assign
from sliced
group by 1, 2, 3, 4
