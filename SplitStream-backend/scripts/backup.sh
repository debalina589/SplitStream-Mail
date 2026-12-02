#!/bin/bash
# Backup MongoDB and models artifacts
set -euo pipefail
BACKUP_DIR="./backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "Backing up MongoDB database..."
docker exec splitstream-mongo mongodump --db splitstream --out /tmp/dump
docker cp splitstream-mongo:/tmp/dump/splitstream "$BACKUP_DIR/mongo"

echo "Backing up model artifacts..."
if [ -d "./ml/artifacts" ]; then
  cp -r ./ml/artifacts "$BACKUP_DIR/models"
fi

echo "Backup completed successfully at $BACKUP_DIR"
