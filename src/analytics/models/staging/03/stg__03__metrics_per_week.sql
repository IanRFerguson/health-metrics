WITH
    base AS (
        SELECT
            {{
                dbt_utils.star(
                    ref("stg__02__metrics_per_day")
                )
            }}
        FROM {{ ref("stg__02__metrics_per_day") }}
    ),

    food_scores AS (
        SELECT

            DATE_TRUNC(target_date, WEEK (MONDAY)) AS start_date,
            SUM(total_food_score) AS total_food_score,
            SUM(total_food_score) / COUNT(DISTINCT target_date) AS avg_food_score,
            AVG(min_food_score) AS avg_min_food_score,
            AVG(max_food_score) AS avg_max_food_score

        FROM base
        GROUP BY start_date
    ),

    workout_metrics AS (
        SELECT

            DATE_TRUNC(target_date, WEEK (MONDAY)) AS start_date,
            COUNTIF(dw.high_impact) AS high_impact_workouts,
            COUNTIF(dw.workout_type LIKE '%STRENGTH%') AS strength_workouts,
            COUNTIF(dw.workout_type LIKE '%RUN%') AS running_workouts,
            ROUND(
                SUM(
                    CASE
                        WHEN dw.workout_type LIKE '%RUN%' THEN dw.distance_in_miles
                        ELSE 0
                    END
                ),
                3
            ) AS total_miles_run,
            {{ format_pace_string("COALESCE(CAST(AVG(dw.pace_seconds) AS INT64), 0)") }}
                AS pace

        FROM base
        LEFT JOIN UNNEST(base.daily_workouts) AS dw
        GROUP BY start_date
    ),

    -- NOTE: Intensity is only comparable within a workout category,
    -- so we roll it up per category rather than across all workouts
    intensity_per_category AS (
        SELECT

            DATE_TRUNC(base.target_date, WEEK (MONDAY)) AS start_date,
            dw.workout_category,
            COUNT(*) AS workout_count,
            ROUND(AVG(dw.intensity_score), 3) AS avg_intensity_score,
            ROUND(AVG(dw.intensity_score_normalized), 1)
                AS avg_intensity_score_normalized,
            ROUND(MAX(dw.intensity_score_normalized), 1)
                AS max_intensity_score_normalized

        FROM base,
            UNNEST(base.daily_workouts) AS dw
        GROUP BY start_date, dw.workout_category
    ),

    intensity_metrics AS (
        SELECT

            start_date,
            ARRAY_AGG(
                STRUCT(
                    workout_category,
                    workout_count,
                    avg_intensity_score,
                    avg_intensity_score_normalized,
                    max_intensity_score_normalized
                )
                ORDER BY workout_category
            ) AS intensity_by_workout_category

        FROM intensity_per_category
        GROUP BY start_date
    ),

    staged AS (
        SELECT

            DATE_TRUNC(base.target_date, WEEK (MONDAY)) AS start_date,

            -- TOTALS
            ROUND(SUM(base.total_active_energy_kcal), 3) AS total_active_energy_kcal,
            ROUND(SUM(base.total_physical_effort_kcal), 3) AS total_physical_effort_kcal,
            ROUND(SUM(base.total_resting_energy_kcal), 3) AS total_resting_energy_kcal,
            ROUND(SUM(base.total_exercise_minutes), 3) AS total_exercise_minutes,
            ROUND(SUM(base.total_stand_count), 3) AS total_stand_count,
            ROUND(SUM(base.total_flights_climbed), 3) AS total_flights_climbed,
            ROUND(SUM(base.total_step_count), 3) AS total_step_count,

            -- Weight
            MIN(base.max_weight_lb) AS min_weight_lb,
            ROUND(AVG(base.max_weight_lb), 3) AS avg_weight_lb,
            MAX(base.max_weight_lb) AS max_weight_lb,

            -- Food scores
            SUM(base.total_food_score) / COUNT(*) AS food_score,
            MIN(food_scores.avg_min_food_score) AS avg_min_food_score,
            MAX(food_scores.avg_max_food_score) AS avg_max_food_score,

            COUNT(*) AS days_recorded

        FROM base
        LEFT JOIN food_scores
            ON DATE_TRUNC(base.target_date, WEEK (MONDAY)) = food_scores.start_date
        GROUP BY start_date
    ),

    modeled AS (
        SELECT

            staged.*,

            workout_metrics.high_impact_workouts,
            workout_metrics.strength_workouts,
            workout_metrics.running_workouts,
            workout_metrics.total_miles_run,
            workout_metrics.pace AS avg_pace,
            intensity_metrics.intensity_by_workout_category,
            workout_metrics.total_miles_run >= 10.0 AS running_goal_met,

            CURRENT_TIMESTAMP() AS _dbt_last_run_at,
            DATE_TRUNC(CURRENT_DATE(), WEEK (MONDAY))
            = staged.start_date AS _is_current_week,

            -- AVERAGES
            ROUND(
                staged.total_active_energy_kcal / NULLIF(staged.days_recorded, 0), 3
            ) AS avg_active_energy_kcal,
            ROUND(
                staged.total_physical_effort_kcal / NULLIF(staged.days_recorded, 0), 3
            ) AS avg_physical_effort_kcal,
            ROUND(
                staged.total_resting_energy_kcal / NULLIF(staged.days_recorded, 0), 3
            ) AS avg_resting_energy_kcal,
            ROUND(staged.total_exercise_minutes / NULLIF(staged.days_recorded, 0), 3)
                AS avg_exercise_minutes,
            ROUND(staged.total_stand_count / NULLIF(staged.days_recorded, 0), 3)
                AS avg_stand_count,
            ROUND(staged.total_flights_climbed / NULLIF(staged.days_recorded, 0), 3)
                AS avg_flights_climbed,
            ROUND(staged.total_step_count / NULLIF(staged.days_recorded, 0), 3)
                AS avg_step_count

        FROM staged
        LEFT JOIN workout_metrics ON staged.start_date = workout_metrics.start_date
        LEFT JOIN intensity_metrics ON staged.start_date = intensity_metrics.start_date
    )

SELECT

    start_date,
    total_active_energy_kcal,
    total_physical_effort_kcal,
    total_resting_energy_kcal,
    total_exercise_minutes,
    total_stand_count,
    total_flights_climbed,
    total_step_count,
    min_weight_lb,
    avg_weight_lb,
    max_weight_lb,
    food_score,
    avg_min_food_score,
    avg_max_food_score,
    days_recorded,
    avg_active_energy_kcal,
    avg_physical_effort_kcal,
    avg_resting_energy_kcal,
    avg_exercise_minutes,
    avg_stand_count,
    avg_flights_climbed,
    avg_step_count,
    high_impact_workouts,
    strength_workouts,
    running_workouts,
    total_miles_run,
    avg_pace,
    intensity_by_workout_category,
    running_goal_met,
    _dbt_last_run_at,
    _is_current_week

FROM modeled
