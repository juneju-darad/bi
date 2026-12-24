{#- 1 or 0, so that sum(flag) counts rows in every warehouse and in every BI tool. -#}
{% macro flag(condition) -%}
    case when {{ condition }} then 1 else 0 end
{%- endmacro %}
