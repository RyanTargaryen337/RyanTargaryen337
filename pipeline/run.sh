#!/usr/bin/env bash
# Runs clip_pipeline.py with the ClipsAI virtual environment's Python.
# Override the location with CLIPSAI_VENV=/path/to/venv.
set -euo pipefail
VENV="${CLIPSAI_VENV:-/home/user/clipsai/.venv}"
exec "$VENV/bin/python" "$(dirname "$0")/clip_pipeline.py" "$@"
