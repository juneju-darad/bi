-- Before and after the made-up release "pay guidance at publish", week by week, for the regions that got it first and those that did not.
with work_orders as (

    select
        cast({{ dbt.date_trunc('week', 'first_available_date') }} as date) as week_start,
        rollout_group,
        was_filled_in_window,
        had_counter_offer,
        offered_pay,
        minutes_to_first_assignment
    from {{ ref('fct_work_orders') }}
    where was_published = 1
        and is_old_enough_for_fill_rate = 1

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

release as (

    select min(pay_guidance_released_on) as released_on
    from {{ ref('dim_metros') }}

)

select
    work_orders.week_start,
    work_orders.rollout_group,
    {{ dbt.datediff('release.released_on', 'work_orders.week_start', 'week') }} as weeks_from_release,
    count(*) as work_orders_published,
    {{ ratio('sum(work_orders.was_filled_in_window)', 'count(*)') }} as fill_rate,
    {{ time_to_reach('work_orders.minutes_to_first_assignment', 0.5) }} as median_minutes_to_assign,
    {{ ratio('sum(work_orders.had_counter_offer)', 'count(*)') }} as counter_offer_rate,
    round(avg(work_orders.offered_pay), 2) as average_offered_pay
from work_orders
cross join data_window
cross join release
where {{ dbt.dateadd('day', 6, 'work_orders.week_start') }} <= data_window.last_settled_date
    and work_orders.week_start >= {{ dbt.dateadd('week', -10, 'release.released_on') }}
group by 1, 2, 3
