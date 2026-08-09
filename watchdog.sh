#!/bin/bash
# Lightweight production server watchdog
# Restarts the server if it ever dies (auto-restart)
PROJECT_DIR="/home/z/my-project"
LOG="$PROJECT_DIR/server.log"
PORT=3020

fail_count=0
server_pid=""

cleanup() {
    echo "[$(date)] Watchdog stopping" >> "$LOG"
    [ -n "$server_pid" ] && kill "$server_pid" 2>/dev/null
    exit 0
}
trap cleanup SIGINT SIGTERM

echo "[$(date)] Watchdog started" >> "$LOG"

while true; do
    # Check if server is still running
    if [ -n "$server_pid" ] && kill -0 "$server_pid" 2>/dev/null; then
        sleep 30
        # Health check
        HTTP=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "http://localhost:$PORT" 2>/dev/null)
        if echo "$HTTP" | grep -qE "200|30[0-9]"; then
            continue
        fi
        echo "[$(date)] Unhealthy (HTTP=$HTTP), restarting..." >> "$LOG"
        kill "$server_pid" 2>/dev/null
        wait "$server_pid" 2>/dev/null
        server_pid=""
    fi

    # Not running — start it
    [ -n "$server_pid" ] && { wait "$server_pid" 2>/dev/null; server_pid=""; }

    if [ $fail_count -ge 5 ]; then
        echo "[$(date)] Too many failures, waiting 60s" >> "$LOG"
        sleep 60
        fail_count=0
    fi

    fail_count=$((fail_count + 1))
    echo "[$(date)] Starting server (attempt $fail_count/5)..." >> "$LOG"
    sleep 2

    cd "$PROJECT_DIR"
    bash start.sh >> "$LOG" 2>&1 &
    server_pid=$!
    echo "[$(date)] PID=$server_pid" >> "$LOG"

    # Wait for ready
    for i in $(seq 1 15); do
        sleep 2
        if ! kill -0 "$server_pid" 2>/dev/null; then
            echo "[$(date)] Exited during startup" >> "$LOG"
            server_pid=""
            break
        fi
        HTTP=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 "http://localhost:$PORT" 2>/dev/null)
        if echo "$HTTP" | grep -qE "200|30[0-9]"; then
            echo "[$(date)] UP on port $PORT" >> "$LOG"
            fail_count=0
            break
        fi
    done
done
