#!/usr/bin/env bash
# Sauvegarde SQLite TreeYear (J4) : copie horodatée + rétention 30 jours.
# Usage : bash scripts/backup-db.sh [dossier_cible]
set -euo pipefail

cd "$(dirname "$0")/.."

DB_PATH="$(grep -E '^database\.default\.database' .env | head -1 | cut -d= -f2- | tr -d ' \r' | tr -d "\"'")"
if [ -z "${DB_PATH}" ] || [ ! -f "${DB_PATH}" ]; then
  echo "Base introuvable (DB_PATH='${DB_PATH:-vide}')" >&2
  exit 1
fi

DEST="${1:-writable/backups}"
mkdir -p "${DEST}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="${DEST}/treeyear-${STAMP}.db"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "${DB_PATH}" ".backup '${OUT}'"
else
  cp "${DB_PATH}" "${OUT}"
  [ -f "${DB_PATH}-wal" ] && cp "${DB_PATH}-wal" "${OUT}-wal" || true
  [ -f "${DB_PATH}-shm" ] && cp "${DB_PATH}-shm" "${OUT}-shm" || true
fi

# Rétention : supprimer les sauvegardes de plus de 30 jours.
find "${DEST}" -name 'treeyear-*.db*' -mtime +30 -delete

echo "Backup OK : ${OUT} ($(du -h "${OUT}" | cut -f1))"
