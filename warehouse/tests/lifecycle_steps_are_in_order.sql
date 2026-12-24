-- A work order cannot be assigned before it is published, finished before it is assigned, and so on.
-- Returns the work orders where a later step has an earlier time. There must be none.
select
    work_order_id,
    created_at,
    first_available_at,
    first_assigned_at,
    first_work_done_at,
    approved_at,
    paid_at
from {{ ref('fct_work_orders') }}
where first_available_at < created_at
    or first_assigned_at < first_available_at
    or first_work_done_at < first_assigned_at
    or approved_at < first_work_done_at
    or paid_at < approved_at
