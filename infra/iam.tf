locals {
  health_sa_roles = [
    "storage.admin",
    "bigquery.admin",
    "bigquery.jobUser",
    "cloudbuild.builds.editor",
    "logging.logWriter",
    "artifactregistry.createOnPushWriter",
    "run.admin",
    "iam.serviceAccountUser",
    "iam.serviceAccountTokenCreator",
    "aiplatform.user",
    "bigquery.connectionUser",
    "storage.bucketViewer",
    "dataproc.admin",
    "dataproc.worker",
    "monitoring.notificationChannelEditor",
    "monitoring.alertPolicyEditor",
    "workflows.invoker",
    "workflows.viewer", # list active executions for the run-pipeline concurrency guard
    "eventarc.eventReceiver",
    "secretmanager.secretAccessor"
  ]
}

resource "google_service_account" "health_metrics_sa" {
  account_id   = "health-metrics-sa"
  display_name = "Health Metrics Service Account"
}

resource "google_project_iam_member" "health_metrics_sa_roles" {
  for_each = toset(local.health_sa_roles)
  project  = "ian-is-online"
  role     = "roles/${each.value}"
  member   = "serviceAccount:${google_service_account.health_metrics_sa.email}"
}
