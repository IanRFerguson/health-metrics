from typing import Optional

from google.cloud.secretmanager_v1 import SecretManagerServiceClient

from common.logger import metrics_logger

#####


def get_secret_value(
    secret_name: str,
    secret_client: Optional[SecretManagerServiceClient] = None,
    version: Optional[str] = "latest",
    gcp_project_id: str = "ian-is-online",
) -> str:
    """
    Fetches the value of a secret from Google Cloud Secret Manager.

    Args:
        secret_name: str, the name of the secret to fetch.
        secret_client: Optional[SecretManagerServiceClient], the client to use for fetching the secret.
        version: Optional[str], the version of the secret to fetch (default is "latest").
        gcp_project_id: str, the GCP project ID where the secret is stored.

    Returns:
        str, the value of the secret.
    """

    secret_client = secret_client or SecretManagerServiceClient()

    metrics_logger.info("Fetching secret value for: %s", secret_name)
    metrics_logger.debug("%s %s %s", gcp_project_id, secret_name, version)

    secret_path = secret_client.secret_version_path(
        gcp_project_id, secret_name, version
    )
    response = secret_client.access_secret_version(request={"name": secret_path})

    return response.payload.data.decode("UTF-8")
