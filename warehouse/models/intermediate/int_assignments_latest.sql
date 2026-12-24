-- One row per assignment with its latest details.
with changes as (

    select * from {{ ref('stg_marketplace__assignment_changes') }}

),

from_latest as (

    select
        *,
        row_number() over (
            partition by assignment_id
            order by change_seq desc
        ) as version_from_latest
    from changes

)

select
    assignment_id,
    work_order_id,
    provider_id,
    row_number() over (
        partition by work_order_id
        order by assigned_at, assignment_id
    ) as assignment_number,
    status as assignment_status,
    assigned_at,
    scheduled_start_at,
    checked_in_at,
    checked_out_at,
    visits,
    case when status = 'backed_out' then backout_type end as backout_type,
    backed_out_at,
    updated_at
from from_latest
where version_from_latest = 1
