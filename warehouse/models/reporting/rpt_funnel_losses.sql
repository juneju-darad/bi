-- Why work orders left the funnel, and at which step.
with cohorts as (

    select * from {{ ref('int_funnel_cohorts') }}

)

select
    period_key,
    region,
    type_of_work,
    buyer_segment,
    furthest_stage as lost_at_stage,
    lost_reason,
    count(*) as work_orders
from cohorts
where funnel_outcome = 'Lost'
group by 1, 2, 3, 4, 5, 6
