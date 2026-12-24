{{ config(dist = 'provider_id') }}

-- One row per technician: a reliability score from 0 to 100, built from three parts.
--
-- The parts: timeliness over the last 30 work orders, backouts over the last 30 assignments (an early backout counts half
-- of a late one, a no-show three times), buyer satisfaction over the last 100 work orders with feedback,
-- and recent work counts more. The windows, the weights and the scaling are my own choice. This is a demo.
with assignments as (

    select * from {{ ref('fct_assignments') }}

),

-- Backouts: the last 30 assignments whose visit time has passed.
due as (

    select
        provider_id,
        was_backed_out,
        was_backed_out_early * 0.5 + was_backed_out_late * 1.0 + was_no_show * 3.0 as backout_penalty,
        row_number() over (
            partition by provider_id
            order by scheduled_start_at desc, assignment_id desc
        ) as recency
    from assignments
    where is_visit_due = 1

),

backouts as (

    select
        provider_id,
        count(*) as assignments_counted,
        sum(was_backed_out) as backouts,
        sum(backout_penalty * {{ recency_weight('recency') }}) / sum({{ recency_weight('recency') }}) as penalty_per_assignment
    from due
    where recency <= 30
    group by 1

),

-- Timeliness: the last 30 visits with a check-in. Late counts in full, far too early counts a quarter.
checked_in as (

    select
        provider_id,
        was_late,
        was_late * 1.0 + was_early * 0.25 as timeliness_penalty,
        row_number() over (
            partition by provider_id
            order by checked_in_at desc, assignment_id desc
        ) as recency
    from assignments
    where was_checked_in = 1

),

timeliness as (

    select
        provider_id,
        count(*) as visits_counted,
        sum(was_late) as late_starts,
        sum(timeliness_penalty * {{ recency_weight('recency') }}) / sum({{ recency_weight('recency') }}) as penalty_per_visit
    from checked_in
    where recency <= 30
    group by 1

),

-- Buyer satisfaction: the last 100 jobs with a rating. A buyer who blocks the technician counts as two bad ratings.
rated as (

    select
        provider_id,
        has_good_rating,
        rating,
        (1 - has_good_rating) * 1.0 + was_blocked * 1.0 as satisfaction_penalty,
        row_number() over (
            partition by provider_id
            order by rated_at desc, assignment_id desc
        ) as recency
    from assignments
    where has_rating = 1

),

satisfaction as (

    select
        provider_id,
        count(*) as ratings_counted,
        sum(has_good_rating) as good_ratings,
        avg(cast(rating as float8)) as average_rating,
        sum(satisfaction_penalty * {{ recency_weight('recency') }}) / sum({{ recency_weight('recency') }}) as penalty_per_rating
    from rated
    where recency <= 100
    group by 1

),

parts as (

    select
        providers.provider_id,
        providers.home_metro_name,
        providers.home_region,
        providers.provider_status,
        providers.days_since_joined,
        providers.skills,
        coalesce(backouts.assignments_counted, 0) as assignments_counted,
        coalesce(backouts.backouts, 0) as backouts,
        coalesce(timeliness.visits_counted, 0) as visits_counted,
        coalesce(timeliness.late_starts, 0) as late_starts,
        coalesce(satisfaction.ratings_counted, 0) as ratings_counted,
        coalesce(satisfaction.good_ratings, 0) as good_ratings,
        round(satisfaction.average_rating, 2) as average_rating,
        -- Each part runs from 0 to 100. A technician with no late start, no backout and only good ratings has 100 three times.
        round(100 * greatest(0, 1 - 2.0 * timeliness.penalty_per_visit), 1) as timeliness_score,
        round(100 * greatest(0, 1 - 3.0 * backouts.penalty_per_assignment), 1) as backout_score,
        round(100 * greatest(0, 1 - 2.0 * satisfaction.penalty_per_rating), 1) as satisfaction_score
    from {{ ref('dim_providers') }} as providers
    inner join backouts
        on providers.provider_id = backouts.provider_id
    left join timeliness
        on providers.provider_id = timeliness.provider_id
    left join satisfaction
        on providers.provider_id = satisfaction.provider_id

),

scored as (

    select
        *,
        -- With fewer than 5 assignments there is no score: three jobs say little about a person.
        case
            when assignments_counted >= 5 then
                round(
                    (0.40 * coalesce(timeliness_score, 0) + 0.35 * backout_score + 0.25 * coalesce(satisfaction_score, timeliness_score, 0))
                    , 0
                )
        end as reliability_score
    from parts

)

select
    provider_id,
    home_metro_name,
    home_region,
    provider_status,
    days_since_joined,
    skills,
    assignments_counted,
    backouts,
    visits_counted,
    late_starts,
    ratings_counted,
    good_ratings,
    average_rating,
    timeliness_score,
    backout_score,
    satisfaction_score,
    reliability_score,
    case
        when reliability_score is null then 'Too new to score'
        when reliability_score >= 90 then 'Excellent'
        when reliability_score >= 75 then 'Good'
        when reliability_score >= 60 then 'Fair'
        else 'Poor'
    end as score_band,
    case
        when reliability_score is null then 5
        when reliability_score >= 90 then 1
        when reliability_score >= 75 then 2
        when reliability_score >= 60 then 3
        else 4
    end as score_band_order
from scored
