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

    good_days AS (
        SELECT

            EXTRACT(YEAR FROM target_date) AS year,
            EXTRACT(MONTH FROM target_date) AS month,
            COUNTIF(is_good_day) AS good_days,

            -- NOTE: We are going to calculate the actual percentage of good days
            -- in a given month, including days where there wasn't enough data to judge
            COUNTIF(COALESCE(is_good_day, FALSE)) / COUNT(*) AS pct_good_days

        FROM {{ ref("stg__03__metrics_per_day") }}
        GROUP BY year, month
    ),

    daily_stats AS (
        SELECT

            EXTRACT(YEAR FROM target_date) AS year,
            EXTRACT(MONTH FROM target_date) AS month,

            -- Ring stats
            ROUND(SUM(total_active_energy_kcal) / COUNT(*), 3)
                AS avg_active_energy_kcal,
            ROUND(SUM(total_exercise_minutes) / COUNT(*), 3)
                AS avg_exercise_minutes,
            ROUND(SUM(total_stand_count) / COUNT(*), 3) AS avg_stand_count,
            ROUND(SUM(total_step_count) / COUNT(*), 3) AS avg_step_count,

            -- Weight
            MIN(max_weight_lb) AS min_weight_lb,
            ROUND(AVG(max_weight_lb), 3) AS avg_weight_lb,
            MAX(max_weight_lb) AS max_weight_lb,

            -- NOTE: Days without a food log have no estimate, so AVG skips them
            ROUND(AVG(total_estimated_protein), 3) AS avg_daily_protein

        FROM base
        GROUP BY year, month
    ),

    weekly_stats AS (
        SELECT
            EXTRACT(YEAR FROM start_date) AS year,
            EXTRACT(MONTH FROM start_date) AS month,

            -- High-level workout status
            SUM(running_workouts)
            / NULLIF(COUNT(DISTINCT start_date), 0)
                AS avg_running_workouts_per_week,
            COUNTIF(running_goal_met) AS weeks_running_goal_met,

            -- NOTE: Only finished weeks count here, so the week in
            -- progress doesn't show up as a miss
            COUNTIF(running_goal_met AND NOT _is_current_week)
            / NULLIF(COUNTIF(NOT _is_current_week), 0) AS pct_weeks_running_goal_met

        FROM {{ ref("stg__03__metrics_per_week") }}
        GROUP BY year, month
    ),

    workout_stats AS (
        SELECT
            EXTRACT(YEAR FROM workout_date) AS year,
            EXTRACT(MONTH FROM workout_date) AS month,
            COUNT(*) AS total_workouts,
            COUNTIF(UPPER(workout_type) LIKE '%RUN%') AS running_workouts,
            COUNTIF(UPPER(workout_type) LIKE '%STRENGTH%') AS strength_workouts,
            COUNTIF(high_impact) AS high_impact_workouts,
            ROUND(SUM(
                CASE
                    WHEN UPPER(workout_type) LIKE '%RUN%' THEN distance_in_miles
                    ELSE 0
                END
            ), 3) AS total_miles_run
        FROM {{ ref("stg__00__workouts") }}
        GROUP BY year, month
    ),

    -- NOTE: Intensity is only comparable within a workout category,
    -- so runs and strength workouts are averaged separately
    scored_workout_stats AS (
        SELECT
            EXTRACT(YEAR FROM wo.target_date) AS year,
            EXTRACT(MONTH FROM wo.target_date) AS month,
            ROUND(AVG(
                CASE
                    WHEN dw.workout_category = 'RUN' THEN dw.intensity_score_normalized
                END
            ), 1) AS avg_run_intensity,
            ROUND(AVG(
                CASE
                    WHEN dw.workout_category = 'STRENGTH' THEN dw.intensity_score_normalized
                END
            ), 1) AS avg_strength_intensity,

            -- Weighted by distance, so one long run counts for more than one short run
            ROUND(
                SUM(
                    CASE
                        WHEN dw.workout_category = 'RUN' AND dw.pace_seconds > 0
                            THEN dw.pace_seconds * dw.distance_in_miles
                    END
                )
                / NULLIF(SUM(
                    CASE
                        WHEN dw.workout_category = 'RUN' AND dw.pace_seconds > 0
                            THEN dw.distance_in_miles
                    END
                ), 0),
                1
            ) AS avg_mile_seconds

        FROM {{ ref("stg__02__workouts") }} AS wo,
            UNNEST(wo.daily_workouts) AS dw
        GROUP BY ALL
    ),

    joined AS (
        SELECT *
        FROM weekly_stats
        LEFT JOIN daily_stats USING (year, month)
        LEFT JOIN workout_stats USING (year, month)
        LEFT JOIN scored_workout_stats USING (year, month)
        LEFT JOIN good_days USING (year, month)
    ),

    modeled AS (
        SELECT

            *,
            ROUND((
                avg_step_count - LAG(avg_step_count) OVER (ORDER BY year, month)
            )
            / NULLIF(LAG(avg_step_count) OVER (ORDER BY year, month), 0
            ) * 100.0, 3) AS step_count_pct_change,

            ROUND((
                avg_weight_lb - LAG(avg_weight_lb) OVER (ORDER BY year, month)
            )
            / NULLIF(LAG(avg_weight_lb) OVER (ORDER BY year, month), 0
            ) * 100.0, 3) AS weight_pct_change,

            -- Total weight loss since new years
            ROUND((avg_weight_lb - 220.2) / 220.2 * 100.0, 3)
                AS weight_loss_since_new_year_pct,

            ROUND((
                avg_running_workouts_per_week
                - LAG(avg_running_workouts_per_week) OVER (ORDER BY year, month)
            )
            / NULLIF(LAG(avg_running_workouts_per_week) OVER (ORDER BY year, month), 0
            ) * 100.0, 3) AS runs_per_week_pct_change

        FROM joined
        ORDER BY year, month
    )

SELECT

    year,
    month,
    avg_running_workouts_per_week,
    weeks_running_goal_met,
    pct_weeks_running_goal_met,
    avg_active_energy_kcal,
    avg_exercise_minutes,
    avg_stand_count,
    avg_step_count,
    min_weight_lb,
    avg_weight_lb,
    max_weight_lb,
    avg_daily_protein,
    total_workouts,
    running_workouts,
    strength_workouts,
    high_impact_workouts,
    total_miles_run,
    avg_run_intensity,
    avg_strength_intensity,
    avg_mile_seconds,
    step_count_pct_change,
    weight_pct_change,
    weight_loss_since_new_year_pct,
    good_days,
    pct_good_days

FROM modeled
