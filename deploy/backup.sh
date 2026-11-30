#!/usr/bin/env bash
# ============================================================================
# Grocery app backup — installed to /usr/local/bin/grocery-backup.sh by a
# deploy and run hourly by cron. Safe to run while the app is serving.
#
# `cp mandi.db` under load copies a half-written database. VACUUM INTO uses
# SQLite's own snapshot mechanism and does not. The copy is integrity checked
# before anything is rotated, so a corrupt backup never quietly replaces a good
# one.
#
# The UPI proof photos live in shared/uploads and are not in SQLite, so they are
# tarred alongside the database — a restored database that points at missing
# receipts is only half a restore.
#
# On-disk copies on the same disk are not a backup of last resort: see
# deploy/RUNBOOK.md §7 (owner action: an off-box destination).
# ============================================================================
set -euo pipefail

APP_ROOT="${APP_ROOT:-/root/grocery}"
DEST="${DEST:-$APP_ROOT/backups}"
KEEP_DAYS="${KEEP_DAYS:-7}"
DB="${DB:-$APP_ROOT/data/mandi.db}"
UPLOADS="${UPLOADS:-$APP_ROOT/shared/uploads}"

mkdir -p "$DEST"
umask 077
STAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP="$DEST/grocery-$STAMP.db"

if [ ! -f "$DB" ]; then
  echo "no database at $DB — nothing to back up" >&2
  exit 1
fi

sqlite3 "$DB" "VACUUM INTO '$TMP'"

CHECK="$(sqlite3 "$TMP" 'PRAGMA integrity_check;' | tail -1)"
if [ "$CHECK" != "ok" ]; then
  echo "BACKUP FAILED integrity_check: $CHECK" >&2
  mv "$TMP" "$DEST/FAILED-$STAMP.db"
  exit 1
fi

gzip -9 "$TMP"
SIZE="$(du -h "$TMP.gz" | cut -f1)"

UP="skipped"
if [ -d "$UPLOADS" ] && [ -n "$(ls -A "$UPLOADS" 2>/dev/null)" ]; then
  tar -czf "$DEST/grocery-uploads-$STAMP.tar.gz" -C "$(dirname "$UPLOADS")" "$(basename "$UPLOADS")"
  UP="$(du -h "$DEST/grocery-uploads-$STAMP.tar.gz" | cut -f1)"
fi

find "$DEST" -maxdepth 1 -name 'grocery-*.db.gz' -mtime +"$KEEP_DAYS" -delete
find "$DEST" -maxdepth 1 -name 'grocery-uploads-*.tar.gz' -mtime +"$KEEP_DAYS" -delete

# Pointer to the newest good copy so a restore can be run blind.
ls -1t "$DEST"/grocery-*.db.gz | head -1 > "$DEST/latest.txt"
echo "$(date -u +%FT%TZ) backup ok  $STAMP  db=$SIZE  uploads=$UP  integrity=$CHECK"
