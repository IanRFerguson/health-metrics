resource "google_cloud_run_v2_job" "load_job" {
  name           = "load-job"
  location       = "us-central1"
  client         = "gcloud"
  client_version = "552.0.0"

  template {
    template {

      service_account = google_service_account.health_metrics_sa.email
      max_retries     = 0

      containers {
        image = "us-central1-docker.pkg.dev/ian-is-online/health-metrics/pipeline-image:latest"

        command = ["uv"]
        args    = ["run", "/app/src/health_data/run_health_data.py"]

        env {
          name  = "STAGE"
          value = "production"
        }

        env {
          name  = "DESTINATION_SCHEMA_PROD"
          value = "health"
        }

        env {
          name  = "GCS_BUCKET_NAME"
          value = var.GCS_BUCKET_NAME
        }
      }
    }
  }
}


resource "google_cloud_run_v2_job" "transform_job_pre_gemini" {
  name     = "transform-job-pre-gemini"
  location = "us-central1"

  template {
    template {

      service_account = google_service_account.health_metrics_sa.email
      max_retries     = 0

      containers {
        image   = "us-central1-docker.pkg.dev/ian-is-online/health-metrics/pipeline-image:latest"
        command = ["/bin/sh", "-c"]
        args    = ["cd /app/src/analytics && uv run dbt build -t cloud -s +tag:pre_gemini"]

        env {
          name  = "DBT_PROFILES_DIR"
          value = "/app/src/analytics"
        }
      }
    }
  }
}

resource "google_cloud_run_v2_job" "transform_job_post_gemini" {
  name     = "transform-job-post-gemini"
  location = "us-central1"

  template {
    template {

      service_account = google_service_account.health_metrics_sa.email
      max_retries     = 0

      containers {
        image   = "us-central1-docker.pkg.dev/ian-is-online/health-metrics/pipeline-image:latest"
        command = ["/bin/sh", "-c"]
        args    = ["cd /app/src/analytics && uv run dbt build -t cloud -s tag:post_gemini+"]

        env {
          name  = "DBT_PROFILES_DIR"
          value = "/app/src/analytics"
        }
      }
    }
  }
}

resource "google_cloud_run_v2_job" "gemini_food_annotations" {
  name           = "gemini--food-scores"
  location       = "us-central1"
  client         = "gcloud"
  client_version = "552.0.0"

  template {
    template {

      service_account = google_service_account.health_metrics_sa.email
      max_retries     = 0
      timeout         = "3600s"

      containers {
        image = "us-central1-docker.pkg.dev/ian-is-online/health-metrics/pipeline-image:latest"

        command = ["uv"]
        args    = ["run", "/app/src/scores/food_scores/run_gemini_health_scores.py"]

        env {
          name  = "STAGE"
          value = "production"
        }

        env {
          name  = "DESTINATION_SCHEMA_PROD"
          value = "health"
        }

        env {
          name  = "GCS_BUCKET_NAME"
          value = var.GCS_BUCKET_NAME
        }

        env {
          name = "GEMINI_API_KEY"
          value_source {
            secret_key_ref {
              secret  = "gemini-api-key"
              version = "latest"
            }
          }
        }
      }
    }
  }
}

resource "google_cloud_run_v2_job" "jev_workout_annotations" {
  name           = "jev--workout-scores"
  location       = "us-central1"
  client         = "gcloud"
  client_version = "552.0.0"

  template {
    template {

      service_account = google_service_account.health_metrics_sa.email
      max_retries     = 0

      containers {
        image = "us-central1-docker.pkg.dev/ian-is-online/health-metrics/pipeline-image:latest"

        command = ["uv"]
        args    = ["run", "/app/src/scores/workout_scores/run_jev_workout_scores.py"]

        env {
          name  = "STAGE"
          value = "production"
        }
      }
    }
  }
}
