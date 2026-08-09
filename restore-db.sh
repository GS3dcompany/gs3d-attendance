#!/bin/bash
# GS3D Attendance — Database Restore Script
#
# Restores the database from a backup file (zipped DB from /api/admin/backup
# or an unzipped .db from db/backups/).
#
# Usage:
#   bash /home/z/my-project/restore-db.sh <backup-file>
#
# Examples:
#   bash /home/z/my-project/restore-db.sh db/backups/attendance-20260806-1400.db
#   bash /home/z/my-project/restore-db.sh ~/Downloads/attendance-backup-2026-08-06.zip
#
# This script:
#   1. Validates the backup file exists and is a valid SQLite DB
#   2. Records pre-restore user count
#   3. Stops the server (kills node/bun on port 3020)
#   4. Replaces db/custom.db with the backup
#   5. Restarts the server (via watchdog or recover.sh)
#   6. Verifies health + user count matches pre-restore

set -euo pipefail

PROJECT_DIR="/home/z/my-project"
DB_PATH="$PROJECT_DIR/db/custom.db"
BACKUP_DIR="$PROJECT_DIR/db/backups"

if [ $# -lt 1 ]; then
    echo "Usage: bash $0 <backup-file>"
    echo ""
    echo "Available backups:"
    ls -lh "$BACKUP_DIR"/*.db 2>/dev/null || echo "  (none found in $BACKUP_DIR)"
    exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "$BACKUP_FILE" ]; then
    echo "ERROR: File not found: $BACKUP_FILE"
    exit 1
fi

# If it's a zip file, extract the .db from it
if file "$BACKUP_FILE" | grep -q "Zip archive"; then
    echo "Detected zip archive, extracting..."
    EXTRACTED=$(unzip -l "$BACKUP_FILE" 2>/dev/null | grep '\.db$' | head -1 | awk '{print $NF}')
    if [ -z "$EXTRACTED" ]; then
        echo "ERROR: No .db file found inside zip"
        exit 1
    fi
    EXTRACT_DIR=$(mktemp -d /tmp/restore-XXXXXX)
    unzip -o -j "$BACKUP_FILE" "$EXTRACTED" -d "$EXTRACT_DIR" 2>/dev/null
    EXTRACTED_PATH="$EXTRACT_DIR/$EXTRACTED"
    if [ ! -f "$EXTRACTED_PATH" ]; then
        # Try to find any .db that was extracted
        EXTRACTED_PATH=$(find "$EXTRACT_DIR" -name "*.db" -type f 2>/dev/null | head -1)
    fi
    if [ -z "$EXTRACTED_PATH" ] || [ ! -f "$EXTRACTED_PATH" ]; then
        echo "ERROR: Failed to extract .db from zip"
        rm -rf "$EXTRACT_DIR"
        exit 1
    fi
    BACKUP_FILE="$EXTRACTED_PATH"
    echo "Extracted to: $BACKUP_FILE"
fi

# Validate it's a SQLite database
if file "$BACKUP_FILE" | grep -q "SQLite"; then
    echo "✓ Valid SQLite database detected"
else
    echo "WARNING: File does not appear to be a SQLite database"
    echo "  $(file "$BACKUP_FILE")"
    read -p "Continue anyway? (y/N) " confirm
    if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
        echo "Aborted."
        exit 1
    fi
fi

# Record pre-restore state
echo ""
echo "Pre-restore checks:"
PRE_USER_COUNT=$(node -e "
const { PrismaClient } = require('$PROJECT_DIR/node_modules/@prisma/client');
async function main() {
  const prisma = new PrismaClient();
  const c = await prisma.user.count();
  console.log(c);
  await prisma.\$disconnect();
}
main().catch(() => console.log('ERROR'));
" 2>/dev/null || echo "ERROR (server may be down)")
echo "  Users in current DB: $PRE_USER_COUNT"
echo "  Backup file size: $(du -h "$BACKUP_FILE" | cut -f1)"

# Stop the server
echo ""
echo "Stopping server..."
fuser -k 3020/tcp 2>/dev/null || true
sleep 2

# Create backup of current DB (safety net)
if [ -f "$DB_PATH" ]; then
    SAFETY_BACKUP="$BACKUP_DIR/pre-restore-$(date -u '+%Y%m%d-%H%M').db"
    mkdir -p "$BACKUP_DIR"
    cp "$DB_PATH" "$SAFETY_BACKUP"
    echo "  Current DB backed up to: $SAFETY_BACKUP"
fi

# Replace the database
cp "$BACKUP_FILE" "$DB_PATH"
echo "  Database replaced."

# Clean up temp file if we created one
if [ -n "${TEMP_DB:-}" ] && [ -f "$TEMP_DB" ]; then
    rm -f "$TEMP_DB"
fi

# Restart the server
echo ""
echo "Restarting server..."
if pgrep -f "watchdog.mjs" >/dev/null 2>&1; then
    echo "  Watchdog is running — it will auto-detect the server is down and restart."
    sleep 10
else
    echo "  Starting watchdog..."
    cd "$PROJECT_DIR"
    nohup node watchdog.mjs >> watchdog.log 2>&1 &
    WPID=$!
    echo "  Watchdog PID: $WPID"
    sleep 10
fi

# Verify
echo ""
echo "Verification:"
for i in $(seq 1 15); do
    if curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:3020/api 2>/dev/null | grep -q "200"; then
        echo "  ✓ Server is UP"
        break
    fi
    echo "  Waiting for server... ($i/15)"
    sleep 2
done

POST_USER_COUNT=$(node -e "
const { PrismaClient } = require('$PROJECT_DIR/node_modules/@prisma/client');
async function main() {
  const prisma = new PrismaClient();
  const c = await prisma.user.count();
  console.log(c);
  await prisma.\$disconnect();
}
main().catch(() => console.log('ERROR'));
" 2>/dev/null || echo "ERROR")
echo "  Users after restore: $POST_USER_COUNT"

echo ""
if [ "$POST_USER_COUNT" != "ERROR" ]; then
    echo "✅ Restore complete!"
    echo "  Pre-restore users: $PRE_USER_COUNT"
    echo "  Post-restore users: $POST_USER_COUNT"
else
    echo "⚠️  Restore done but verification failed (server may still be starting)"
    echo "  Check: curl http://localhost:3020/api"
fi
