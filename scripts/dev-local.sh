#!/usr/bin/env bash
# Runs a fresh local Git Visualizer backend and client with two loopback-only Docker services.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
if [[ "${1:-}" == "--upstream-main" ]]; then
  root=$(mktemp -d "${TMPDIR:-/tmp}/gitviz-main.XXXXXX")
  git clone --depth 1 --branch main https://github.com/bhoomikakandhari/git-visualizer.git "$root"
  cd "$root"
  printf '%s\n' "Running original upstream main from $root" \
    'The upstream API uses its default network binding. Run this comparison only on a trusted network.'
  shift
fi
export PATH="$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"
command -v docker >/dev/null || { echo 'Docker CLI not found. Install and open Docker Desktop.' >&2; exit 1; }
docker info --format '{{.ServerVersion}}' >/dev/null || { echo 'Docker Desktop is not reachable from this terminal.' >&2; exit 1; }
command -v node >/dev/null && command -v npm >/dev/null || { echo 'Install Node.js 24 and npm.' >&2; exit 1; }
if command -v lsof >/dev/null; then
  for port in 4000 5175; do
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
      echo "Port $port is busy. Stop the earlier preview first." >&2; exit 1
    fi
  done
fi
if [[ "${1:-}" != "--skip-install" ]]; then
  (cd server && npm install --no-audit --no-fund)
  (cd client && npm install --no-audit --no-fund)
fi
mongo= redis= api=
cleanup() {
  if [[ -n "$api" ]]; then kill "$api" 2>/dev/null || true; fi
  if [[ -n "$redis" ]]; then docker stop "$redis" >/dev/null 2>&1 || true; fi
  if [[ -n "$mongo" ]]; then docker stop "$mongo" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
mongo=$(docker run --rm -d -p 127.0.0.1::27017 mongo:7)
redis=$(docker run --rm -d -p 127.0.0.1::6379 redis:7-alpine)
for ((attempt=1; attempt<=60; attempt++)); do
  if docker exec "$mongo" mongosh --quiet --eval 'db.adminCommand({ping:1}).ok' 2>/dev/null | grep -qx 1 &&
     docker exec "$redis" redis-cli ping 2>/dev/null | grep -qx PONG; then break; fi
  if [[ "$attempt" == 60 ]]; then echo 'MongoDB or Redis did not start.' >&2; exit 1; fi
  sleep 2
done
MONGO_URL="mongodb://$(docker port "$mongo" 27017/tcp)/gitviz" \
REDIS_URL="redis://$(docker port "$redis" 6379/tcp)" \
RUN_WORKER=true HOST=127.0.0.1 PORT=4000 CLIENT_ORIGIN=http://127.0.0.1:5175 \
node "$root/server/src/index.js" &
api=$!
for ((attempt=1; attempt<=30; attempt++)); do
  kill -0 "$api" 2>/dev/null || { echo 'API exited. See the error above.' >&2; exit 1; }
  if curl -s --max-time 2 -o /dev/null http://127.0.0.1:4000/; then break; fi
  if [[ "$attempt" == 30 ]]; then echo 'API did not start.' >&2; exit 1; fi
  sleep 1
done
cd client
NODE_OPTIONS="${NODE_OPTIONS:-} --dns-result-order=ipv4first" npm run dev -- --host 127.0.0.1 --port 5175 --strictPort --open /
