-- Technician reliability: one row per time window, region, type of work and tenure, each also as "All".
with daily as (

    select * from {{ ref('int_reliability_daily') }}

),

periods as (

    select * from {{ ref('int_report_periods') }}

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
    periods.period_key,
    regions.shown_as as region,
    types.shown_as as type_of_work,
    tenures.shown_as as tenure_band,
    {{ reliability_measures() }}
from daily
inner join periods
    on daily.activity_date between periods.starts_on and periods.ends_on
inner join regions
    on daily.region = regions.value
inner join types
    on daily.type_of_work_name = types.value
inner join tenures
    on daily.tenure_band = tenures.value
group by 1, 2, 3, 4
