import os

from klondike.gcp.bigquery import BigQueryConnector
from typesafe_sdk import Score

from common import get_secret_value

#####

PRODUCTION_RUN = os.environ.get("STAGE", "") == "production"

INPUT_TABLE = "dbt_health_metrics_staging.stg__00__workouts"
OUTPUT_TABLE = f"{'dev__staging' if not PRODUCTION_RUN else 'scored_health_metrics'}.workouts_scored"


JEV_API_KEY = get_secret_value(secret_name="jev-api-key", version="1")


if os.environ.get("STAGE") == "dev":
    KLONDIKE_CONNECTOR = BigQueryConnector(
        app_creds=os.environ["GOOGLE_APPLICATION_CREDENTIALS"]
    )
else:
    KLONDIKE_CONNECTOR = BigQueryConnector(bypass_env_variable=True)

# One Score per dimension; criteria are ordered low -> high (level 0, 1, 2, ...)
# Describe concrete situations rather than degrees ("moderately hard" doesn't help Jev)
WORKOUT_QUESTIONS = {
    "intensity": Score(
        instructions="How physically demanding was this workout?",
        criteria=[
            "Easy recovery effort: slow jog or light lifting, breathing barely elevated",
            "Steady moderate effort: comfortable pace or standard sets, could hold a conversation",
            "Hard effort: tempo pace, intervals, or heavy lifting; conversation difficult",
            "Near-maximal effort: race pace, long hard run, or very heavy lifting to failure",
        ],
    ),
    "volume": Score(
        instructions="How much total work did this workout represent?",
        criteria=[
            "Short session: under ~20 minutes or under ~2 miles",
            "Typical session: roughly 30-45 minutes or 3-5 miles",
            "Long session: roughly an hour or 6-9 miles",
            "Very long session: well over an hour or 10+ miles",
        ],
    ),
}
