-- One row per buyer: a company that posts work orders.
with buyers as (

    select * from {{ ref('stg_marketplace__buyers') }}

),

first_work as (

    select
        buyer_id,
        min(created_at) as first_work_order_at,
        count(*) as work_orders_created
    from {{ ref('int_work_orders_latest') }}
    group by 1

)

select
    buyers.buyer_id,
    buyers.buyer_segment,
    buyers.industry,
    buyers.home_region,
    buyers.signed_up_at,
    first_work.first_work_order_at,
    coalesce(first_work.work_orders_created, 0) as work_orders_created
from buyers
left join first_work
    on buyers.buyer_id = first_work.buyer_id
