-- The latest version of each payment. A payment is written when work is approved and again when the money has left.
with source as (

    select * from {{ source('marketplace', 'payments') }}

),

latest as (

    select
        *,
        row_number() over (
            partition by payment_id
            order by cdc_seq desc, _loaded_at
        ) as version_from_latest
    from source

)

select
    cast(payment_id as bigint) as payment_id,
    cast(work_order_id as bigint) as work_order_id,
    cast(provider_id as integer) as provider_id,
    cast(amount as decimal(10, 2)) as amount,
    cast(service_fee as decimal(10, 2)) as service_fee,
    status as payment_status,
    initiated_at,
    paid_at,
    updated_at,
    _loaded_at as loaded_at
from latest
where version_from_latest = 1
