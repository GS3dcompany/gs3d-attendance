#!/bin/bash
# GS3D Attendance — One-Command Recovery
# Run this after a container restart to bring the server back up.
#
# Usage:
#   bash /home/z/my-project/recover.sh
#
# This starts the self-healing watchdog which:
#   - Sets all .env vars (survives container .env wipes)
#   - Starts the production server on port 3000
#   - Checks health every 20s
#   - Auto-restarts on crash (infinite loop)
#
# After running, the server will be at http://localhost:3000
# You can safely close the terminal — the watchdog runs in background.

cd /home/z/my-project
echo "Starting GS3D Attendance server..."
echo "(Watchdog will auto-restart if server crashes)"
echo ""

nohup node watchdog.mjs >> watchdog.log 2>&1 &
WPID=$!
echo "Watchdog PID: $WPID"
sleep 5

if curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:3000/api 2>/dev/null | grep -q "200"; then
    echo "✅ Server is UP (HTTP 200)"
else
    echo "⏳ Server is starting... (check watchdog.log for progress)"
fi
echo ""
echo "Logs: /home/z/my-project/watchdog.log"
echo "Stop: kill $WPID"
