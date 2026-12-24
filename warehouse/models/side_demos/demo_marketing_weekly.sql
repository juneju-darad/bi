-- Side demo, made-up numbers: advertising by channel and week. The kind of table behind a marketing dashboard.
with spend as (

    select * from {{ source('side_demos', 'demo_ad_spend') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

channels as (

    {{ all_and_each(source('side_demos', 'demo_ad_spend'), 'channel', 'All channels') }}

)

select
    cast({{ dbt.date_trunc('week', 'spend.activity_date') }} as date) as week_start,
    channels.shown_as as channel,
    sum(spend.ad_cost) as ad_cost,
    sum(spend.clicks) as clicks,
    sum(spend.purchases) as purchases,
    sum(spend.revenue) as revenue,
    {{ ratio('sum(spend.revenue)', 'sum(spend.ad_cost)', 2) }} as revenue_per_ad_dollar,
    {{ ratio('sum(spend.ad_cost)', 'sum(spend.purchases)', 2) }} as cost_per_purchase,
    {{ ratio('sum(spend.revenue)', 'sum(spend.purchases)', 2) }} as average_order_value
from spend
cross join data_window
inner join channels
    on spend.channel = channels.value
where {{ dbt.dateadd('day', 6, dbt.date_trunc('week', 'spend.activity_date')) }} <= data_window.last_loaded_date
group by 1, 2
