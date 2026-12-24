-- How many active technicians sit in each score band, per region and overall. The bar on the reliability dashboard.
with scorecard as (

    select *
    from {{ ref('rpt_provider_scorecard') }}
    where provider_status = 'active'

),

regions as (

    {{ all_and_each(ref('dim_metros'), 'region', 'All regions') }}

)

select
    regions.shown_as as region,
    scorecard.score_band,
    scorecard.score_band_order,
    count(*) as technicians,
    round(avg(scorecard.reliability_score), 1) as average_score,
    sum(scorecard.assignments_counted) as assignments_counted,
    sum(scorecard.backouts) as backouts,
    {{ ratio('sum(scorecard.backouts)', 'sum(scorecard.assignments_counted)') }} as backout_rate,
    sum(scorecard.visits_counted) as visits_counted,
    sum(scorecard.late_starts) as late_starts,
    {{ ratio('sum(scorecard.late_starts)', 'sum(scorecard.visits_counted)') }} as late_start_rate
from scorecard
inner join regions
    on scorecard.home_region = regions.value
group by 1, 2, 3
