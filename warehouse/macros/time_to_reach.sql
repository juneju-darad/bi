{#-
  "How long until half of them got there?" A work order that never got there must count as never, not be left out,
  or a region that fills few work orders quickly would look fast. So a missing time sorts last, as a very large number.
  If the answer lands in that range, fewer than the asked share ever got there, and the result is null.
  Redshift note: all percentile_cont calls of one query must sort by the same expression. Both calls of this macro in a model do.
-#}
{% macro time_to_reach(minutes_column, share) -%}
    case
        when percentile_cont({{ share }}) within group (order by coalesce({{ minutes_column }}, 100000000)) >= 1000000 then null
        else round(percentile_cont({{ share }}) within group (order by coalesce({{ minutes_column }}, 100000000)), 0)
    end
{%- endmacro %}
