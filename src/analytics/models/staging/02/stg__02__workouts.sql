-- NOTE: Same grain as stg__01__workouts (one row per day), with the
-- Jev workout scores joined onto each workout. This has to live in the
-- post_gemini layer so it builds after the scoring job runs
WITH
    workouts AS (
        SELECT

            wo.target_date,
            dw.*

        FROM {{ ref("stg__01__workouts") }} AS wo,
            UNNEST(wo.daily_workouts) AS dw
    )

SELECT

    wo.target_date,
    ARRAY_AGG(
        STRUCT(
            wo.workout_type,
            {{ parse_workout_category("wo.workout_type") }} AS workout_category,
            wo.high_impact,
            wo.time_of_day,
            wo.distance_in_miles,
            wo.pace_seconds,
            wo.pace,
            wo.workout_duration,
            wo.duration_minutes,
            wo.total_energy,
            wo.active_energy,
            wo.max_heart_rate,
            wo.average_heart_rate,
            wo.exercise_step_count,
            wo.surrogate_pk,
            ws.intensity_score,
            ws.intensity_score_normalized,
            ws.intensity_confidence,
            ws.volume_score,
            ws.volume_score_normalized,
            ws.volume_confidence
        )
    ) AS daily_workouts

FROM workouts AS wo
LEFT JOIN {{ ref("stg__02__workouts_scored") }} AS ws USING (surrogate_pk)
GROUP BY wo.target_date
