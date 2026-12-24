-- Every work order that arrived in the raw data must come out of the fact table, once.
with arrived as (

    select count(distinct work_order_id) as work_orders
    from {{ ref('stg_marketplace__work_order_changes') }}

),

came_out as (

    select count(*) as work_orders
    from {{ ref('fct_work_orders') }}

)

select
    arrived.work_orders as arrived,
    came_out.work_orders as came_out
from arrived
cross join came_out
where arrived.work_orders <> came_out.work_orders
