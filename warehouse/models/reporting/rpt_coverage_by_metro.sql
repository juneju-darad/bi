-- Coverage: for each metro area and type of work, how much work was posted, how much of it found a technician,
-- and how many technicians with that skill live there. This is the table a recruiting decision reads.
with work_orders as (

    select
        first_available_date,
        metro_code,
        metro_name,
        region,
        type_of_work_name,
        was_filled_in_window,
        minutes_to_first_assignment
    from {{ ref('fct_work_orders') }}
    where was_published = 1
        and is_old_enough_for_fill_rate = 1

),

periods as (

    select *
    from {{ ref('int_report_periods') }}
    where is_previous_period = 0

),

types as (

    {{ all_and_each(ref('dim_types_of_work'), 'type_of_work_name', 'All types') }}

),

demand as (

    select
        periods.period_key,
        work_orders.metro_code,
        work_orders.metro_name,
        work_orders.region,
        types.shown_as as type_of_work,
        count(*) as work_orders_published,
        sum(work_orders.was_filled_in_window) as work_orders_filled,
        {{ ratio('sum(work_orders.was_filled_in_window)', 'count(*)') }} as fill_rate,
        {{ time_to_reach('work_orders.minutes_to_first_assignment', 0.5) }} as median_minutes_to_assign
    from work_orders
    inner join periods
        on work_orders.first_available_date between periods.starts_on and periods.ends_on
    inner join types
        on work_orders.type_of_work_name = types.value
    group by 1, 2, 3, 4, 5

),

technician_skills as (

    select
        providers.provider_id,
        providers.home_metro_code,
        skill_names.type_of_work_name
    from {{ ref('dim_providers') }} as providers
    inner join {{ ref('stg_marketplace__provider_skills') }} as skills
        on providers.provider_id = skills.provider_id
    inner join {{ ref('dim_types_of_work') }} as skill_names
        on skills.type_of_work = skill_names.type_of_work
    where providers.provider_status = 'active'

),

supply as (

    select
        technician_skills.home_metro_code as metro_code,
        types.shown_as as type_of_work,
        count(distinct technician_skills.provider_id) as technicians
    from technician_skills
    inner join types
        on technician_skills.type_of_work_name = types.value
    group by 1, 2

)

select
    demand.period_key,
    demand.region,
    demand.metro_code,
    demand.metro_name,
    demand.type_of_work,
    demand.work_orders_published,
    demand.work_orders_filled,
    demand.fill_rate,
    demand.median_minutes_to_assign,
    coalesce(supply.technicians, 0) as technicians,
    {{ ratio('demand.work_orders_published', 'supply.technicians', 1) }} as work_orders_per_technician,
    {{ flag('demand.work_orders_published < ' ~ var('small_sample')) }} as is_small_sample
from demand
left join supply
    on demand.metro_code = supply.metro_code
    and demand.type_of_work = supply.type_of_work
