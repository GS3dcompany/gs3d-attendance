#!/bin/bash
# GS3D Attendance System - Boot Script
# Sources env vars from .env and starts/stays running the server.
# Call this from /start.sh or any process manager.
# SECURITY: No secrets are embedded here. All env values come from .env (gitignored).

set -uo pipefail

PROJECT_DIR="/home/z/my-project"
ENV_FILE="$PROJECT_DIR/.env"
LOG="$PROJECT_DIR/server.log"

# ── Load env (never create .env from this script) ──
if [ ! -f "$ENV_FILE" ]; then
    echo "[$(date)] FATAL: $ENV_FILE not found. Create it with your real values (see .env.example) and re-run." >&2
    exit 1
fi
set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

# Find the standalone server entry (path nests under the project name in newer Next versions)
SERVER_JS="$(find "$PROJECT_DIR/.next/standalone" -maxdepth 2 -name server.js 2>/dev/null | head -1)"
BUILD_DIR="$(dirname "$SERVER_JS" 2>/dev/null)"

# If build doesn't exist, build it
if [ ! -f "$BUILD_DIR/server.js" ]; then
    echo "[$(date)] No build found, running bun run build..."
    cd "$PROJECT_DIR"
    NODE_OPTIONS="--max-old-space-size=1536" bun run build 2>&1 | tail -5
    SERVER_JS="$(find "$PROJECT_DIR/.next/standalone" -maxdepth 2 -name server.js 2>/dev/null | head -1)"
    BUILD_DIR="$(dirname "$SERVER_JS" 2>/dev/null)"
fi

# Start/restart loop
cd "$BUILD_DIR" || { echo "[$(date)] FATAL: build dir missing ($BUILD_DIR). Run: bun run build" >&2; exit 1; }
NODE_OPTIONS="--max-old-space-size=128"
while true; do
    echo "[$(date)] Starting GS3D Attendance server on port 3020..."
    bun server.js >> "$LOG" 2>&1
    EXIT=$?
    echo "[$(date)] Server exited (code=$EXIT), restarting in 3s..."
    sleep 3
done
