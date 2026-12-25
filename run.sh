#!/usr/bin/env bash
# Serves the game on this computer only. Usage: ./run.sh [port]
set -e
cd "$(dirname "$0")"
port="${1:-8123}"
echo "Coral is at http://localhost:$port  (Ctrl+C stops it)"
exec python3 -m http.server "$port" --bind 127.0.0.1
