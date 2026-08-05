#!/bin/bash
# Server watchdog with 256MB heap cap for maximum stability
# Production build + tight memory = works in 4GB constrained container
# Auto-rebuilds on restart to pick up code changes

PROJECT_DIR="/home/z/my-project"
LOG_FILE="$PROJECT_DIR/dev.log"

cd "$PROJECT_DIR"

while true; do
  # Check if rebuild needed
  NEED_BUILD=false
  if [ ! -f ".next/standalone/server.js" ]; then
    NEED_BUILD=true
  fi

  if [ "$NEED_BUILD" = true ]; then
    echo "[$(date '+%H:%M:%S')] Building..." > "$LOG_FILE"
    rm -rf .next
    NODE_OPTIONS="--max-old-space-size=1536" npx next build >> "$LOG_FILE" 2>&1
    if [ $? -eq 0 ]; then
      cp -r .next/static .next/standalone/.next/ 2>/dev/null
      cp -r public .next/standalone/ 2>/dev/null
      echo "[$(date '+%H:%M:%S')] Build complete" >> "$LOG_FILE"
    else
      echo "[$(date '+%H:%M:%S')] Build failed — retrying in 5s" >> "$LOG_FILE"
      sleep 5
      continue
    fi
  fi

  echo "[$(date '+%H:%M:%S')] Starting server (256MB cap)..." >> "$LOG_FILE"
  NODE_OPTIONS="--max-old-space-size=256" PORT=3000 node .next/standalone/server.js >> "$LOG_FILE" 2>&1

  echo "[$(date '+%H:%M:%S')] Server exited — restarting in 2s..." >> "$LOG_FILE"
  sleep 2
done
