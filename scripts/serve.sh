#!/usr/bin/env bash
set -euo pipefail

PORT="${PORT:-4173}"
HOST="127.0.0.1"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Ascensor 2026 serving ${ROOT_DIR}"
echo "Open: http://${HOST}:${PORT}/"
echo "Legacy 2011 demo: http://${HOST}:${PORT}/legacy/"

cd "${ROOT_DIR}"
exec python3 -m http.server "${PORT}" --bind "${HOST}"
