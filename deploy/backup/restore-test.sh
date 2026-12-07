#!/bin/sh
# PROJ-31: Wiederherstellung aus dem Backup testen, ohne Produktion oder Staging anzufassen.
#
#   sudo sh /opt/whizzky/deploy/backup/restore-test.sh [snapshot]   # Standard: latest
#
# Holt einen restic-Stand in ein temporäres Verzeichnis, spielt den Datenbank-Dump in einen
# Wegwerf-Postgres-Container (gleiches Image wie Produktion) und vergleicht die Zeilen pro Tabelle
# mit der laufenden Produktion. Zählt außerdem die gesicherten Foto-Dateien und prüft, dass die
# .env-Dateien im Backup sind. Danach wird alles wieder entfernt.
#
# Abweichungen bei den Zeilen sind normal, wenn seit dem Backup in der App etwas passiert ist.
set -eu

SNAPSHOT=${1:-latest}
. /opt/whizzky/backup/restic.env

HERE=$(cd "$(dirname "$0")" && pwd)
COUNTS_SQL="$HERE/../migrate/row-counts.sql"
IMAGE=$(docker inspect -f '{{.Config.Image}}' whizzky-prod-db)
NAME=whizzky-restore-test
WORK=$(mktemp -d /var/tmp/whizzky-restore.XXXXXX)
chmod 700 "$WORK"

cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

echo "==> restic restore $SNAPSHOT"
restic restore "$SNAPSHOT" --tag whizzky-prod --target "$WORK" >/dev/null
DUMP=$(find "$WORK" -name prod-db.dump | head -1)
[ -n "$DUMP" ] || { echo "  prod-db.dump nicht im Backup"; exit 1; }
echo "  Dump: $(du -h "$DUMP" | cut -f1)"

for f in prod/supabase/.env prod/app.env deploy/proxy/.env; do
  [ -f "$WORK/opt/whizzky/$f" ] && echo "  ok: $f" || echo "  FEHLT im Backup: $f"
done
PHOTOS=$(find "$WORK/opt/whizzky/prod/supabase/volumes/storage" -type f 2>/dev/null | wc -l)
LIVE_PHOTOS=$(find /opt/whizzky/prod/supabase/volumes/storage -type f | wc -l)
echo "  Foto-Dateien: Backup $PHOTOS, live $LIVE_PHOTOS"

echo "==> Wegwerf-Datenbank starten ($IMAGE)"
docker run -d --name "$NAME" --network none -e POSTGRES_PASSWORD="$(head -c 18 /dev/urandom | base64)" \
  "$IMAGE" >/dev/null
i=0
until docker exec "$NAME" pg_isready -U postgres -h localhost >/dev/null 2>&1; do
  i=$((i + 1)); [ $i -lt 60 ] || { echo "  Datenbank startet nicht"; docker logs --tail 20 "$NAME"; exit 1; }
  sleep 2
done
sleep 5   # Init-Skripte des Images zu Ende laufen lassen

echo "==> Dump einspielen"
docker cp "$DUMP" "$NAME:/tmp/prod-db.dump"
# Fehlermeldungen beim --clean (Objekte, die das Image anders angelegt hat) sind hier erwartbar;
# entscheidend ist der Zeilenvergleich danach.
docker exec "$NAME" pg_restore -U supabase_admin -d postgres --clean --if-exists \
  /tmp/prod-db.dump > "$WORK/restore.log" 2>&1 || true
echo "  pg_restore-Meldungen: $(grep -c 'error' "$WORK/restore.log" || true) (Details: nur bei Abweichungen relevant)"

echo "==> Zeilen vergleichen (Backup | live)"
docker exec -i "$NAME" psql -X -U supabase_admin -d postgres -tA < "$COUNTS_SQL" | LC_ALL=C sort > "$WORK/a.txt"
docker exec -i whizzky-prod-db psql -X -U supabase_admin -d postgres -tA < "$COUNTS_SQL" | LC_ALL=C sort > "$WORK/b.txt"
if LC_ALL=C join -a1 -a2 -e '-' -o 0,1.2,2.2 "$WORK/a.txt" "$WORK/b.txt" |
  awk '{ mark = ($2 == $3) ? "ok" : "ABWEICHUNG"; printf "    %-45s %8s %8s  %s\n", $1, $2, $3, mark; if ($2 != $3) bad = 1 }
       END { exit bad }'; then
  echo "==> Wiederherstellung erfolgreich getestet"
else
  echo "  Abweichungen. Erste Meldungen von pg_restore:"
  grep -i 'error' "$WORK/restore.log" | head -15 | sed 's/^/    /'
  exit 1
fi
