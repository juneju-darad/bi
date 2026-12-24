-- The time windows the dashboards offer. Each one has the window before it, for the "compared with" numbers.
-- A window ends on the last settled day: the day before the last loaded day, so that every work order in it is at least 24 hours old.
{% set windows = [7, 28, 90] %}

with data_window as (

    select * from {{ ref('int_data_window') }}

)

{% for days in windows %}
select
    'last_{{ days }}_days' as period_key,
    'Last {{ days }} days' as period_name,
    {{ days }} as period_days,
    0 as is_previous_period,
    cast({{ dbt.dateadd('day', -(days - 1), 'last_settled_date') }} as date) as starts_on,
    last_settled_date as ends_on
from data_window

union all

select
    'previous_{{ days }}_days' as period_key,
    'The {{ days }} days before' as period_name,
    {{ days }} as period_days,
    1 as is_previous_period,
    cast({{ dbt.dateadd('day', -(2 * days - 1), 'last_settled_date') }} as date) as starts_on,
    cast({{ dbt.dateadd('day', -days, 'last_settled_date') }} as date) as ends_on
from data_window
{% if not loop.last %}

union all
{% endif %}
{% endfor %}
