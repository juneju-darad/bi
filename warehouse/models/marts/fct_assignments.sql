{{ config(dist = 'provider_id', sort = 'scheduled_start_at') }}

-- One row per assignment of a technician to a work order. The technician reliability dashboard starts here.
with assignments as (

    select * from {{ ref('int_assignments_latest') }}

),

work_orders as (

    select
        work_order_id,
        type_of_work,
        type_of_work_name,
        metro_code,
        metro_name,
        region,
        buyer_segment,
        times_sent_back,
        approved_at,
        last_assigned_at
    from {{ ref('fct_work_orders') }}

),

providers as (

    select
        provider_id,
        joined_at
    from {{ ref('dim_providers') }}

),

feedback as (

    select * from {{ ref('stg_marketplace__feedback') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

joined as (

    select
        assignments.*,
        work_orders.type_of_work,
        work_orders.type_of_work_name,
        work_orders.metro_code,
        work_orders.metro_name,
        work_orders.region,
        work_orders.buyer_segment,
        work_orders.times_sent_back,
        work_orders.approved_at,
        feedback.rating,
        feedback.rated_at,
        feedback.has_blocked_provider,
        data_window.known_until_at,
        {{ dbt.datediff('providers.joined_at', 'assignments.assigned_at', 'day') }} as days_since_joined,
        {{ dbt.datediff('assignments.scheduled_start_at', 'assignments.checked_in_at', 'minute') }} as minutes_after_start
    from assignments
    inner join work_orders
        on assignments.work_order_id = work_orders.work_order_id
    inner join providers
        on assignments.provider_id = providers.provider_id
    left join feedback
        on assignments.work_order_id = feedback.work_order_id
        and assignments.provider_id = feedback.provider_id
    cross join data_window

)

select
    assignment_id,
    work_order_id,
    provider_id,
    assignment_number,
    type_of_work,
    type_of_work_name,
    metro_code,
    metro_name,
    region,
    buyer_segment,
    assignment_status,
    assigned_at,
    scheduled_start_at,
    cast(scheduled_start_at as date) as visit_due_date,
    checked_in_at,
    checked_out_at,
    visits,
    backout_type,
    backed_out_at,
    approved_at,
    cast(approved_at as date) as approved_date,
    rating,
    rated_at,
    cast(rated_at as date) as rated_date,
    days_since_joined,
    case
        when days_since_joined < 30 then 'First 30 days'
        when days_since_joined < 180 then '1 to 6 months'
        else 'Over 6 months'
    end as tenure_band,
    minutes_after_start,
    case
        when assignment_status = 'backed_out' and backout_type = 'early' then 'Backed out early'
        when assignment_status = 'backed_out' and backout_type = 'late' then 'Backed out late'
        when assignment_status = 'backed_out' then 'No-show'
        when assignment_status = 'removed' then 'Cancelled by the buyer'
        when assignment_status = 'completed' and minutes_after_start > {{ var('on_time_grace_minutes') }} then 'Done, started late'
        when assignment_status = 'completed' then 'Done, started on time'
        when checked_in_at is not null then 'On site'
        else 'Waiting for the visit'
    end as outcome,

    -- The visit time has passed, so we know whether the technician came.
    {{ flag("assignment_status <> 'removed' and scheduled_start_at <= " ~ dbt.dateadd('hour', -var('no_show_wait_hours'), 'known_until_at')) }} as is_visit_due,
    {{ flag("assignment_status = 'backed_out'") }} as was_backed_out,
    {{ flag("assignment_status = 'backed_out' and backout_type = 'early'") }} as was_backed_out_early,
    {{ flag("assignment_status = 'backed_out' and backout_type = 'late'") }} as was_backed_out_late,
    {{ flag("assignment_status = 'backed_out' and backout_type = 'no_show'") }} as was_no_show,
    {{ flag('checked_in_at is not null') }} as was_checked_in,
    {{ flag('minutes_after_start <= ' ~ var('on_time_grace_minutes')) }} as was_on_time,
    {{ flag('minutes_after_start > ' ~ var('on_time_grace_minutes')) }} as was_late,
    {{ flag('minutes_after_start < -' ~ var('early_check_in_minutes')) }} as was_early,
    {{ flag("assignment_status = 'completed'") }} as was_completed,
    {{ flag("assignment_status = 'completed' and approved_at is not null") }} as was_approved,
    {{ flag("assignment_status = 'completed' and approved_at is not null and visits = 1 and times_sent_back = 0") }} as was_done_in_one_visit,
    {{ flag('rating is not null') }} as has_rating,
    {{ flag('rating >= 4') }} as has_good_rating,
    {{ flag('has_blocked_provider') }} as was_blocked
from joined
