#!/bin/bash
cd /home/z/my-project/.next/standalone
export NODE_ENV=production
export NODE_OPTIONS="--max-old-space-size=128"
while true; do
    bun server.js 2>&1
    echo "[$(date)] Server exited, restarting in 3s..."
    sleep 3
done
