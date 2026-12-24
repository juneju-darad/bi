-- What changed after the release, as one row per measure.
-- "Before" is the 5 weeks before the release, "after" is everything since. The regions without the release show what
-- would have happened anyway (season, more technicians). The last column takes that away: a difference in differences.
{% set measures = ['fill_rate', 'median_minutes_to_assign', 'counter_offer_rate', 'average_offered_pay'] %}

with work_orders as (

    select
        rollout_group,
        first_available_date,
        was_filled_in_window,
        had_counter_offer,
        offered_pay,
        minutes_to_first_assignment
    from {{ ref('fct_work_orders') }}
    where was_published = 1
        and is_old_enough_for_fill_rate = 1

),

release as (

    select min(pay_guidance_released_on) as released_on
    from {{ ref('dim_metros') }}

),

windowed as (

    select
        work_orders.*,
        case
            when work_orders.first_available_date >= release.released_on then 'after'
            else 'before'
        end as time_window
    from work_orders
    cross join release
    where work_orders.first_available_date >= {{ dbt.dateadd('day', -35, 'release.released_on') }}

),

measured as (

    select
        rollout_group,
        time_window,
        count(*) as work_orders_published,
        {{ ratio('sum(was_filled_in_window)', 'count(*)') }} as fill_rate,
        {{ time_to_reach('minutes_to_first_assignment', 0.5) }} as median_minutes_to_assign,
        {{ ratio('sum(had_counter_offer)', 'count(*)') }} as counter_offer_rate,
        round(avg(offered_pay), 2) as average_offered_pay
    from windowed
    group by 1, 2

),

side_by_side as (

    {% for measure in measures %}
    select
        {{ loop.index }} as measure_order,
        '{{ measure }}' as measure,
        max(case when rollout_group = 'First wave' and time_window = 'before' then {{ measure }} end) as first_wave_before,
        max(case when rollout_group = 'First wave' and time_window = 'after' then {{ measure }} end) as first_wave_after,
        max(case when rollout_group = 'Not yet' and time_window = 'before' then {{ measure }} end) as not_yet_before,
        max(case when rollout_group = 'Not yet' and time_window = 'after' then {{ measure }} end) as not_yet_after,
        max(case when rollout_group = 'First wave' and time_window = 'before' then work_orders_published end) as first_wave_before_count,
        max(case when rollout_group = 'First wave' and time_window = 'after' then work_orders_published end) as first_wave_after_count,
        max(case when rollout_group = 'Not yet' and time_window = 'before' then work_orders_published end) as not_yet_before_count,
        max(case when rollout_group = 'Not yet' and time_window = 'after' then work_orders_published end) as not_yet_after_count
    from measured
    {{ "union all" if not loop.last }}
    {% endfor %}

)

select
    measure_order,
    measure,
    first_wave_before,
    first_wave_after,
    not_yet_before,
    not_yet_after,
    round(first_wave_after - first_wave_before, 4) as change_first_wave,
    round(not_yet_after - not_yet_before, 4) as change_not_yet,
    round((first_wave_after - first_wave_before) - (not_yet_after - not_yet_before), 4) as change_from_release,
    first_wave_before_count,
    first_wave_after_count,
    not_yet_before_count,
    not_yet_after_count
from side_by_side
