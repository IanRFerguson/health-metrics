import os

from klondike.gcp.bigquery import BigQueryConnector
from typesafe_sdk import Score

from common import get_secret_value

#####

PRODUCTION_RUN = os.environ.get("STAGE", "") == "production"

INPUT_TABLE = "health_metrics_staging.stg__00__workouts"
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
        instructions=(
            "Rate the physical exertion of the workout using the available metrics, ignoring total duration. "
            "For runs, weight pace_seconds, average_heart_rate, max_heart_rate, and active_energy. "
            "For FUNCTIONAL STRENGTH TRAINING and OUTDOOR CYCLING where pace_seconds is null, weight "
            "average_heart_rate, max_heart_rate (including spikes above average_heart_rate), and active_energy."
        ),
        criteria=[
            "Low exertion: easy walk or low-strain session with low average_heart_rate (under ~100 bpm) and minimal max_heart_rate spike.",
            "Steady moderate exertion: brisk walk, easy cycle, or controlled strength/run session with average_heart_rate roughly 100-135 bpm and moderate max_heart_rate.",
            "Hard exertion: sustained run or intense strength/conditioning session with average_heart_rate around 135-150 bpm or max_heart_rate reaching ~155+ bpm.",
            "Very hard / peak exertion: fast or sustained high-output effort with average_heart_rate above ~150 bpm or sustained high active_energy burn rate.",
        ],
    ),
    "volume": Score(
        instructions=(
            "Rate total session workload primarily from workout_duration and active_energy, using "
            "distance_in_miles when present for runs and walks."
        ),
        criteria=[
            "Brief session: under ~25 minutes (often ~1-2 miles walking/cycling or a ~17-23 minute strength session).",
            "Standard session: roughly 25-40 minutes (or ~2-4 miles).",
            "Long session: roughly 40-60 minutes (or ~4-6 miles).",
            "Extended session: over 60 minutes or 6+ miles.",
        ],
    ),
}
