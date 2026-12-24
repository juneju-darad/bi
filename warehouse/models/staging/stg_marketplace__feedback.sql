-- One row per rating a buyer gave.
with source as (

    select * from {{ source('marketplace', 'feedback') }}

),

numbered as (

    select
        *,
        row_number() over (
            partition by feedback_id
            order by _loaded_at
        ) as copy_number
    from source

)

select
    cast(feedback_id as bigint) as feedback_id,
    cast(work_order_id as bigint) as work_order_id,
    cast(provider_id as integer) as provider_id,
    cast(rating as integer) as rating,
    blocked_provider as has_blocked_provider,
    created_at as rated_at
from numbered
where copy_number = 1
