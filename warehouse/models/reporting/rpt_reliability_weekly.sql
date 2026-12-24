-- Technician reliability by week (Monday to Sunday), for the trend lines. Only complete, settled weeks.
with daily as (

    select
        *,
        cast({{ dbt.date_trunc('week', 'activity_date') }} as date) as week_start
    from {{ ref('int_reliability_daily') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

regions as (

    {{ all_and_each(ref('dim_metros'), 'region', 'All regions') }}

),

types as (

    {{ all_and_each(ref('dim_types_of_work'), 'type_of_work_name', 'All types') }}

),

tenures as (

    {{ all_and_each(ref('fct_assignments'), 'tenure_band', 'All technicians') }}

)

select
    daily.week_start,
    regions.shown_as as region,
    types.shown_as as type_of_work,
    tenures.shown_as as tenure_band,
    {{ reliability_measures() }}
from daily
cross join data_window
inner join regions
    on daily.region = regions.value
inner join types
    on daily.type_of_work_name = types.value
inner join tenures
    on daily.tenure_band = tenures.value
where {{ dbt.dateadd('day', 6, 'daily.week_start') }} <= data_window.last_settled_date
group by 1, 2, 3, 4
