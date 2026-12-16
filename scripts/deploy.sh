#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_root"

compose() {
  bash scripts/compose.sh "$@"
}

require_database() {
  # 일반 앱 배포에서는 DB 컨테이너를 생성하거나 교체하지 않는다.
  compose exec -T postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
}

deploy_app() {
  require_database
  compose build migrate app
  # 성공한 경우에만 앱을 교체한다. 실패한 마이그레이션 출력은 배포 로그에 남는다.
  compose run --rm --no-deps migrate
  if ! compose up -d --no-deps --wait --wait-timeout 120 app; then
    compose logs --tail=100 app
    return 1
  fi
}

deploy_observability() {
  compose pull loki alloy grafana prometheus
  compose run --rm --no-deps --entrypoint /bin/promtool prometheus check config /etc/prometheus/prometheus.yml
  compose run --rm --no-deps loki -config.file=/etc/loki/config.yaml -verify-config=true
  compose run --rm --no-deps alloy validate /etc/alloy/config.alloy
  # Bind-mounted config content is not part of Compose's container config hash.
  # Recreate collectors so config-only deployments also reopen the current files.
  if ! compose up -d --no-deps --force-recreate --wait --wait-timeout 120 loki alloy grafana prometheus; then
    compose logs --tail=100 loki alloy grafana prometheus
    return 1
  fi

  # Require fresh samples from both exporters, including the Compose service label.
  for attempt in {1..12}; do
    if compose exec -T grafana wget -q -O /dev/null http://loki:3100/ready &&
      compose exec -T grafana wget -qO- 'http://prometheus:9090/api/v1/query?query=time()-timestamp(node_memory_MemTotal_bytes)%3C45' | grep -q '"value":' &&
      compose exec -T grafana wget -qO- 'http://prometheus:9090/api/v1/query?query=time()-timestamp(container_memory_working_set_bytes%7Bservice_name%3D%22alloy%22%7D)%3C45' | grep -q '"value":'; then
      return 0
    fi
    sleep 5
  done
  compose logs --tail=100 loki alloy prometheus
  return 1
}

case "${1:-}" in
  app)
    compose config --quiet
    deploy_app
    ;;
  observability)
    compose config --quiet
    deploy_observability
    ;;
  bootstrap)
    compose config --quiet
    compose up -d --wait --wait-timeout 120 postgres
    deploy_app
    compose up -d --no-deps cloudflared
    deploy_observability
    ;;
  *)
    echo "Usage: bash scripts/deploy.sh {app|observability|bootstrap}" >&2
    exit 2
    ;;
esac
