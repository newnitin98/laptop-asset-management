#!/usr/bin/env bash

set -euo pipefail

# shellcheck disable=SC1091
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/demo-common.sh"

require_demo_env_file

print_section "Resetting operational demo data"
compose run --rm -e NODE_ENV=demo -e CONFIRM_RESET_TEST_DATA=true app npm run db:reset-test-data

print_section "Re-seeding demo data"
compose run --rm app npm run db:seed

print_section "Checking demo health"
APP_PORT_VALUE="$(grep '^APP_PORT=' "$DEMO_ENV_FILE" | cut -d'"' -f2)"
curl -fsSL "http://127.0.0.1:${APP_PORT_VALUE}/api/health" >/dev/null

print_section "Demo reseed complete"
echo "Demo users remain available. Sign in with admin@itam.local / Admin@12345 or any Demo@12345 account."
