#!/bin/bash
# Cron-compatible health check script
# Run this every minute via: * * * * * /home/z/my-project/healthcheck.sh
# Restarts the server if it's down

LOG="/home/z/my-project/server.log"
PORT=3000

HTTP=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "http://localhost:$PORT" 2>/dev/null)
if ! echo "$HTTP" | grep -qE "200|30[0-9]"; then
    echo "[$(date)] Health check failed (HTTP=$HTTP), restarting..." >> "$LOG"
    pkill -f "bun server.js" 2>/dev/null
    sleep 1
    cd /home/z/my-project/.next/standalone
    NODE_ENV=production NODE_OPTIONS="--max-old-space-size=128" \
      nohup bun server.js >> "$LOG" 2>&1 &
    echo "[$(date)] Restarted with PID=$!" >> "$LOG"
fi
