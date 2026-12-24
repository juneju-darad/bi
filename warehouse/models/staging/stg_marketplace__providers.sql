-- The latest version of each technician account.
with source as (

    select * from {{ source('marketplace', 'providers') }}

),

latest as (

    select
        *,
        row_number() over (
            partition by provider_id
            order by cdc_seq desc, _loaded_at
        ) as version_from_latest
    from source

)

select
    cast(provider_id as integer) as provider_id,
    home_metro as home_metro_code,
    status as provider_status,
    joined_at,
    updated_at,
    _loaded_at as loaded_at
from latest
where version_from_latest = 1
