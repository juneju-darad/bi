-- The "All regions" row of a window must hold exactly the work orders of the six regions together.
-- If a region were missing from the reference table, its work orders would drop out of "All" without a sound. This test makes the sound.
with health as (

    select * from {{ ref('rpt_marketplace_health') }}
    where type_of_work = 'All types'
        and buyer_segment = 'All buyers'

),

by_region as (

    select
        period_key,
        sum(work_orders_published) as published,
        sum(work_orders_filled) as filled
    from health
    where region <> 'All regions'
    group by 1

),

overall as (

    select
        period_key,
        work_orders_published as published,
        work_orders_filled as filled
    from health
    where region = 'All regions'

)

select
    overall.period_key,
    overall.published as all_regions,
    by_region.published as sum_of_regions
from overall
inner join by_region
    on overall.period_key = by_region.period_key
where overall.published <> by_region.published
    or overall.filled <> by_region.filled
