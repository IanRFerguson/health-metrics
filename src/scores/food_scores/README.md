# Food Scores (Gemini)

Scores each line item in the food journal for healthiness with Gemini. It also estimates calories and protein for each item.

## How it works

1. Reads line items from `INPUT_TABLE` (`stg__01__food_intake`) that don't have a score in `OUTPUT_TABLE` yet. The query is in `line_items_to_score.sql`.
2. Sends each `line_item` to `GEMINI_MODEL` with `PROMPT` and a response schema that requires JSON.
3. Gemini returns:
   - `score`: healthiness, from 1.0 to 10.0
   - `estimated_calories`
   - `estimated_protein`
4. Appends the scored rows to `OUTPUT_TABLE` (`food_metrics_scored`).

## Files

| File                          | Purpose                                                    |
| ----------------------------- | ---------------------------------------------------------- |
| `constants.py`                | Tables, Gemini client and model, BigQuery connector, the prompt |
| `line_items_to_score.sql`     | Selects line items that aren't scored yet                  |
| `run_gemini_health_scores.py` | Click CLI entrypoint                                       |

## Configuration

| Env var                          | Effect                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| `STAGE`                          | `dev` writes to `dbt_dev_health_metrics_staging`, `production` writes to `scored_health_metrics` |
| `GOOGLE_APPLICATION_CREDENTIALS` | Required when `STAGE=dev`                                                            |
| `GEMINI_API_KEY`                 | Used by `genai.Client()`                                                             |

## Running

```bash
# From the repo root, with src/ on the path (the Dockerfile sets PYTHONPATH=/app/src)
PYTHONPATH=src STAGE=dev uv run src/scores/food_scores/run_gemini_health_scores.py

# Drop the output table and score everything again
PYTHONPATH=src STAGE=dev uv run src/scores/food_scores/run_gemini_health_scores.py --full-refresh
```

## Tuning

- To change what counts as healthy, edit `PROMPT` in `constants.py`. Add a bullet for any product you eat often.
- Changing the prompt doesn't re-score rows that already have a score. Run with `--full-refresh` to apply it to everything.
