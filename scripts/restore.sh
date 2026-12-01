#!/usr/bin/env bash
#
# Restore a Guildseer dump produced by scripts/backup.sh into DATABASE_URL.
#
# Usage:
#   RESTORE_FORCE=1 DATABASE_URL=postgresql://... ./scripts/restore.sh backups/guildseer-....sql.gz
#
# This overwrites the target database, so it refuses to run without RESTORE_FORCE=1.
# For a TimescaleDB database, run the restore with Timescale's helpers so hypertables
# are restored correctly:
#
#   psql "$DATABASE_URL" -c "SELECT timescaledb_pre_restore();"
#   gunzip -c dump.sql.gz | psql "$DATABASE_URL"
#   psql "$DATABASE_URL" -c "SELECT timescaledb_post_restore();"
#
# The backend recreates hypertables, compression and the continuous aggregate on start.
#
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
dump="${1:?usage: restore.sh <dump.sql.gz>}"
[ -f "$dump" ] || { echo "no such dump: $dump" >&2; exit 1; }

if [ "${RESTORE_FORCE:-}" != "1" ]; then
  echo "This overwrites DATABASE_URL ($DATABASE_URL)." >&2
  echo "Re-run with RESTORE_FORCE=1 if that is intended." >&2
  exit 1
fi

gunzip -c "$dump" | psql --set ON_ERROR_STOP=1 "$DATABASE_URL"
echo "restored $dump into $DATABASE_URL"
