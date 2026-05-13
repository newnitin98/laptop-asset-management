#!/usr/bin/env bash

set -euo pipefail

# shellcheck disable=SC1091
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/demo-common.sh"

DELETE_CODE=false
if [ "${1:-}" = "--delete-code" ]; then
  DELETE_CODE=true
fi

require_demo_env_file

print_section "Stopping demo containers"
compose down

read -r -p "Remove PostgreSQL volumes and demo data as well? [y/N] " REMOVE_VOLUMES
if [[ "$REMOVE_VOLUMES" =~ ^[Yy]$ ]]; then
  print_section "Removing containers and volumes"
  compose down -v
fi

if [ "$DELETE_CODE" = true ]; then
  read -r -p "Delete the project directory at $PROJECT_ROOT too? [y/N] " REMOVE_CODE
  if [[ "$REMOVE_CODE" =~ ^[Yy]$ ]]; then
    print_section "Deleting project directory"
    rm -rf "$PROJECT_ROOT"
    exit 0
  fi
fi

print_section "Demo uninstall complete"
echo "Project files were preserved at $PROJECT_ROOT."
