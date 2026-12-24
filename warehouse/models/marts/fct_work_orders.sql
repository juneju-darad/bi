{{ config(dist = 'work_order_id', sort = 'first_available_at') }}

-- One row per work order. Every count on the marketplace and funnel dashboards starts here.
-- The flags are 1 or 0, so a dashboard only ever has to add them up.
with work_orders as (

    select * from {{ ref('int_work_orders_latest') }}

),

milestones as (

    select * from {{ ref('int_work_order_milestones') }}

),

buyers as (

    select * from {{ ref('dim_buyers') }}

),

metros as (

    select * from {{ ref('dim_metros') }}

),

types as (

    select * from {{ ref('dim_types_of_work') }}

),

data_window as (

    select * from {{ ref('int_data_window') }}

),

first_wave as (

    select min(pay_guidance_released_on) as first_wave_on
    from metros

),

joined as (

    select
        work_orders.work_order_id,
        work_orders.buyer_id,
        buyers.buyer_segment,
        buyers.industry,
        work_orders.type_of_work,
        types.type_of_work_name,
        work_orders.metro_code,
        metros.metro_name,
        metros.region,
        metros.rollout_group,
        work_orders.publish_mode,
        work_orders.pay_type,
        work_orders.offered_pay,
        work_orders.latest_pay,
        work_orders.estimated_hours,
        work_orders.counter_offers,
        work_orders.cancel_reason,
        work_orders.first_scheduled_start_at,
        work_orders.scheduled_start_at,
        work_orders.created_at,
        milestones.first_available_at,
        milestones.opened_to_all_at,
        milestones.first_assigned_at,
        milestones.last_assigned_at,
        milestones.first_work_done_at,
        milestones.last_work_done_at,
        milestones.approved_at,
        milestones.paid_at,
        milestones.cancelled_at,
        milestones.times_back_to_draft,
        milestones.times_reopened,
        milestones.times_sent_back,
        milestones.current_status,
        milestones.current_status_since,
        data_window.known_until_at,
        first_wave.first_wave_on
    from work_orders
    inner join milestones
        on work_orders.work_order_id = milestones.work_order_id
    inner join buyers
        on work_orders.buyer_id = buyers.buyer_id
    inner join metros
        on work_orders.metro_code = metros.metro_code
    inner join types
        on work_orders.type_of_work = types.type_of_work
    cross join data_window
    cross join first_wave

),

measured as (

    select
        *,
        cast(created_at as date) as created_date,
        cast(first_available_at as date) as first_available_date,
        {{ dbt.datediff('created_at', 'first_available_at', 'minute') }} as minutes_in_draft,
        {{ dbt.datediff('first_available_at', 'first_assigned_at', 'minute') }} as minutes_to_first_assignment,
        {{ dbt.datediff('last_assigned_at', 'last_work_done_at', 'minute') }} as minutes_assigned_to_work_done,
        {{ dbt.datediff('last_work_done_at', 'approved_at', 'minute') }} as minutes_work_done_to_approved,
        {{ dbt.datediff('approved_at', 'paid_at', 'minute') }} as minutes_approved_to_paid,
        {{ dbt.datediff('first_available_at', 'first_scheduled_start_at', 'minute') }} as minutes_of_notice,

        -- Counting rules. Each is 1 or 0, so that a report only has to add them up.
        {{ flag('first_available_at is not null') }} as was_published,
        {{ flag('first_available_at <= ' ~ dbt.dateadd('hour', -var('fill_window_hours'), 'known_until_at')) }} as is_old_enough_for_fill_rate,
        {{ flag('first_assigned_at <= ' ~ dbt.dateadd('hour', var('fill_window_hours'), 'first_available_at')) }} as was_filled_in_window,
        {{ flag('first_assigned_at is not null') }} as was_ever_assigned,
        {{ flag('first_assigned_at <= first_scheduled_start_at') }} as was_filled_before_start,
        {{ flag('counter_offers > 0') }} as had_counter_offer,
        {{ flag('first_work_done_at is not null') }} as was_work_done,
        {{ flag('approved_at is not null') }} as was_approved,
        {{ flag('paid_at is not null') }} as was_paid,
        {{ flag("current_status = 'cancelled'") }} as was_cancelled,
        {{ flag("current_status = 'draft' and current_status_since <= " ~ dbt.dateadd('day', -var('stale_draft_days'), 'known_until_at')) }} as is_given_up_draft,
        {{ flag('first_available_at >= first_wave_on') }} as is_after_release
    from joined

)

select
    work_order_id,
    buyer_id,
    buyer_segment,
    industry,
    type_of_work,
    type_of_work_name,
    metro_code,
    metro_name,
    region,
    rollout_group,
    publish_mode,
    pay_type,
    offered_pay,
    latest_pay,
    estimated_hours,
    counter_offers,
    first_scheduled_start_at,
    scheduled_start_at,
    created_at,
    created_date,
    first_available_at,
    first_available_date,
    opened_to_all_at,
    first_assigned_at,
    last_assigned_at,
    first_work_done_at,
    last_work_done_at,
    approved_at,
    paid_at,
    cancelled_at,
    current_status,
    current_status_since,
    times_back_to_draft,
    times_reopened,
    times_sent_back,
    minutes_in_draft,
    minutes_to_first_assignment,
    minutes_assigned_to_work_done,
    minutes_work_done_to_approved,
    minutes_approved_to_paid,
    minutes_of_notice,
    was_published,
    is_old_enough_for_fill_rate,
    was_filled_in_window,
    was_ever_assigned,
    was_filled_before_start,
    had_counter_offer,
    was_work_done,
    was_approved,
    was_paid,
    was_cancelled,
    is_given_up_draft,
    is_after_release,

    -- How far the work order got: 1 draft, 2 published or routed, 3 assigned, 4 work done, 5 approved, 6 paid.
    1 + was_published + was_ever_assigned + was_work_done + was_approved + was_paid as furthest_stage,
    case
        when was_paid = 1 then 'Paid'
        when was_cancelled = 1 or is_given_up_draft = 1 then 'Lost'
        else 'Still moving'
    end as funnel_outcome,
    case
        when was_paid = 1 then null
        when is_given_up_draft = 1 and was_published = 1 then 'Taken back to draft'
        when is_given_up_draft = 1 then 'Draft given up'
        when was_cancelled = 0 then null
        when cancel_reason = 'draft_discarded' then 'Draft discarded'
        when cancel_reason = 'duplicate' then 'Posted twice'
        when cancel_reason = 'no_provider' then 'No technician found'
        when cancel_reason = 'provider_backout' then 'Technician backed out'
        else 'Cancelled by the buyer'
    end as lost_reason
from measured
