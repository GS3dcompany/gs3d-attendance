#!/bin/bash
# GS3D Attendance System - Boot Script
# This script ensures .env vars are set and server starts/stays running
# Call this from /start.sh or any process manager

export DATABASE_URL="file:/home/z/my-project/db/custom.db"
export SESSION_SECRET="SESSION_SECRET_REMOVED"
export NEXTAUTH_SECRET="NEXTAUTH_SECRET_REMOVED"
export NEXTAUTH_URL="http://localhost:3000"
export NODE_ENV="production"

PROJECT_DIR="/home/z/my-project"
BUILD_DIR="$PROJECT_DIR/.next/standalone"
LOG="$PROJECT_DIR/server.log"

# Ensure .env also exists (for prisma etc.)
cat > "$PROJECT_DIR/.env" << ENV_EOF
DATABASE_URL=$DATABASE_URL
SESSION_SECRET=$SESSION_SECRET
NEXTAUTH_SECRET=$NEXTAUTH_SECRET
NEXTAUTH_URL=$NEXTAUTH_URL
NODE_ENV=$NODE_ENV
ENV_EOF

# If build doesn't exist, build it
if [ ! -f "$BUILD_DIR/server.js" ]; then
    echo "[$(date)] No build found, running bun run build..."
    cd "$PROJECT_DIR"
    NODE_OPTIONS="--max-old-space-size=1536" bun run build 2>&1 | tail -5
fi

# Start/restart loop
cd "$BUILD_DIR"
NODE_OPTIONS="--max-old-space-size=128"
while true; do
    echo "[$(date)] Starting GS3D Attendance server on port 3000..."
    bun server.js >> "$LOG" 2>&1
    EXIT=$?
    echo "[$(date)] Server exited (code=$EXIT), restarting in 3s..."
    sleep 3
done
