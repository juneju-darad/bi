-- One row per work order: when it first reached each step of the lifecycle, and how often it went back.
with history as (

    select * from {{ ref('int_work_order_status_history') }}

),

milestones as (

    select
        work_order_id,
        min(case when status in ('published', 'routed') then entered_at end) as first_available_at,
        min(case when status = 'published' and previous_status = 'routed' then entered_at end) as opened_to_all_at,
        -- An assignment after "work done" is the buyer sending work back, not a new technician.
        min(case when status = 'assigned' and previous_status in ('published', 'routed') then entered_at end) as first_assigned_at,
        max(case when status = 'assigned' and previous_status in ('published', 'routed') then entered_at end) as last_assigned_at,
        min(case when status = 'work_done' then entered_at end) as first_work_done_at,
        max(case when status = 'work_done' then entered_at end) as last_work_done_at,
        min(case when status = 'approved' then entered_at end) as approved_at,
        min(case when status = 'paid' then entered_at end) as paid_at,
        max(case when status = 'cancelled' then entered_at end) as cancelled_at,
        sum(case when status = 'draft' and previous_status in ('published', 'routed') then 1 else 0 end) as times_back_to_draft,
        sum(case when status = 'published' and previous_status = 'assigned' then 1 else 0 end) as times_reopened,
        sum(case when status = 'assigned' and previous_status = 'work_done' then 1 else 0 end) as times_sent_back,
        count(*) as status_changes
    from history
    group by 1

),

current_status as (

    select
        work_order_id,
        status as current_status,
        entered_at as current_status_since
    from history
    where left_at is null

)

select
    milestones.*,
    current_status.current_status,
    current_status.current_status_since
from milestones
inner join current_status
    on milestones.work_order_id = current_status.work_order_id
