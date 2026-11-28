from typing import Optional

import click
import polars as pl
from klondike.gcp.bigquery import BigQueryConnector

from common.logger import metrics_logger
from scores.workout_scores.constants import (
    INPUT_TABLE,
    JEV_API_KEY,
    KLONDIKE_CONNECTOR,
    OUTPUT_TABLE,
    WORKOUT_QUESTIONS,
)
from scores.workout_scores.jev_model import JevScoringModel

#####


def get_workouts_to_score(kbq: BigQueryConnector) -> pl.DataFrame:
    """
    Fetches a DataFrame of workouts to score from the input table.

    Args:
        kbq: BigQueryConnector, the connector to use for querying the database.

    Returns:
        pl.DataFrame, the DataFrame containing the workouts to score.
    """

    query = f"SELECT * FROM {INPUT_TABLE}"
    df = kbq.query(query)

    return df


@click.command()
@click.option("--limit", type=int, default=None, help="Only score the first N rows")
@click.option(
    "--full-refresh", is_flag=True, help="Drop the output table before writing"
)
def cli(limit: int | None = None, full_refresh: bool = False):
    metrics_logger.info("Starting Jev workout scoring...")

    if full_refresh:
        metrics_logger.info("Full refresh: dropping %s", OUTPUT_TABLE)
        KLONDIKE_CONNECTOR.query(f"DROP TABLE IF EXISTS {OUTPUT_TABLE};")
        df = KLONDIKE_CONNECTOR.query(f"SELECT * FROM {INPUT_TABLE}")
    else:
        df = get_workouts_to_score(kbq=KLONDIKE_CONNECTOR)

    if df.is_empty():
        metrics_logger.info("No workouts to score. Exiting.")
        return

    if limit:
        df = df.head(n=limit)

    ###

    metrics_logger.info("Scoring %d workouts...", df.height)
    with JevScoringModel(
        questions=WORKOUT_QUESTIONS,
        api_key=JEV_API_KEY,
        exclude_columns=("target_date",),
    ) as model:
        scored = model.score_frame(df)

    ###

    metrics_logger.info("Writing scored data to %s...", OUTPUT_TABLE)
    KLONDIKE_CONNECTOR.write_dataframe(
        df=scored, table_name=OUTPUT_TABLE, if_exists="drop"
    )
    metrics_logger.info("Success!")


#####

if __name__ == "__main__":
    cli()
