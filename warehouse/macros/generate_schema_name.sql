{#- Layer names are the schema names: staging, intermediate, marts, reporting. No target prefix. -#}
{% macro generate_schema_name(custom_schema_name, node) -%}
    {{ (custom_schema_name or target.schema) | trim }}
{%- endmacro %}
