{#- Recent work counts more: the newest ten in full, the ten before at 70 percent, older ones at 40 percent. -#}
{% macro recency_weight(recency_column) -%}
    case
        when {{ recency_column }} <= 10 then 1.0
        when {{ recency_column }} <= 20 then 0.7
        else 0.4
    end
{%- endmacro %}
