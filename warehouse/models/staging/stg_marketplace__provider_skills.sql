-- One row per technician and type of work.
select distinct
    cast(provider_id as integer) as provider_id,
    type_of_work,
    added_at
from {{ source('marketplace', 'provider_skills') }}
