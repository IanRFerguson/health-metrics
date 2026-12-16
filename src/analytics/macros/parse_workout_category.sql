{#
    Buckets raw workout types into categories that are comparable with
    each other (e.g. OUTDOOR WALK and INDOOR WALK are both WALK), so
    scores are never averaged across runs, lifts and walks
#}
{% macro parse_workout_category(column_name) %}
    CASE
        WHEN {{ column_name }} LIKE '%RUN%'
            THEN 'RUN'
        WHEN {{ column_name }} LIKE '%WALK%'
            THEN 'WALK'
        WHEN {{ column_name }} LIKE '%STRENGTH%'
            THEN 'STRENGTH'
        ELSE 'OTHER'
    END
{% endmacro %}
