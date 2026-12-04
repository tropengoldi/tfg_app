#!/bin/sh
# PROJ-31: Tägliches Backup der PRODUKTION, verschlüsselt per restic auf den
# IONOS-Webspace (SFTP). Läuft als root über whizzky-backup.timer.
#
# Gesichert werden:
#  - komplette Datenbank inkl. Rollen, auth, storage, Realtime (pg_dumpall)
#  - Foto-Dateien (Storage-Volume)
#  - die .env-Dateien mit den Secrets (ohne JWT-Secret wären Keys/Logins nach
#    einer Wiederherstellung ungültig)
#
# Konfiguration: /opt/whizzky/backup/restic.env (siehe restic.env.example)
set -eu

. /opt/whizzky/backup/restic.env

BASE=/opt/whizzky
WORK=/var/backups/whizzky
mkdir -p "$WORK"
chmod 700 "$WORK"

echo "==> Datenbank-Dump"
# supabase_admin ist im Supabase-Image der eigentliche Superuser.
# Wiederherstellen (Runbook): frischer Stack mit derselben .env, dann
#   pg_restore -U supabase_admin -d postgres --clean --if-exists prod-db.dump
docker exec whizzky-prod-db pg_dump -U supabase_admin -d postgres -Fc > "$WORK/prod-db.dump.tmp"
mv "$WORK/prod-db.dump.tmp" "$WORK/prod-db.dump"
# Rollen separat, nur zum Nachschlagen (die Stack-Rollen legt setup.sh/Init an).
docker exec whizzky-prod-db pg_dumpall -U supabase_admin --roles-only --no-role-passwords > "$WORK/prod-roles.sql"

echo "==> restic backup"
restic backup --tag whizzky-prod \
  "$WORK/prod-db.dump" \
  "$WORK/prod-roles.sql" \
  "$BASE/prod/supabase/volumes/storage" \
  "$BASE/prod/supabase/.env" \
  "$BASE/prod/app.env" \
  "$BASE/deploy/proxy/.env"

echo "==> Alte Stände aufräumen"
restic forget --tag whizzky-prod --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune

# Sonntags die Integrität des Repos prüfen (Stichprobe der Daten).
if [ "$(date +%u)" = "7" ]; then
  echo "==> restic check"
  restic check --read-data-subset=5%
fi

# Optional: Erfolgsmeldung an einen Überwachungsdienst (z. B. healthchecks.io).
if [ -n "${HEALTHCHECK_URL:-}" ]; then
  curl -fsS -m 10 --retry 3 "$HEALTHCHECK_URL" >/dev/null || true
fi

echo "==> Backup fertig"
