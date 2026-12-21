#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
env_file="${1:?Pass the absolute path to the Playground production env file}"

compose() {
  docker compose --project-name project-bobo-playground --env-file "$env_file" -f compose.yaml "$@"
}

compose config --quiet
compose build playground-migrate playground
compose run --rm --no-deps playground-migrate
if ! compose up -d --no-deps --wait --wait-timeout 120 playground; then
  compose logs --tail=100 playground
  exit 1
fi
