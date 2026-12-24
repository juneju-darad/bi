-- One row per buyer.
with source as (

    select * from {{ source('marketplace', 'buyers') }}

),

numbered as (

    select
        *,
        row_number() over (
            partition by buyer_id
            order by cdc_seq desc, _loaded_at
        ) as version_from_latest
    from source

)

select
    cast(buyer_id as integer) as buyer_id,
    segment as buyer_segment,
    industry,
    home_region,
    signed_up_at
from numbered
where version_from_latest = 1
