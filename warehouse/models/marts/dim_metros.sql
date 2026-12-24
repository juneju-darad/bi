-- One row per metro area, with its region and the day the pay guidance release reached it.
with metros as (

    select * from {{ ref('metros') }}

),

releases as (

    select
        region,
        min(released_on) as pay_guidance_released_on
    from {{ ref('feature_releases') }}
    where release_key = 'pay_guidance'
    group by 1

)

select
    metros.metro_code,
    metros.metro_name,
    metros.region,
    releases.pay_guidance_released_on,
    case
        when releases.pay_guidance_released_on is not null then 'First wave'
        else 'Not yet'
    end as rollout_group
from metros
left join releases
    on metros.region = releases.region
