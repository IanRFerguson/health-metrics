SELECT

    workout_date AS target_date,
    ARRAY_AGG(
        STRUCT(
            workout_type,
            high_impact,
            time_of_day,
            distance_in_miles,
            pace_seconds,
            {{ format_pace_string("pace_seconds") }} AS pace,
            workout_duration,
            TIME_DIFF(
                CAST(workout_duration AS TIME), TIME '00:00:00', MINUTE
            ) AS duration_minutes,
            total_energy,
            active_energy,
            max_heart_rate,
            average_heart_rate,
            step_count AS exercise_step_count,
            surrogate_pk
        )
    ) AS daily_workouts

FROM {{ ref("stg__00__workouts") }}
GROUP BY target_date
