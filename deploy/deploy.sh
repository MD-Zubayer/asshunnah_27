#!/usr/bin/env bash
set -Eeuo pipefail

IMAGE_TAG="${1:?Usage: ./deploy.sh <image-tag>}"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/assunnah}"
APP_DIR="${APP_DIR:-${DEPLOY_DIR}/app}"
DEPLOY_BRANCH="${DEPLOY_BRANCH:-main}"
COMPOSE_FILE="${COMPOSE_FILE:-${APP_DIR}/backend/docker-compose.prod.yml}"
STATE_FILE="${STATE_FILE:-${DEPLOY_DIR}/.current-image-tag}"
BACKUP_DIR="${BACKUP_DIR:-${DEPLOY_DIR}/backups}"

cd "${APP_DIR}/backend"
mkdir -p "$BACKUP_DIR"

previous_tag=''
if [[ -f "$STATE_FILE" ]]; then
  previous_tag="$(<"$STATE_FILE")"
fi

rollback() {
  if [[ -n "$previous_tag" ]]; then
    echo "Deployment failed; restoring image tag ${previous_tag}"
    export IMAGE_TAG="$previous_tag"
    docker compose -f "$COMPOSE_FILE" up -d backend cloudflared || true
  fi
}
trap rollback ERR

export IMAGE_TAG
docker compose -f "$COMPOSE_FILE" build backend

docker compose -f "$COMPOSE_FILE" up -d postgres minio

for attempt in 1 2 3 4 5 6; do
  if docker compose -f "$COMPOSE_FILE" exec -T postgres sh -c \
    'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"' >/dev/null 2>&1; then
    break
  fi
  if [[ "$attempt" == 6 ]]; then
    echo "PostgreSQL did not become ready"
    exit 1
  fi
  sleep 5
done

backup_file="${BACKUP_DIR}/postgres-$(date -u +%Y%m%dT%H%M%SZ)-${IMAGE_TAG}.sql"
docker compose -f "$COMPOSE_FILE" exec -T postgres sh -c \
  'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$backup_file"

docker compose -f "$COMPOSE_FILE" run --rm backend python manage.py migrate --noinput
docker compose -f "$COMPOSE_FILE" up -d backend cloudflared

for attempt in 1 2 3 4 5 6; do
  if curl --fail --silent --show-error http://127.0.0.1:8000/health/ >/dev/null; then
    printf '%s' "$IMAGE_TAG" > "$STATE_FILE"
    docker image prune -f
    trap - ERR
    echo "Deployment completed: ${IMAGE_TAG}"
    exit 0
  fi
  sleep 5
done

echo "Health check failed"
exit 1
