WITH
    deduped AS (
        SELECT

            surrogate_pk,
            intensity_score,
            intensity_confidence,
            volume_score,
            volume_confidence

        FROM {{ source("scored_records", "workouts_scored") }}

        -- NOTE: The scoring job should write one row per workout, but
        -- Jev scores aren't deterministic, so if a workout ever gets
        -- scored twice we keep the most confident copy instead of fanning out
        QUALIFY ROW_NUMBER() OVER (
            PARTITION BY surrogate_pk
            ORDER BY
                intensity_confidence DESC,
                volume_confidence DESC,
                intensity_score ASC,
                volume_score ASC
        ) = 1
    )

SELECT

    surrogate_pk,
    intensity_score,
    -- 0 - 100 scale, so scores stay comparable if the criteria change
    ROUND(
        intensity_score / {{ var("jev_max_score_level")["intensity"] }} * 100, 1
    ) AS intensity_score_normalized,
    intensity_confidence,
    volume_score,
    -- 0 - 100 scale, so scores stay comparable if the criteria change
    ROUND(
        volume_score / {{ var("jev_max_score_level")["volume"] }} * 100, 1
    ) AS volume_score_normalized,
    volume_confidence

FROM deduped
