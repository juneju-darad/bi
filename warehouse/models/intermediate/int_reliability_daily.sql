-- Reliability counts per day, region, type of work and tenure. Only counts that can be added up.
-- Each count sits on the day it became known: a visit on the day it was due, an approval on the day of approval, a rating on the day it was given.
with assignments as (

    select * from {{ ref('fct_assignments') }}

),

visits as (

    select
        visit_due_date as activity_date,
        region,
        type_of_work_name,
        tenure_band,
        count(*) as visits_due,
        sum(was_backed_out) as backouts,
        sum(was_backed_out_early) as backouts_early,
        sum(was_backed_out_late) as backouts_late,
        sum(was_no_show) as no_shows,
        sum(was_checked_in) as check_ins,
        sum(was_on_time) as check_ins_on_time,
        0 as approved_jobs,
        0 as jobs_done_in_one_visit,
        0 as ratings,
        0 as good_ratings,
        0 as rating_points
    from assignments
    where is_visit_due = 1
    group by 1, 2, 3, 4

),

approvals as (

    select
        approved_date as activity_date,
        region,
        type_of_work_name,
        tenure_band,
        0 as visits_due,
        0 as backouts,
        0 as backouts_early,
        0 as backouts_late,
        0 as no_shows,
        0 as check_ins,
        0 as check_ins_on_time,
        count(*) as approved_jobs,
        sum(was_done_in_one_visit) as jobs_done_in_one_visit,
        0 as ratings,
        0 as good_ratings,
        0 as rating_points
    from assignments
    where was_approved = 1
    group by 1, 2, 3, 4

),

ratings as (

    select
        rated_date as activity_date,
        region,
        type_of_work_name,
        tenure_band,
        0 as visits_due,
        0 as backouts,
        0 as backouts_early,
        0 as backouts_late,
        0 as no_shows,
        0 as check_ins,
        0 as check_ins_on_time,
        0 as approved_jobs,
        0 as jobs_done_in_one_visit,
        count(*) as ratings,
        sum(has_good_rating) as good_ratings,
        sum(rating) as rating_points
    from assignments
    where has_rating = 1
    group by 1, 2, 3, 4

),

together as (

    select * from visits
    union all
    select * from approvals
    union all
    select * from ratings

)

select
    activity_date,
    region,
    type_of_work_name,
    tenure_band,
    sum(visits_due) as visits_due,
    sum(backouts) as backouts,
    sum(backouts_early) as backouts_early,
    sum(backouts_late) as backouts_late,
    sum(no_shows) as no_shows,
    sum(check_ins) as check_ins,
    sum(check_ins_on_time) as check_ins_on_time,
    sum(approved_jobs) as approved_jobs,
    sum(jobs_done_in_one_visit) as jobs_done_in_one_visit,
    sum(ratings) as ratings,
    sum(good_ratings) as good_ratings,
    sum(rating_points) as rating_points
from together
group by 1, 2, 3, 4
