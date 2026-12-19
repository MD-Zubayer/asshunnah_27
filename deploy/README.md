# Oracle VPS deployment

The GitHub Actions workflow copies `backend/` and `deploy/` to
`/opt/assunnah/app` on every `main` push. No repository clone is needed on the
VPS. Keep the production `.env` at `/opt/assunnah/app/backend/.env`; it is not
committed and is not overwritten by the workflow.

The `.env` must define the Django/PostgreSQL/MinIO values and Cloudflare tunnel
token. Docker images are built locally on the VPS, so GHCR credentials are not
needed.

The first deployment should be started manually after checking the volumes and
the `/health/` endpoint. Later pushes to `main` run the GitHub Actions workflow,
which copies the latest source, builds the image on the VPS, runs migrations,
and checks the service health.
