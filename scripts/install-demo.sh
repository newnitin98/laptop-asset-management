#!/usr/bin/env bash

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEMO_ENV_TEMPLATE="$PROJECT_ROOT/.env.demo.example"
DEMO_ENV_FILE="${DEMO_ENV_FILE:-$PROJECT_ROOT/.env.demo}"
COMPOSE_FILE="$PROJECT_ROOT/docker-compose.prod.yml"

require_root() {
  if [ "${EUID:-$(id -u)}" -ne 0 ]; then
    echo "Run this installer with sudo." >&2
    exit 1
  fi
}

print_section() {
  printf '\n==> %s\n' "$1"
}

ensure_ubuntu() {
  if [ ! -f /etc/os-release ]; then
    echo "Cannot determine operating system. Ubuntu 22.04+ is required." >&2
    exit 1
  fi

  # shellcheck disable=SC1091
  . /etc/os-release

  if [ "${ID:-}" != "ubuntu" ]; then
    echo "This installer supports Ubuntu EC2 instances only. Detected: ${PRETTY_NAME:-unknown}" >&2
    exit 1
  fi
}

ensure_base_packages() {
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg lsb-release openssl
}

install_docker_if_missing() {
  if command -v docker >/dev/null 2>&1; then
    return
  fi

  print_section "Installing Docker Engine"
  curl -fsSL https://get.docker.com | sh
}

install_compose_if_missing() {
  if docker compose version >/dev/null 2>&1; then
    return
  fi

  print_section "Installing Docker Compose plugin"
  apt-get update -y
  apt-get install -y docker-compose-plugin
}

prepare_docker_service() {
  systemctl enable --now docker
}

resolve_compose_cmd() {
  if docker compose version >/dev/null 2>&1; then
    COMPOSE_CMD=(docker compose)
    return
  fi

  if command -v docker-compose >/dev/null 2>&1; then
    COMPOSE_CMD=(docker-compose)
    return
  fi

  echo "Docker Compose is not available after installation." >&2
  exit 1
}

compose() {
  "${COMPOSE_CMD[@]}" --env-file "$DEMO_ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

generate_secret() {
  openssl rand -base64 32 | tr -d '\n'
}

detect_public_ip() {
  local token
  local public_ip

  token="$(curl -fsSL -X PUT 'http://169.254.169.254/latest/api/token' -H 'X-aws-ec2-metadata-token-ttl-seconds: 21600' 2>/dev/null || true)"
  if [ -n "$token" ]; then
    public_ip="$(curl -fsSL -H "X-aws-ec2-metadata-token: $token" 'http://169.254.169.254/latest/meta-data/public-ipv4' 2>/dev/null || true)"
    if [ -n "$public_ip" ]; then
      printf '%s' "$public_ip"
      return
    fi
  fi

  public_ip="$(curl -fsSL https://checkip.amazonaws.com 2>/dev/null | tr -d '\n' || true)"
  if [ -n "$public_ip" ]; then
    printf '%s' "$public_ip"
    return
  fi

  hostname -I 2>/dev/null | awk '{print $1}'
}

write_demo_env_file() {
  local postgres_user postgres_password postgres_db app_port public_host nextauth_url nextauth_secret database_url

  postgres_user="${POSTGRES_USER:-postgres}"
  postgres_password="${POSTGRES_PASSWORD:-$(generate_secret | tr '/+=' 'xyz' | cut -c1-24)}"
  postgres_db="${POSTGRES_DB:-itam}"
  app_port="${APP_PORT:-3000}"

  public_host="${DEMO_PUBLIC_HOST:-$(detect_public_ip)}"
  if [ -z "$public_host" ]; then
    public_host="localhost"
  fi

  nextauth_url="${NEXTAUTH_URL:-}"
  if [ -z "$nextauth_url" ]; then
    if [[ "$public_host" =~ ^https?:// ]]; then
      nextauth_url="$public_host"
    else
      nextauth_url="http://$public_host:$app_port"
    fi
  fi

  nextauth_secret="${NEXTAUTH_SECRET:-$(generate_secret)}"
  database_url="postgresql://${postgres_user}:${postgres_password}@postgres:5432/${postgres_db}?schema=public"

  if [ -f "$DEMO_ENV_TEMPLATE" ]; then
    cp "$DEMO_ENV_TEMPLATE" "$DEMO_ENV_FILE"
  else
    cat >"$DEMO_ENV_FILE" <<'EOF'
POSTGRES_USER=""
POSTGRES_PASSWORD=""
POSTGRES_DB=""
DATABASE_URL=""
NEXTAUTH_SECRET=""
NEXTAUTH_URL=""
NODE_ENV="production"
APP_PORT="3000"
EOF
  fi

  cat >"$DEMO_ENV_FILE" <<EOF
POSTGRES_USER="$postgres_user"
POSTGRES_PASSWORD="$postgres_password"
POSTGRES_DB="$postgres_db"
DATABASE_URL="$database_url"
NEXTAUTH_SECRET="$nextauth_secret"
NEXTAUTH_URL="$nextauth_url"
NODE_ENV="production"
APP_PORT="$app_port"
EOF
}

wait_for_postgres() {
  print_section "Waiting for PostgreSQL"
  local attempt

  for attempt in $(seq 1 30); do
    if compose exec -T postgres pg_isready -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-itam}" >/dev/null 2>&1; then
      return
    fi
    sleep 2
  done

  echo "PostgreSQL did not become ready in time." >&2
  exit 1
}

run_migrations_and_seed() {
  print_section "Running Prisma migrations"
  compose run --rm app npx prisma migrate deploy

  print_section "Seeding demo data"
  compose run --rm app npm run db:seed
}

wait_for_health() {
  print_section "Verifying application health"
  local attempt app_port health_url

  app_port="$(grep '^APP_PORT=' "$DEMO_ENV_FILE" | cut -d'"' -f2)"
  health_url="http://127.0.0.1:${app_port}/api/health"

  for attempt in $(seq 1 30); do
    if curl -fsSL "$health_url" >/dev/null 2>&1; then
      return
    fi
    sleep 2
  done

  echo "Health check failed at $health_url" >&2
  exit 1
}

print_summary() {
  local nextauth_url
  nextauth_url="$(grep '^NEXTAUTH_URL=' "$DEMO_ENV_FILE" | cut -d'"' -f2)"

  print_section "Demo deployment complete"
  cat <<EOF
Application URL:
  $nextauth_url

Health endpoint:
  ${nextauth_url%/}/api/health

Primary admin:
  admin@itam.local / Admin@12345

Demo users:
  aisha.patel@itam.local / Demo@12345
  rohan.mehta@itam.local / Demo@12345
  priya.sharma@itam.local / Demo@12345
  kavya.iyer@itam.local / Demo@12345
  neha.gupta@itam.local / Demo@12345
  arjun.verma@itam.local / Demo@12345
EOF
}

main() {
  require_root
  ensure_ubuntu
  ensure_base_packages
  install_docker_if_missing
  install_compose_if_missing
  prepare_docker_service
  resolve_compose_cmd

  print_section "Preparing demo environment file"
  write_demo_env_file
  set -a
  # shellcheck disable=SC1090
  . "$DEMO_ENV_FILE"
  set +a

  print_section "Building and starting PostgreSQL"
  compose up -d postgres
  wait_for_postgres

  print_section "Building application image"
  compose build app

  run_migrations_and_seed

  print_section "Starting application"
  compose up -d app

  wait_for_health
  print_summary
}

main "$@"
