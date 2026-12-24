-- Side demo, made-up numbers: cost, speed and quality of three AI services per day, with a 7-day average to see through the weekends.
with calls as (

    select * from {{ source('side_demos', 'demo_ai_calls') }}

)

select
    activity_date,
    service,
    calls,
    cost,
    {{ ratio('cost * 1000', 'calls', 2) }} as cost_per_1000_calls,
    p50_ms,
    p95_ms,
    {{ ratio('answers_good', 'answers_rated') }} as good_answer_rate,
    {{ ratio(
        'sum(cost) over (partition by service order by activity_date rows between 6 preceding and current row) * 1000',
        'sum(calls) over (partition by service order by activity_date rows between 6 preceding and current row)',
        2
    ) }} as cost_per_1000_calls_7_days,
    {{ ratio(
        'sum(answers_good) over (partition by service order by activity_date rows between 6 preceding and current row)',
        'sum(answers_rated) over (partition by service order by activity_date rows between 6 preceding and current row)'
    ) }} as good_answer_rate_7_days,
    round(avg(cast(p95_ms as float8)) over (
        partition by service
        order by activity_date
        rows between 6 preceding and current row
    ), 0) as p95_ms_7_days
from calls
