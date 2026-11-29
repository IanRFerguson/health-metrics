{% macro generate_schema_name(custom_schema_name, node) -%}
    {# If we're not supplying a custom schema, use the profile default #}
    {%- if custom_schema_name is none -%}
        {{ target.schema }}

    {# Production runs should always use the schema override #}
    {%- elif target.name == "cloud" -%}
        {{ custom_schema_name | trim }}

    {# Development runs should append a schema prefix #}
    {%- else -%}
        {{ target.schema }}__{{ custom_schema_name | trim }}

    {%- endif -%}

{%- endmacro %}
