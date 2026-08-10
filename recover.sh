#!/bin/bash
# GS3D Attendance — One-Command Recovery
# Run this after a container restart to bring the server back up.
#
# Usage:
#   bash /home/z/my-project/recover.sh
#
# This starts the production server (or dev fallback) with env vars from .env.
# After running, the server will be at http://localhost:3020
# NOTE: This script's background process will survive as long as the
# bash session that launched it is alive. For persistent uptime, the
# container must restart so /start.sh invokes .zscripts/dev.sh.
# SECURITY: No secrets are embedded here. Env values come from .env (gitignored).

set -uo pipefail

cd /home/z/my-project

# ── Load env from .env (never create it from this script) ──
if [ ! -f ".env" ]; then
    echo "❌ FATAL: .env not found in $(pwd)." >&2
    echo "   Create it from your production env (Supabase dashboard → Settings → API keys / Database)." >&2
    echo "   Required: DATABASE_URL, SESSION_SECRET, SUPABASE_SECRET_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" >&2
    exit 1
fi
set -a
# shellcheck source=/dev/null
source .env
set +a

echo "=== GS3D Attendance Recovery ==="
echo ""

# ── Build if needed ──
SERVER_JS="$(find .next/standalone -maxdepth 2 -name server.js 2>/dev/null | head -1)"
if [ -z "$SERVER_JS" ]; then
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

SERVER_JS="$(find .next/standalone -maxdepth 2 -name server.js 2>/dev/null | head -1)"
if [ -n "$SERVER_JS" ]; then
    echo "[SERVER] Starting production server..."
    cd "$(dirname "$SERVER_JS")"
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
    if curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:3020/api 2>/dev/null | grep -q "200"; then
        echo "✅ Server is UP (HTTP 200)"
        echo ""
        echo "Logs: tail -f /home/z/my-project/server.log"
        echo "Stop: kill $PID"
        exit 0
    fi
done

echo "⏳ Server not responding yet. Check server.log"
exit 1
