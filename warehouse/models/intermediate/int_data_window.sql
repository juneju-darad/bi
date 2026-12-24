-- One row: the last day that is loaded, and the moment up to which the warehouse knows the marketplace.
-- Every "is this old enough to judge?" rule reads this row and never the clock, so a rebuild next month gives the same answer.
select
    max(landed_date) as last_loaded_date,
    cast({{ dbt.dateadd('day', 1, 'max(landed_date)') }} as timestamp) as known_until_at,
    cast({{ dbt.dateadd('day', -1, 'max(landed_date)') }} as date) as last_settled_date
from {{ ref('stg_marketplace__work_order_changes') }}
