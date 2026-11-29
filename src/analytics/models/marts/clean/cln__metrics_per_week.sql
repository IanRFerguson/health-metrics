{{
    config(
        alias="metrics_per_week"
    )
}}

SELECT

    {{
        dbt_utils.star(
            from=ref("stg__03__metrics_per_week")
        )
    }}

FROM {{ ref("stg__03__metrics_per_week") }}
