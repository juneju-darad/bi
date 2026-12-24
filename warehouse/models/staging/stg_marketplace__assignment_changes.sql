-- One row per change of an assignment, with the copies that arrived twice taken out.
with source as (

    select * from {{ source('marketplace', 'assignments') }}

),

numbered as (

    select
        *,
        row_number() over (
            partition by assignment_id, cdc_seq
            order by _loaded_at
        ) as copy_number
    from source

)

select
    cast(assignment_id as bigint) as assignment_id,
    cast(cdc_seq as bigint) as change_seq,
    op as change_type,
    cdc_at as changed_at,
    cast(work_order_id as bigint) as work_order_id,
    cast(provider_id as integer) as provider_id,
    status,
    assigned_at,
    scheduled_start_at,
    checked_in_at,
    checked_out_at,
    cast(visits as integer) as visits,
    backout_type,
    backed_out_at,
    updated_at,
    _loaded_at as loaded_at
from numbered
where copy_number = 1
