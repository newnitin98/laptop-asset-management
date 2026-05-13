#!/usr/bin/env bash

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEMO_ENV_FILE="${DEMO_ENV_FILE:-$PROJECT_ROOT/.env.demo}"
COMPOSE_FILE="${COMPOSE_FILE:-$PROJECT_ROOT/docker-compose.prod.yml}"

if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD=(docker-compose)
else
  COMPOSE_CMD=()
fi

compose() {
  if [ "${#COMPOSE_CMD[@]}" -eq 0 ]; then
    echo "Docker Compose is not available. Install it first or run install-demo.sh." >&2
    exit 1
  fi

  "${COMPOSE_CMD[@]}" --env-file "$DEMO_ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

print_section() {
  printf '\n==> %s\n' "$1"
}

require_demo_env_file() {
  if [ ! -f "$DEMO_ENV_FILE" ]; then
    echo "Demo env file not found at $DEMO_ENV_FILE" >&2
    echo "Run scripts/install-demo.sh first." >&2
    exit 1
  fi
}
