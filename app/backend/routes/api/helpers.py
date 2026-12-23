from flask import request
from google.cloud import bigquery

from common.logger import metrics_logger

from . import BQ_CLIENT

#####

# The year to report on: the `year` URL parameter if there is one, otherwise the
# latest year with weekly data. Early in January that is still last year, so the
# dashboard doesn't go blank on New Year's Day
SELECTED_YEAR = """
COALESCE(
    @year,
    (
        SELECT MAX(EXTRACT(YEAR FROM start_date))
        FROM `ian-is-online.health_metrics_marts.metrics_per_week`
    )
)
"""


def run_query_for_year(query: str) -> list[dict]:
    """
    Runs a query that filters on SELECTED_YEAR, using the
    current request's optional `year` URL parameter.

    Args:
        query: str, the SQL to run. It must include SELECTED_YEAR.

    Returns:
        list[dict], one dictionary per row.
    """

    year = request.args.get("year", type=int)
    metrics_logger.debug(f"Executing query (year={year}): {query}")

    job_config = bigquery.QueryJobConfig(
        query_parameters=[bigquery.ScalarQueryParameter("year", "INT64", year)]
    )
    results = BQ_CLIENT.query(query, job_config=job_config).result()

    data = [dict(row) for row in results]
    metrics_logger.info(f"Retrieved {len(data)} records from BigQuery")

    return data
