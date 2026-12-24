-- What happened on each day: how many work orders reached each step, how much was paid out, how many change rows were loaded.
-- The newest row says what last night's run brought in.
with work_orders as (

    select * from {{ ref('fct_work_orders') }}

),

steps as (

    select created_date as activity_date, 1 as created, 0 as published, 0 as assigned, 0 as work_done, 0 as approved, 0 as paid, 0 as cancelled
    from work_orders

    union all

    select first_available_date, 0, 1, 0, 0, 0, 0, 0
    from work_orders
    where first_available_at is not null

    union all

    select cast(first_assigned_at as date), 0, 0, 1, 0, 0, 0, 0
    from work_orders
    where first_assigned_at is not null

    union all

    select cast(first_work_done_at as date), 0, 0, 0, 1, 0, 0, 0
    from work_orders
    where first_work_done_at is not null

    union all

    select cast(approved_at as date), 0, 0, 0, 0, 1, 0, 0
    from work_orders
    where approved_at is not null

    union all

    select cast(paid_at as date), 0, 0, 0, 0, 0, 1, 0
    from work_orders
    where paid_at is not null

    union all

    select cast(cancelled_at as date), 0, 0, 0, 0, 0, 0, 1
    from work_orders
    where cancelled_at is not null

),

by_day as (

    select
        activity_date,
        sum(created) as work_orders_created,
        sum(published) as work_orders_published,
        sum(assigned) as work_orders_assigned,
        sum(work_done) as work_orders_done,
        sum(approved) as work_orders_approved,
        sum(paid) as work_orders_paid,
        sum(cancelled) as work_orders_cancelled
    from steps
    group by 1

),

paid_out as (

    select
        paid_date as activity_date,
        sum(amount) as amount_paid
    from {{ ref('fct_payments') }}
    where is_paid = 1
    group by 1

),

loaded as (

    select
        landed_date as activity_date,
        count(*) as change_rows_loaded,
        count(distinct work_order_id) as work_orders_touched,
        sum({{ flag('landed_date > cast(changed_at as date)') }}) as rows_that_came_late
    from {{ ref('stg_marketplace__work_order_changes') }}
    group by 1

)

select
    by_day.activity_date,
    by_day.work_orders_created,
    by_day.work_orders_published,
    by_day.work_orders_assigned,
    by_day.work_orders_done,
    by_day.work_orders_approved,
    by_day.work_orders_paid,
    by_day.work_orders_cancelled,
    coalesce(paid_out.amount_paid, 0) as amount_paid,
    coalesce(loaded.change_rows_loaded, 0) as change_rows_loaded,
    coalesce(loaded.work_orders_touched, 0) as work_orders_touched,
    coalesce(loaded.rows_that_came_late, 0) as rows_that_came_late
from by_day
left join paid_out
    on by_day.activity_date = paid_out.activity_date
left join loaded
    on by_day.activity_date = loaded.activity_date
