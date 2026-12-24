{#- The reliability numbers, written once and used by the window table and the weekly table. -#}
{% macro reliability_measures() -%}
    sum(visits_due) as visits_due,
    sum(backouts) as backouts,
    sum(backouts_early) as backouts_early,
    sum(backouts_late) as backouts_late,
    sum(no_shows) as no_shows,
    {{ ratio('sum(backouts)', 'sum(visits_due)') }} as backout_rate,
    sum(check_ins) as check_ins,
    sum(check_ins_on_time) as check_ins_on_time,
    {{ ratio('sum(check_ins_on_time)', 'sum(check_ins)') }} as on_time_rate,
    sum(approved_jobs) as approved_jobs,
    sum(jobs_done_in_one_visit) as jobs_done_in_one_visit,
    {{ ratio('sum(jobs_done_in_one_visit)', 'sum(approved_jobs)') }} as first_visit_rate,
    sum(ratings) as ratings,
    sum(good_ratings) as good_ratings,
    {{ ratio('sum(good_ratings)', 'sum(ratings)') }} as good_rating_rate,
    {{ ratio('sum(rating_points)', 'sum(ratings)', 2) }} as average_rating,
    {{ flag('sum(visits_due) < ' ~ var('small_sample')) }} as is_small_sample
{%- endmacro %}
