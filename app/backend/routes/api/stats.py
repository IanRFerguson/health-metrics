from flask import jsonify

from common.logger import metrics_logger

from . import bp
from .helpers import SELECTED_YEAR, run_query_for_year

#####


@bp.route("/weekly-stats", methods=["GET"])
def get_weekly_stats():
    """
    This endpoint hits the analytical dbt models in BigQuery
    to get weekly health metrics for the selected year.
    """

    metrics_logger.info("Fetching weekly health metrics from BigQuery")

    # TODO - Let's move the project / dataset to a config at some point
    query = f"""
    SELECT 
        * 
    FROM `ian-is-online.health_metrics_marts.metrics_per_week`
    WHERE EXTRACT(YEAR FROM start_date) = {SELECTED_YEAR}
    ORDER BY start_date
    """

    return jsonify(run_query_for_year(query))


@bp.route("/daily-stats", methods=["GET"])
def get_daily_stats():
    """
    This endpoint hits the analytical dbt models in BigQuery
    to get daily health metrics for the selected year.
    """

    metrics_logger.info("Fetching daily health metrics from BigQuery")

    # TODO - Let's move the project / dataset to a config at some point
    query = f"""
    SELECT 
        * EXCEPT(target_date),
        target_date AS start_date
    FROM `ian-is-online.health_metrics_marts.metrics_per_day`
    WHERE EXTRACT(YEAR FROM target_date) = {SELECTED_YEAR}
    ORDER BY target_date
    """

    return jsonify(run_query_for_year(query))


@bp.route("/monthly-stats", methods=["GET"])
def get_monthly_stats():
    """
    This endpoint hits the analytical dbt models in BigQuery
    to get monthly health metrics for the selected year.
    """

    metrics_logger.info("Fetching monthly health metrics from BigQuery")

    # TODO - Let's move the project / dataset to a config at some point
    query = f"""
    SELECT
        year,
        month,

        -- Health
        min_weight_lb,
        max_weight_lb,
        avg_weight_lb,
        avg_daily_protein,
        avg_step_count,
        pct_good_days * 100.0 AS pct_good_days,

        -- Exercise
        pct_weeks_running_goal_met * 100.0 AS pct_weeks_running_goal_met,
        running_workouts,
        total_miles_run,
        strength_workouts,
        avg_run_intensity,
        avg_strength_intensity,
        avg_mile_seconds
    FROM `ian-is-online.health_metrics_marts.metrics_per_month`
    WHERE year = {SELECTED_YEAR}
    ORDER BY year, month
    """

    return jsonify(run_query_for_year(query))
