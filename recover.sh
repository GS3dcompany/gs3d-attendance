#!/bin/bash
# GS3D Attendance — One-Command Recovery
# Run this after a container restart to bring the server back up.
#
# Usage:
#   bash /home/z/my-project/recover.sh
#
# This starts the production server (or dev fallback) with proper env vars.
# After running, the server will be at http://localhost:3000
# NOTE: This script's background process will survive as long as the
# bash session that launched it is alive. For persistent uptime, the
# container must restart so /start.sh invokes .zscripts/dev.sh.

set -uo pipefail

cd /home/z/my-project

# ── Write .env (in case start.sh only wrote DATABASE_URL) ──
cat > .env <<'ENVEOF'
DATABASE_URL=file:/home/z/my-project/db/custom.db
SESSION_SECRET=SESSION_SECRET_REMOVED
NEXTAUTH_SECRET=NEXTAUTH_SECRET_REMOVED
NEXTAUTH_URL=http://localhost:3000
NODE_ENV=production
ENVEOF

export DATABASE_URL SESSION_SECRET NEXTAUTH_SECRET NEXTAUTH_URL NODE_ENV=production

echo "=== GS3D Attendance Recovery ==="
echo ""

# ── Build if needed ──
if [ ! -f ".next/standalone/server.js" ]; then
    echo "[BUILD] No production build found. Building..."
    NODE_OPTIONS="--max-old-space-size=4096" npx next build 2>&1 && \
        cp -r .next/static .next/standalone/.next/ && \
        cp -r public .next/standalone/
    if [ $? -ne 0 ]; then
        echo "[BUILD] Build failed. Falling back to dev server."
    fi
fi

# ── Start server ──
fuser -k 3000/tcp 2>/dev/null || true
sleep 1

if [ -f ".next/standalone/server.js" ]; then
    echo "[SERVER] Starting production server..."
    cd .next/standalone
    NODE_OPTIONS="--max-old-space-size=128" node server.js > /home/z/my-project/server.log 2>&1 &
else
    echo "[SERVER] Starting dev server..."
    bun run dev > /home/z/my-project/server.log 2>&1 &
fi
PID=$!

echo "[SERVER] PID: $PID"
echo "[SERVER] Log: /home/z/my-project/server.log"
echo ""

# ── Wait for startup ──
for i in $(seq 1 30); do
    sleep 2
    if ! kill -0 "$PID" 2>/dev/null; then
        echo "❌ Server process exited unexpectedly. Check server.log"
        exit 1
    fi
    if curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:3000/api 2>/dev/null | grep -q "200"; then
        echo "✅ Server is UP (HTTP 200)"
        echo ""
        echo "Logs: tail -f /home/z/my-project/server.log"
        echo "Stop: kill $PID"
        exit 0
    fi
done

echo "⏳ Server not responding yet. Check server.log"
exit 1
