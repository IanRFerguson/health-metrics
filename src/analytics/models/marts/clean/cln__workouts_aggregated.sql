{{
    config(
        alias="workouts_aggregated"
    )
}}

SELECT

    {{
        dbt_utils.star(
            ref("stg__03__workouts_aggregated")
        )
    }}

FROM {{ ref("stg__03__workouts_aggregated") }}
