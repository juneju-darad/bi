{{
    config(
        materialized = 'incremental',
        incremental_strategy = 'delete+insert',
        unique_key = 'work_order_id',
        on_schema_change = 'append_new_columns',
        dist = 'work_order_id',
        sort = ['work_order_id', 'status_number']
    )
}}

-- One row each time a work order enters a status.
-- The app only keeps the current status. The history is rebuilt here from the change rows.
with changes as (

    select * from {{ ref('stg_marketplace__work_order_changes') }}

    {% if is_incremental() %}
    -- A work order is rebuilt as a whole when any change of it has arrived since the last run.
    -- A row that arrives late then falls into its place by itself.
    where work_order_id in (
        select work_order_id
        from {{ ref('stg_marketplace__work_order_changes') }}
        where loaded_at > (select max(loaded_at) from {{ this }})
    )
    {% endif %}

),

with_previous as (

    select
        work_order_id,
        change_seq,
        status,
        status_changed_at,
        lag(status) over (
            partition by work_order_id
            order by change_seq
        ) as previous_status,
        max(loaded_at) over (partition by work_order_id) as loaded_at
    from changes

),

-- Most changes touch pay or the schedule and leave the status alone. Only real status changes stay.
entries as (

    select *
    from with_previous
    where previous_status is null
        or previous_status <> status

)

select
    work_order_id,
    row_number() over (
        partition by work_order_id
        order by change_seq
    ) as status_number,
    status,
    previous_status,
    lead(status) over (
        partition by work_order_id
        order by change_seq
    ) as next_status,
    status_changed_at as entered_at,
    lead(status_changed_at) over (
        partition by work_order_id
        order by change_seq
    ) as left_at,
    loaded_at
from entries
