#!/bin/bash
# Lightweight monitor: checks every 30s, restarts if dead
while true; do
    if ! curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:3020 2>/dev/null | grep -qE "200|30[0-9]"; then
        echo "[$(date)] Server down, restarting..." >> /home/z/my-project/server.log
        cd /home/z/my-project/.next/standalone
        NODE_ENV=production NODE_OPTIONS="--max-old-space-size=128" \
          bun server.js >> /home/z/my-project/server.log 2>&1 &
        SRV_PID=$!
        echo "[$(date)] Restarted PID=$SRV_PID" >> /home/z/my-project/server.log
    fi
    sleep 30
done
