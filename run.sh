#!/usr/bin/env bash
# Starts Coral and opens it in the browser. "./run.sh --serve 8123" only serves it.
cd "$(dirname "$0")" && exec python3 play.py "$@"
