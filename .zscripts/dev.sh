#!/bin/bash
set -uo pipefail

# GS3D Attendance — Production Server Launcher
# Called by /start.sh at container boot. Keeps the server alive indefinitely.
#
# This replaces the default bun-run-dev behavior with a self-healing
# production server loop: starts .next/standalone, health-checks every 20s,
# and auto-restarts on crash. Uses low memory (128MB heap cap) to avoid OOM.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILD_DIR="$PROJECT_DIR/.next/standalone"
PORT="${PORT:-3020}"
HEALTH_URL="http://localhost:${PORT}/api"
CHECK_INTERVAL=20
STARTUP_TIMEOUT=45
MAX_FAILS=10

# ── Logging ──
log_step_start() {
    local step_name="$1"
    echo "=========================================="
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting: $step_name"
    echo "=========================================="
    export STEP_START_TIME
    STEP_START_TIME=$(date +%s)
}
log_step_end() {
    local step_name="${1:-Unknown step}"
    local end_time
    end_time=$(date +%s)
    local duration=$((end_time - STEP_START_TIME))
    echo "=========================================="
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Completed: $step_name"
    echo "[LOG] Step: $step_name | Duration: ${duration}s"
    echo "=========================================="
    echo ""
}

start_mini_services() {
    local mini_services_dir="$PROJECT_DIR/mini-services"
    local started_count=0

    log_step_start "Starting mini-services"
    if [ ! -d "$mini_services_dir" ]; then
        echo "Mini-services directory not found, skipping..."
        log_step_end "Starting mini-services"
        return 0
    fi

    echo "Found mini-services directory, scanning for sub-services..."

    for service_dir in "$mini_services_dir"/*; do
        if [ ! -d "$service_dir" ]; then
            continue
        fi

        local service_name
        service_name=$(basename "$service_dir")
        echo "Checking service: $service_name"

        if [ ! -f "$service_dir/package.json" ]; then
            echo "[$service_name] No package.json found, skipping..."
            continue
        fi

        if ! grep -q '"dev"' "$service_dir/package.json"; then
            echo "[$service_name] No dev script found, skipping..."
            continue
        fi

        echo "Starting $service_name in background..."
        (
            cd "$service_dir"
            echo "[$service_name] Installing dependencies..."
            bun install
            echo "[$service_name] Running bun run dev..."
            exec bun run dev
        ) >"$PROJECT_DIR/.zscripts/mini-service-${service_name}.log" 2>&1 &

        local service_pid=$!
        echo "[$service_name] Started in background (PID: $service_pid)"
        echo "[$service_name] Log: $PROJECT_DIR/.zscripts/mini-service-${service_name}.log"
        disown "$service_pid" 2>/dev/null || true
        started_count=$((started_count + 1))
    done

    echo "Mini-services startup completed. Started $started_count service(s)."
    log_step_end "Starting mini-services"
}

cd "$PROJECT_DIR"

# ── Step 1: Install deps ──
if command -v bun >/dev/null 2>&1; then
    log_step_start "bun install"
    echo "[BUN] Installing dependencies..."
    bun install
    log_step_end "bun install"

    # ── Step 2: DB push ──
    log_step_start "bun run db:push"
    echo "[DB] Syncing database schema..."
    bun run db:push
    log_step_end "bun run db:push"
else
    echo "WARNING: bun not found, skipping install/db-push"
fi

# ── Step 3: Load env from .env FIRST (build needs SESSION_SECRET at compile time) ──
# SECURITY: No secrets embedded here. .env is gitignored; this script refuses
# to boot if it is missing instead of fabricating credentials.
if [ ! -f "$PROJECT_DIR/.env" ]; then
    echo "[ENV] FATAL: $PROJECT_DIR/.env not found. Create it from your production env and redeploy." >&2
    exit 1
fi
set -a
# shellcheck source=/dev/null
source "$PROJECT_DIR/.env"
set +a

export NODE_ENV="${NODE_ENV:-production}"

# ── Step 4: Build if no production build exists ──
if [ ! -f "$BUILD_DIR/server.js" ]; then
    log_step_start "Production build (first time)"
    echo "[BUILD] No production build found. Running next build..."
    if ! NODE_OPTIONS="--max-old-space-size=4096" npx next build 2>&1; then
        echo "[BUILD] Build failed, falling back to dev server..."
        log_step_end "Production build (first time)"
    else
        cp -r "$PROJECT_DIR/.next/static" "$BUILD_DIR/.next/"
        cp -r "$PROJECT_DIR/public" "$BUILD_DIR/"
        echo "[BUILD] Production build complete."
        log_step_end "Production build (first time)"
    fi
fi

# ── Step 5: Start mini-services ──
start_mini_services

# ── Step 6: Self-healing server loop ──
# Uses production server if build exists, else falls back to bun run dev
SERVER_CMD=""
if [ -f "$BUILD_DIR/server.js" ]; then
    SERVER_CMD="production"
else
    echo "[SERVER] No production build, will use bun run dev"
    SERVER_CMD="dev"
fi
# This is an INFINITE loop — it never exits. The platform launched this
# script as a background process from /start.sh, so it stays alive as long
# as the container runs (tini reaps zombies but doesn't kill orphans).
log_step_start "Production server (self-healing)"
echo "[SERVER] Entering self-healing server loop..."
echo "[SERVER] Health check: ${HEALTH_URL} every ${CHECK_INTERVAL}s"

DB_PATH="$PROJECT_DIR/db/custom.db"
BACKUP_DIR="$PROJECT_DIR/db/backups"
MAX_BACKUPS=10
SNAPSHOT_INTERVAL=$((6 * 3600))  # 6 hours

take_snapshot() {
    [ -f "$DB_PATH" ] || return 0
    mkdir -p "$BACKUP_DIR"
    local stamp
    stamp=$(date -u '+%Y%m%d-%H%M')
    local dest="$BACKUP_DIR/attendance-${stamp}.db"
    cp "$DB_PATH" "$dest"
    # Prune old backups (keep last MAX_BACKUPS by modification time)
    local count
    count=$(ls -1t "$BACKUP_DIR"/attendance-*.db 2>/dev/null | wc -l)
    if [ "$count" -gt "$MAX_BACKUPS" ]; then
        ls -1t "$BACKUP_DIR"/attendance-*.db | tail -n +$((MAX_BACKUPS + 1)) | xargs rm -f 2>/dev/null || true
    fi
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] DB snapshot: ${dest} ($(stat -c%s "$dest" 2>/dev/null || echo '?') bytes)"
}

consecutive_fails=0
last_snapshot=$(date +%s)

# Initial snapshot on boot
take_snapshot

while true; do
    # Kill any leftover process on our port
    fuser -k "${PORT}"/tcp 2>/dev/null || true
    sleep 1

    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting server (${SERVER_CMD} mode)..."
    if [ "$SERVER_CMD" = "production" ]; then
        cd "$BUILD_DIR"
        NODE_OPTIONS="--max-old-space-size=128" node server.js &
        SERVER_PID=$!
        cd "$PROJECT_DIR"
    else
        cd "$PROJECT_DIR"
        bun run dev &
        SERVER_PID=$!
    fi

    # Wait for startup
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Waiting for server (PID ${SERVER_PID})..."
    alive=false
    for i in $(seq 1 $((STARTUP_TIMEOUT / 2))); do
        sleep 2
        if ! kill -0 "$SERVER_PID" 2>/dev/null; then
            echo "[$(date '+%Y-%m-%d %H:%M:%S')] Server process exited prematurely"
            break
        fi
        if curl -s -o /dev/null -w "%{http_code}" --max-time 3 "$HEALTH_URL" 2>/dev/null | grep -q "200"; then
            echo "[$(date '+%Y-%m-%d %H:%M:%S')] Server is UP (HTTP 200)"
            alive=true
            consecutive_fails=0
            break
        fi
    done

    if ! $alive; then
        consecutive_fails=$((consecutive_fails + 1))
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] FAIL #${consecutive_fails}/${MAX_FAILS} — server did not start"
        kill "$SERVER_PID" 2>/dev/null || true
        wait "$SERVER_PID" 2>/dev/null || true
        if [ "$consecutive_fails" -ge "$MAX_FAILS" ]; then
            echo "[$(date '+%Y-%m-%d %H:%M:%S')] ${MAX_FAILS} consecutive fails, pausing 60s..."
            consecutive_fails=0
            sleep 60
        else
            sleep 5
        fi
        continue
    fi

    # Health monitoring + snapshot loop
    while kill -0 "$SERVER_PID" 2>/dev/null; do
        sleep "$CHECK_INTERVAL"
        # Periodic snapshot
        now=$(date +%s)
        elapsed=$((now - last_snapshot))
        if [ "$elapsed" -ge "$SNAPSHOT_INTERVAL" ]; then
            take_snapshot
            last_snapshot=$now
        fi
        if curl -s -o /dev/null -w "%{http_code}" --max-time 3 "$HEALTH_URL" 2>/dev/null | grep -q "200"; then
            continue  # healthy
        fi
        # Unhealthy — give it a few more seconds
        sleep 5
        if curl -s -o /dev/null -w "%{http_code}" --max-time 3 "$HEALTH_URL" 2>/dev/null | grep -q "200"; then
            continue  # recovered
        fi
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Server unhealthy, restarting..."
        break
    done

    # Server died or went unhealthy
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Server stopped, restarting in 5s..."
    sleep 5
done

# Should never reach here
echo "[SERVER] ERROR: self-healing loop exited unexpectedly!"
exit 1
