SELECT
    {{
        dbt_utils.star(
            ref("stg__01__workouts")
        )
    }}
FROM {{ ref("stg__01__workouts") }}
