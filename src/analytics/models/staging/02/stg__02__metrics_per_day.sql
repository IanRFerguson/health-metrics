WITH
    base AS (
        SELECT

            {{
                dbt_utils.star(
                    ref("stg__01__health_metrics")
                )
            }}

        FROM {{ ref("stg__01__health_metrics") }}
    ),

    weight_raw AS (
        SELECT
            target_date,
            MAX(weight_lb) AS max_weight_lb
        FROM base
        GROUP BY target_date
    ),

    weight_modeled AS (
        SELECT
            target_date,
            COALESCE(
                max_weight_lb,
                LAG(max_weight_lb) OVER (ORDER BY target_date)
            ) AS max_weight_lb
        FROM weight_raw
    ),

    food_raw AS (
        SELECT

            surrogate_line_item_pk,
            MAX(score) AS score,
            MIN(estimated_calories) AS estimated_calories,
            MAX(estimated_protein) AS estimated_protein

        FROM {{ source("scored_records", "food_intake_scored") }}
        GROUP BY surrogate_line_item_pk
    ),

    food_modeled AS (
        SELECT

            base.target_date,
            ARRAY_AGG(
                STRUCT(
                    fli.surrogate_line_item_pk,
                    fli.food_line_item,
                    fr.score,
                    fr.estimated_calories,
                    fr.estimated_protein
                )
            ) AS scored_food_line_items

        FROM base,
            UNNEST(base.food_line_items) AS fli
        LEFT JOIN food_raw AS fr
            ON fli.surrogate_line_item_pk = fr.surrogate_line_item_pk
        GROUP BY base.target_date
    ),

    food_agg AS (
        SELECT

            target_date,
            MIN(score) AS min_food_score,
            AVG(score) AS avg_food_score,
            MAX(score) AS max_food_score,
            SUM(score) AS total_food_score,
            SUM(estimated_calories) AS total_estimated_calories,
            SUM(estimated_protein) AS total_estimated_protein

        FROM food_modeled,
            UNNEST(scored_food_line_items) AS sfi
        GROUP BY target_date
    ),

    workouts_modeled AS (
        SELECT

            target_date,
            ARRAY_AGG(
                STRUCT(
                    dw.surrogate_pk,
                    dw.workout_type,
                    dw.high_impact,
                    dw.time_of_day,
                    dw.distance_in_miles,
                    dw.pace_seconds,
                    dw.pace,
                    dw.workout_duration,
                    dw.duration_minutes,
                    dw.total_energy,
                    dw.active_energy,
                    dw.max_heart_rate,
                    dw.average_heart_rate,
                    dw.exercise_step_count,
                    ws.intensity_score,
                    ws.intensity_confidence,
                    ws.volume_score,
                    ws.volume_confidence
                )
            ) AS daily_workouts,

            LOGICAL_OR(dw.high_impact) AS has_high_impact_workout,
            SUM(
                CASE
                    WHEN dw.workout_type LIKE '%RUN%' THEN dw.distance_in_miles
                    ELSE 0
                END
            ) AS total_miles_run

        FROM {{ ref("stg__01__workouts") }},
            UNNEST(daily_workouts) AS dw
        LEFT JOIN {{ source("scored_records", "workouts_scored") }} AS ws USING (surrogate_pk)
        GROUP BY target_date
    ),

    staged AS (
        SELECT

            target_date,
            ROUND(SUM(sum_active_energy_kcal), 3) AS total_active_energy_kcal,
            ROUND(SUM(sum_physical_effort_kcal), 3) AS total_physical_effort_kcal,
            ROUND(SUM(sum_resting_energy_kcal), 3) AS total_resting_energy_kcal,
            ROUND(SUM(sum_exercise_minutes), 3) AS total_exercise_minutes,
            ROUND(SUM(sum_stand_count), 3) AS total_stand_count,
            ROUND(SUM(sum_flights_climbed), 3) AS total_flights_climbed,
            ROUND(SUM(sum_step_count), 3) AS total_step_count

        FROM base
        GROUP BY target_date
    )


SELECT

    staged.*,
    wm.max_weight_lb,
    fm.scored_food_line_items,
    fa.min_food_score,
    fa.avg_food_score,
    fa.max_food_score,
    fa.total_food_score,
    fa.total_estimated_calories,
    fa.total_estimated_protein,
    wm2.daily_workouts,
    wm2.has_high_impact_workout,
    wm2.total_miles_run

FROM staged
LEFT JOIN weight_modeled AS wm USING (target_date)
LEFT JOIN food_modeled AS fm USING (target_date)
LEFT JOIN food_agg AS fa USING (target_date)
LEFT JOIN workouts_modeled AS wm2 USING (target_date)
