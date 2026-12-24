-- Work orders that are out right now and have no technician. The list somebody works through in the morning.
with work_orders as (

    select * from {{ ref('fct_work_orders') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

-- What buyers offered for work that did get filled, same metro and same type, in the last 90 days.
usual_pay as (

    select
        work_orders.metro_code,
        work_orders.type_of_work,
        percentile_cont(0.5) within group (order by work_orders.offered_pay) as usual_offered_pay
    from work_orders
    cross join data_window
    where work_orders.was_ever_assigned = 1
        and work_orders.first_available_date >= {{ dbt.dateadd('day', -90, 'data_window.last_loaded_date') }}
    group by 1, 2

)

select
    work_orders.work_order_id,
    work_orders.region,
    work_orders.metro_name,
    work_orders.type_of_work_name,
    work_orders.buyer_segment,
    work_orders.current_status,
    work_orders.first_available_at,
    work_orders.scheduled_start_at,
    {{ dbt.datediff('work_orders.first_available_at', 'data_window.known_until_at', 'hour') }} as hours_waiting,
    {{ dbt.datediff('data_window.known_until_at', 'work_orders.scheduled_start_at', 'hour') }} as hours_until_start,
    work_orders.times_reopened,
    work_orders.counter_offers,
    work_orders.latest_pay as offered_pay,
    round(usual_pay.usual_offered_pay, 2) as usual_offered_pay,
    {{ ratio('work_orders.latest_pay', 'usual_pay.usual_offered_pay', 2) }} as pay_compared_with_usual,
    {{ flag(dbt.datediff('data_window.known_until_at', 'work_orders.scheduled_start_at', 'hour') ~ ' <= 24') }} as starts_within_a_day
from work_orders
cross join data_window
left join usual_pay
    on work_orders.metro_code = usual_pay.metro_code
    and work_orders.type_of_work = usual_pay.type_of_work
where work_orders.current_status in ('published', 'routed')
