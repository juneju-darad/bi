-- One row per change of a work order, with the copies that arrived twice taken out.
with source as (

    select * from {{ source('marketplace', 'work_orders') }}

),

numbered as (

    select
        *,
        row_number() over (
            partition by work_order_id, cdc_seq
            order by _loaded_at
        ) as copy_number
    from source

)

select
    cast(work_order_id as bigint) as work_order_id,
    cast(cdc_seq as bigint) as change_seq,
    op as change_type,
    cdc_at as changed_at,
    cast(buyer_id as integer) as buyer_id,
    type_of_work,
    metro_code,
    publish_mode,
    pay_type,
    cast(pay_amount as decimal(10, 2)) as pay_amount,
    cast(est_hours as decimal(5, 1)) as estimated_hours,
    scheduled_start_at,
    status,
    status_changed_at,
    cast(counter_offers as integer) as counter_offers,
    cancel_reason,
    created_at,
    updated_at,
    dt as landed_date,
    _loaded_at as loaded_at
from numbered
where copy_number = 1
