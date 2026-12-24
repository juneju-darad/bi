-- One row per type of work.
select
    type_of_work,
    type_of_work_name
from {{ ref('types_of_work') }}
