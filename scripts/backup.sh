#!/usr/bin/env bash
#
# Dump the Guildseer database to a timestamped, gzipped SQL file and prune old dumps.
#
# Usage:
#   DATABASE_URL=postgresql://... BACKUP_DIR=/backups ./scripts/backup.sh
#
# Schedule it (cron, e.g. daily at 03:30) from the host or a sidecar:
#   30 3 * * *  DATABASE_URL=... BACKUP_DIR=/backups /path/to/scripts/backup.sh
#
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP="${BACKUP_KEEP:-7}"

mkdir -p "$BACKUP_DIR"
ts="$(date -u +%Y%m%dT%H%M%SZ)"
out="$BACKUP_DIR/guildseer-$ts.sql.gz"

# --no-owner/--no-privileges so a restore into a different role works.
pg_dump --no-owner --no-privileges "$DATABASE_URL" | gzip -9 > "$out"
echo "wrote $out ($(du -h "$out" | cut -f1))"

# Keep only the newest $KEEP dumps.
if [ "$KEEP" -gt 0 ]; then
  # shellcheck disable=SC2012
  ls -1t "$BACKUP_DIR"/guildseer-*.sql.gz 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
    rm -f "$old"
    echo "pruned $old"
  done
fi
