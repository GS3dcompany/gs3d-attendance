#!/bin/bash
# Permanent server runner
cd /home/z/my-project/.next/standalone
export NODE_ENV=production
export NODE_OPTIONS="--max-old-space-size=128"
FAIL=0
while true; do
    echo "[$(date)] Starting..." >> /home/z/my-project/server.log
    bun server.js >> /home/z/my-project/server.log 2>&1
    EXIT=$?
    echo "[$(date)] Exited with code=$EXIT" >> /home/z/my-project/server.log
    FAIL=$((FAIL + 1))
    if [ $FAIL -ge 5 ]; then
        echo "[$(date)] 5 failures, waiting 60s" >> /home/z/my-project/server.log
        sleep 60
        FAIL=0
    else
        sleep 3
    fi
done
