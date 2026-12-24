-- The 40 active technicians with the lowest reliability score, and their last 30 visits each.
-- The rows a dashboard opens when somebody asks why a technician is on the list.
with scorecard as (

    select
        *,
        row_number() over (
            order by reliability_score, provider_id
        ) as watchlist_rank
    from {{ ref('rpt_provider_scorecard') }}
    where provider_status = 'active'
        and assignments_counted >= 10

),

assignments as (

    select
        *,
        row_number() over (
            partition by provider_id
            order by scheduled_start_at desc, assignment_id desc
        ) as recency
    from {{ ref('fct_assignments') }}
    where is_visit_due = 1

)

select
    scorecard.watchlist_rank,
    scorecard.provider_id,
    assignments.recency,
    assignments.assignment_id,
    assignments.visit_due_date,
    assignments.type_of_work_name,
    assignments.metro_name,
    assignments.outcome,
    assignments.minutes_after_start,
    assignments.visits,
    assignments.rating
from scorecard
inner join assignments
    on scorecard.provider_id = assignments.provider_id
where scorecard.watchlist_rank <= 40
    and assignments.recency <= 30
