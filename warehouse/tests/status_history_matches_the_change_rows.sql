-- The status history is built incrementally: only work orders with new changes are rebuilt each night.
-- This counts the status changes of every work order again from the staged change rows, all of them, and compares.
-- A work order that the incremental run forgot, or rebuilt wrongly, shows up here.
with changes as (

    select
        work_order_id,
        status,
        lag(status) over (
            partition by work_order_id
            order by change_seq
        ) as previous_status
    from {{ ref('stg_marketplace__work_order_changes') }}

),

expected as (

    select
        work_order_id,
        count(*) as status_changes
    from changes
    where previous_status is null
        or previous_status <> status
    group by 1

),

built as (

    select
        work_order_id,
        count(*) as status_changes
    from {{ ref('int_work_order_status_history') }}
    group by 1

)

select
    coalesce(expected.work_order_id, built.work_order_id) as work_order_id,
    expected.status_changes as expected_status_changes,
    built.status_changes as built_status_changes
from expected
full outer join built
    on expected.work_order_id = built.work_order_id
where coalesce(expected.status_changes, 0) <> coalesce(built.status_changes, 0)
