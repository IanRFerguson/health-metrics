{{
    config(
        alias="workouts"
    )
}}

SELECT

    {{
        dbt_utils.star(
            ref("stg__03__workouts")
        )
    }}

FROM {{ ref("stg__03__workouts") }}
