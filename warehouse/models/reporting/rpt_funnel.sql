-- The product funnel: of the work orders created in a window, how many reached each step, how many were lost there,
-- how many are still on their way, and how long the step took for those that made it.
{% set steps = [
    ('draft_to_published', 'minutes_in_draft'),
    ('published_to_assigned', 'minutes_to_first_assignment'),
    ('assigned_to_work_done', 'minutes_assigned_to_work_done'),
    ('work_done_to_approved', 'minutes_work_done_to_approved'),
    ('approved_to_paid', 'minutes_approved_to_paid'),
] %}
{% set stages = ['draft', 'published', 'assigned', 'work_done', 'approved'] %}

with cohorts as (

    select * from {{ ref('int_funnel_cohorts') }}

),

counts as (

    select
        period_key,
        region,
        type_of_work,
        buyer_segment,
        count(*) as created,
        sum(was_published) as published,
        sum(was_ever_assigned) as assigned,
        sum(was_work_done) as work_done,
        sum(was_approved) as approved,
        sum(was_paid) as paid,
        {% for stage in stages %}
        sum({{ flag("funnel_outcome = 'Lost' and furthest_stage = " ~ loop.index) }}) as lost_at_{{ stage }},
        sum({{ flag("funnel_outcome = 'Still moving' and furthest_stage = " ~ loop.index) }}) as moving_at_{{ stage }}{{ "," if not loop.last }}
        {% endfor %}
    from cohorts
    group by 1, 2, 3, 4

),

-- Redshift allows only one sort order for percentile_cont in a query, so each step gets a query of its own.
{% for step, minutes in steps %}
{{ step }} as (

    select
        period_key,
        region,
        type_of_work,
        buyer_segment,
        round(percentile_cont(0.5) within group (order by {{ minutes }}), 0) as median_minutes
    from cohorts
    where {{ minutes }} is not null
    group by 1, 2, 3, 4

){{ "," if not loop.last }}
{% endfor %}

select
    counts.*,
    {{ ratio('counts.published', 'counts.created') }} as published_rate,
    {{ ratio('counts.assigned', 'counts.published') }} as assigned_rate,
    {{ ratio('counts.work_done', 'counts.assigned') }} as work_done_rate,
    {{ ratio('counts.approved', 'counts.work_done') }} as approved_rate,
    {{ ratio('counts.paid', 'counts.approved') }} as paid_rate,
    {% for step, minutes in steps %}
    {{ step }}.median_minutes as median_minutes_{{ step }}{{ "," if not loop.last }}
    {% endfor %}
from counts
{% for step, minutes in steps %}
left join {{ step }}
    on counts.period_key = {{ step }}.period_key
    and counts.region = {{ step }}.region
    and counts.type_of_work = {{ step }}.type_of_work
    and counts.buyer_segment = {{ step }}.buyer_segment
{% endfor %}
