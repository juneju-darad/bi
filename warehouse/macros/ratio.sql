{#-
  One way to divide everywhere. Redshift cuts integer / integer down to an integer, DuckDB does not,
  so both sides become floats first. A zero denominator gives null, never an error.
-#}
{% macro ratio(numerator, denominator, decimals=4) -%}
    round(cast({{ numerator }} as float8) / nullif(cast({{ denominator }} as float8), 0), {{ decimals }})
{%- endmacro %}
