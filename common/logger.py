import logging
import os
import sys

from colorlog import ColoredFormatter
from google.cloud.logging import Client as LoggingClient

#####

# NOTE: Don't name this logger "google.cloud.*" - Cloud Logging's setup_logging()
# stops those loggers from propagating (to avoid recursion), which silently
# drops every INFO/DEBUG message
metrics_logger = logging.getLogger("health_metrics")
metrics_logger.setLevel("INFO")

# Cloud Run sets one of these; used to tell deployed runs apart from local ones
_RUNNING_ON_CLOUD_RUN = bool(
    os.environ.get("CLOUD_RUN_JOB") or os.environ.get("K_SERVICE")
)


def _add_stdout_handler(logger: logging.Logger) -> None:
    _handler = logging.StreamHandler(sys.stdout)
    _handler.setFormatter(
        ColoredFormatter(
            "%(log_color)s%(levelname)s%(reset)s %(message)s",
            reset=True,
            log_colors={
                "DEBUG": "cyan",
                "INFO": "green",
                "WARNING": "yellow",
                "ERROR": "red",
                "CRITICAL": "red,bg_white",
            },
            style="%",
        )
    )
    logger.addHandler(_handler)


# If we're running production, persist logs to Google Cloud Logging
# (attached to the root logger, which metrics_logger propagates to)
if os.environ.get("STAGE") == "production":
    logging_client = LoggingClient()
    logging_client.setup_logging()

    # When running production locally, also echo logs to the terminal
    if not _RUNNING_ON_CLOUD_RUN:
        _add_stdout_handler(metrics_logger)

# Otherwise, log to stdout with colored output only
else:
    _add_stdout_handler(metrics_logger)
    metrics_logger.propagate = False

if os.environ.get("DEBUG") == "true":
    metrics_logger.setLevel("DEBUG")
    metrics_logger.debug("Logging at debug level")
