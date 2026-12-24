{#-
  dbt asks the warehouse whether the table is there before it takes the incremental branch.
  The nightly run also compiles every model for Redshift without a cluster to ask (--vars 'offline: true').
  Then the answer comes from here, and the incremental branch is compiled too.
-#}
{% macro is_incremental() %}
    {% if var('offline', false) %}
        {{ return(var('assume_incremental', true)) }}
    {% endif %}
    {{ return(dbt.is_incremental()) }}
{% endmacro %}
