#!/usr/bin/env bash
# Nightly backup of the database and media storage.
#   crontab -e  →  30 2 * * * /srv/zakiya/deploy/backup.sh >> /var/log/zakiya-backup.log 2>&1
# Restore: see docs/DEPLOYMENT.md "Backup and recovery".
set -euo pipefail
APP=/srv/zakiya
DEST=${BACKUP_DIR:-/var/backups/zakiya}
KEEP_DAYS=${KEEP_DAYS:-14}
STAMP=$(date +%Y%m%d-%H%M%S)
URI=$(grep -E '^MONGODB_URI=' "$APP/server/.env" | cut -d= -f2-)

mkdir -p "$DEST"
mongodump --uri="$URI" --archive="$DEST/db-$STAMP.archive.gz" --gzip
# Media keys are immutable per upload, so rsync with hard links keeps daily snapshots cheap.
LAST=$(ls -1d "$DEST"/media-* 2>/dev/null | tail -n1 || true)
rsync -a --delete --exclude tmp/ ${LAST:+--link-dest="$LAST"} "$APP/server/storage/" "$DEST/media-$STAMP/"

find "$DEST" -maxdepth 1 -name 'db-*.archive.gz' -mtime +"$KEEP_DAYS" -delete
find "$DEST" -maxdepth 1 -type d -name 'media-*' -mtime +"$KEEP_DAYS" -exec rm -rf {} +
echo "[$(date -Is)] backup ok: $STAMP"
