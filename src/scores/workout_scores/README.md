# Workout Scores (Jev / TypeSafe)

Scores each workout on one or more dimensions with TypeSafe's Jev model. The starting dimensions are intensity and volume. See the [Score docs](https://docs.typesafe.ai/primitives/score).

## How it works

1. Reads workouts from `INPUT_TABLE` whose `surrogate_pk` is not yet in `OUTPUT_TABLE`. With `--full-refresh`, or when the output table doesn't exist, it reads every workout.
2. Sends each row to Jev as `state`, as a dict. Dates and durations are converted to strings first, and empty values are dropped.
3. Asks every question in `WORKOUT_QUESTIONS` in one call per row.
4. For each question `q`, adds two columns:
   - `q_score`: from 0 to `len(criteria) - 1`
   - `q_confidence`
5. Appends the result to `OUTPUT_TABLE` (`workouts_scored`).

## Files

| File                        | Purpose                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `constants.py`              | Tables, `JEV_API_KEY` (from Secret Manager), BigQuery connector, `WORKOUT_QUESTIONS` |
| `jev_model.py`              | `JevScoringModel`: `score(row)` for one row, `score_frame(df)` for a DataFrame |
| `run_jev_workout_scores.py` | Click CLI entrypoint                                                           |

## Configuration

| Env var / secret                 | Effect                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| `STAGE`                          | `production` writes to `scored_health_metrics`, anything else writes to `dbt_health_metrics_staging` |
| `GOOGLE_APPLICATION_CREDENTIALS` | Required when `STAGE=dev`                                                           |
| `jev-api-key` (Secret Manager)   | TypeSafe API key, read when the module is imported                                  |

## Running

```bash
# Test run on a few rows first
PYTHONPATH=src STAGE=dev uv run src/scores/workout_scores/run_jev_workout_scores.py --limit 5

# Drop the output table and score everything again
PYTHONPATH=src STAGE=dev uv run src/scores/workout_scores/run_jev_workout_scores.py --full-refresh
```

## Using the model directly

```python
from scores.workout_scores.constants import JEV_API_KEY, WORKOUT_QUESTIONS
from scores.workout_scores.jev_model import JevScoringModel

with JevScoringModel(questions=WORKOUT_QUESTIONS, api_key=JEV_API_KEY) as model:
    model.score({"workout_type": "RUN", "mileage": 6.2, "pace": "8:05"})
    # {"intensity_score": ..., "intensity_confidence": ..., "volume_score": ..., ...}
```

## Adding or changing a question

Add a `Score` to `WORKOUT_QUESTIONS`. The dict key becomes the column prefix.

```python
"recovery_load": Score(
    instructions="How much recovery will this workout need?",
    criteria=[  # ordered low -> high, 2 to 10 levels
        "...",
        "...",
    ],
),
```

- **Keep each question to one dimension.** Combine scores in code or dbt instead. To compare them, divide each by `len(criteria) - 1` to put it on a 0 to 1 scale.
- **Describe concrete situations in each level, not degrees.** "Moderately hard" doesn't help the model.
- **Control what Jev sees.** Use `exclude_columns`, or override `JevScoringModel.build_state` to add context.

## Known gaps

- Jev scores are continuous and not deterministic: scoring the same workout twice gives slightly different values. Each workout is scored once, so its scores stay fixed unless you run `--full-refresh`.
- A workout whose `surrogate_pk` changes, for example a corrected start time, is scored again as a new row.
