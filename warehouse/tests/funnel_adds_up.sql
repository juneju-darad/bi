-- Every created work order is in exactly one place: paid, lost at a step, or still on its way at a step.
-- And no step may hold more work orders than the step before it.
select *
from {{ ref('rpt_funnel') }}
where created <> paid
        + lost_at_draft + lost_at_published + lost_at_assigned + lost_at_work_done + lost_at_approved
        + moving_at_draft + moving_at_published + moving_at_assigned + moving_at_work_done + moving_at_approved
    or published > created
    or assigned > published
    or work_done > assigned
    or approved > work_done
    or paid > approved
