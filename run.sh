#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=${SADA_API_PORT:-8077}

# Install deps if lock file is missing or outdated
(cd "$SCRIPT_DIR/backend" && uv sync --quiet)
(cd "$SCRIPT_DIR/frontend" && npm install --silent)

# Start backend
(cd "$SCRIPT_DIR/backend" && uv run uvicorn sada.main:app --port "$PORT" --log-level warning) &
BACKEND_PID=$!

# Poll for backend health (up to 30 s)
printf "Starting backend"
for i in $(seq 1 30); do
  if curl -sf "http://localhost:${PORT}/api/health" >/dev/null 2>&1; then
    echo " ready."
    break
  fi
  printf "."
  sleep 1
done

# Start frontend dev server
(cd "$SCRIPT_DIR/frontend" && npm run dev) &
FRONTEND_PID=$!

echo ""
echo "Open http://localhost:5173"
echo "Press Ctrl-C to stop."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM

wait
