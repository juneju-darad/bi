-- One row per payment to a technician.
with payments as (

    select * from {{ ref('stg_marketplace__payments') }}

),

work_orders as (

    select
        work_order_id,
        region,
        buyer_segment,
        type_of_work_name
    from {{ ref('fct_work_orders') }}

)

select
    payments.payment_id,
    payments.work_order_id,
    payments.provider_id,
    work_orders.region,
    work_orders.buyer_segment,
    work_orders.type_of_work_name,
    payments.amount,
    payments.service_fee,
    payments.payment_status,
    payments.initiated_at,
    payments.paid_at,
    cast(payments.paid_at as date) as paid_date,
    {{ dbt.datediff('payments.initiated_at', 'payments.paid_at', 'day') }} as days_to_pay,
    {{ flag("payments.payment_status = 'paid'") }} as is_paid
from payments
inner join work_orders
    on payments.work_order_id = work_orders.work_order_id
