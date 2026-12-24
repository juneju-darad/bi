-- Side demo, made-up numbers: what people say about four brands, by week. The kind of table behind a brand monitoring dashboard.
with mentions as (

    select
        cast({{ dbt.date_trunc('week', 'activity_date') }} as date) as week_start,
        brand,
        positive,
        neutral,
        negative,
        promoters,
        passives,
        detractors
    from {{ source('side_demos', 'demo_brand_mentions') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

weekly as (

    select
        mentions.week_start,
        mentions.brand,
        sum(mentions.positive) as positive,
        sum(mentions.neutral) as neutral,
        sum(mentions.negative) as negative,
        sum(mentions.positive + mentions.neutral + mentions.negative) as mentions,
        sum(mentions.promoters) as promoters,
        sum(mentions.detractors) as detractors,
        sum(mentions.promoters + mentions.passives + mentions.detractors) as survey_answers
    from mentions
    cross join data_window
    where {{ dbt.dateadd('day', 6, 'mentions.week_start') }} <= data_window.last_loaded_date
    group by 1, 2

)

select
    week_start,
    brand,
    mentions,
    positive,
    neutral,
    negative,
    {{ ratio('positive', 'mentions') }} as positive_share,
    {{ ratio('negative', 'mentions') }} as negative_share,
    -- Share of voice: this brand's mentions among all four brands in the same week.
    {{ ratio('mentions', 'sum(mentions) over (partition by week_start)') }} as share_of_voice,
    survey_answers,
    -- Net promoter score: percent of promoters minus percent of detractors.
    round(100 * {{ ratio('promoters - detractors', 'survey_answers') }}, 0) as net_promoter_score
from weekly
