#!/bin/bash
# Restore MongoDB from backup directory
set -euo pipefail
if [ -z "${1:-}" ]; then
  echo "Usage: ./restore.sh <backup_dir>"
  exit 1
fi
BACKUP_DIR="$1"

echo "Restoring MongoDB database from $BACKUP_DIR..."
docker cp "$BACKUP_DIR/mongo" splitstream-mongo:/tmp/restore
docker exec splitstream-mongo mongorestore --db splitstream --drop /tmp/restore

echo "Restore completed successfully."
