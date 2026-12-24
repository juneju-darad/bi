-- One row per technician ("provider" in the marketplace's own words).
with providers as (

    select * from {{ ref('stg_marketplace__providers') }}

),

skills as (

    select
        provider_skills.provider_id,
        count(*) as skill_count,
        {{ dbt.listagg('types.type_of_work_name', "', '", 'order by types.type_of_work_name') }} as skills
    from {{ ref('stg_marketplace__provider_skills') }} as provider_skills
    inner join {{ ref('dim_types_of_work') }} as types
        on provider_skills.type_of_work = types.type_of_work
    group by 1

),

metros as (

    select * from {{ ref('dim_metros') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

)

select
    providers.provider_id,
    providers.home_metro_code,
    metros.metro_name as home_metro_name,
    metros.region as home_region,
    providers.provider_status,
    providers.joined_at,
    {{ dbt.datediff('providers.joined_at', 'data_window.known_until_at', 'day') }} as days_since_joined,
    coalesce(skills.skill_count, 0) as skill_count,
    skills.skills
from providers
cross join data_window
left join skills
    on providers.provider_id = skills.provider_id
left join metros
    on providers.home_metro_code = metros.metro_code
