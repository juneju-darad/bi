-- One row per work order with its latest details, and the pay that was offered when it first went out.
with changes as (

    select * from {{ ref('stg_marketplace__work_order_changes') }}

),

from_latest as (

    select
        *,
        row_number() over (
            partition by work_order_id
            order by change_seq desc
        ) as version_from_latest
    from changes

),

when_first_offered as (

    select
        work_order_id,
        pay_amount as offered_pay,
        scheduled_start_at as first_scheduled_start_at,
        row_number() over (
            partition by work_order_id
            order by change_seq
        ) as offer_number
    from changes
    where status in ('published', 'routed')

)

select
    latest.work_order_id,
    latest.buyer_id,
    latest.type_of_work,
    latest.metro_code,
    latest.publish_mode,
    latest.pay_type,
    first_offer.offered_pay,
    latest.pay_amount as latest_pay,
    latest.estimated_hours,
    first_offer.first_scheduled_start_at,
    latest.scheduled_start_at,
    latest.counter_offers,
    latest.cancel_reason,
    latest.created_at,
    latest.updated_at
from from_latest as latest
left join when_first_offered as first_offer
    on latest.work_order_id = first_offer.work_order_id
    and first_offer.offer_number = 1
where latest.version_from_latest = 1
