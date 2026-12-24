{#-
  Filter values for a dashboard: every value as itself, and every value once more under an "All" label.
  A fact row joined to this on `value` lands in two slices, its own and "All".
  Equal joins only, so the warehouse can hash them.
-#}
{% macro all_and_each(relation, column, all_label) -%}
    select distinct
        {{ column }} as value,
        {{ column }} as shown_as
    from {{ relation }}

    union all

    select distinct
        {{ column }} as value,
        '{{ all_label }}' as shown_as
    from {{ relation }}
{%- endmacro %}
