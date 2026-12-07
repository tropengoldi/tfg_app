#!/bin/sh
# PROJ-31: Daten aus Supabase Cloud in die neue PRODUKTION übernehmen.
#
#   sh /opt/whizzky/deploy/migrate/migrate-from-cloud.sh --dry-run   # nur prüfen und auslesen
#   sh /opt/whizzky/deploy/migrate/migrate-from-cloud.sh             # übernehmen
#
# Voraussetzungen (Runbook, Phase 5):
#  - Schema steht schon: vom PC aus `npm run db:push:prod` (gleiche 31 Migrationen wie Staging)
#  - Ziel ist leer: keine Nutzer, keine Zeilen in den App-Tabellen
#  - /opt/whizzky/migrate/cloud.env (siehe cloud.env.example), chmod 600
#
# Ablauf:
#  1. Schema-Fingerabdruck Cloud ↔ Produktion vergleichen (Policies, RPCs, Rechte, Realtime, Bucket)
#  2. auth.users + auth.identities: nur die Spalten, die es in beiden Versionen gibt
#     (Supabase Cloud und der eigene Auth-Server können verschieden alt sein)
#  3. public: reiner Daten-Dump (pg_dump --data-only)
#  4. Alles in EINER Transaktion einspielen, Trigger dabei aus (session_replication_role = replica),
#     damit z. B. der Profil-Trigger auf auth.users nicht doppelt Profile anlegt
#  5. Zeilenzahlen pro Tabelle vergleichen
#
# Sitzungen und Refresh-Tokens werden bewusst nicht übernommen (neuer JWT-Secret → alle melden sich neu an).
# Fotos kopiert danach `npm run migrate:storage` vom PC aus.
set -eu

DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

HERE=$(cd "$(dirname "$0")" && pwd)
ENV_FILE=/opt/whizzky/migrate/cloud.env
DB=whizzky-prod-db

[ -f "$ENV_FILE" ] || { echo "Fehlt: $ENV_FILE (Vorlage: $HERE/cloud.env.example)"; exit 1; }
. "$ENV_FILE"
for v in CLOUD_DB_HOST CLOUD_DB_PORT CLOUD_DB_USER CLOUD_DB_PASSWORD; do
  eval "val=\${$v:-}"
  [ -n "$val" ] || { echo "$v fehlt in $ENV_FILE"; exit 1; }
done
case "$CLOUD_DB_HOST" in
  *.supabase.com|*.supabase.co) ;;
  *) echo "CLOUD_DB_HOST sieht nicht nach Supabase Cloud aus: $CLOUD_DB_HOST"; exit 1 ;;
esac

WORK=$(mktemp -d /tmp/whizzky-migrate.XXXXXX)
chmod 700 "$WORK"
cleanup() {
  docker exec "$DB" rm -f /tmp/.cloud-pgpass >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

# Passwort als .pgpass in den Container legen statt auf die Kommandozeile (sonst in `ps` sichtbar).
# In .pgpass haben ':' und '\' Sonderbedeutung und werden mit '\' maskiert.
pgpass_escape() { printf '%s' "$1" | sed -e 's/[\\:]/\\&/g'; }
printf '%s:%s:*:%s:%s\n' "$CLOUD_DB_HOST" "$CLOUD_DB_PORT" "$(pgpass_escape "$CLOUD_DB_USER")" \
  "$(pgpass_escape "$CLOUD_DB_PASSWORD")" |
  docker exec -i "$DB" sh -c 'umask 077 && cat > /tmp/.cloud-pgpass'

# Quelle (Supabase Cloud) und Ziel (Produktion), beide mit den Werkzeugen aus dem DB-Container.
src() {
  docker exec -i -e PGPASSFILE=/tmp/.cloud-pgpass -e PGSSLMODE=require \
    -e PGHOST="$CLOUD_DB_HOST" -e PGPORT="$CLOUD_DB_PORT" -e PGUSER="$CLOUD_DB_USER" -e PGDATABASE=postgres \
    "$DB" "$@"
}
src_sql() { src psql -X -v ON_ERROR_STOP=1 -tA "$@"; }
dst_sql() { docker exec -i "$DB" psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -tA "$@"; }

echo "==> Verbindungen"
echo "  Cloud:      $(src_sql -c 'show server_version')"
echo "  Produktion: $(dst_sql -c 'show server_version')"

echo "==> Ziel prüfen"
tables=$(dst_sql -c "select count(*) from pg_tables where schemaname = 'public'")
[ "$tables" -gt 0 ] || { echo "  Produktion hat keine App-Tabellen. Zuerst vom PC: npm run db:push:prod"; exit 1; }
dst_sql < "$HERE/row-counts.sql" > "$WORK/dst-before.txt"
if awk '$2 != 0 { found = 1 } END { exit !found }' "$WORK/dst-before.txt"; then
  echo "  Produktion ist nicht leer:"
  awk '$2 != 0 { print "    " $0 }' "$WORK/dst-before.txt"
  echo "  Abbruch. Zum Zurücksetzen siehe Runbook (Phase 5, „Produktion zurücksetzen“)."
  exit 1
fi
echo "  $tables App-Tabellen, alle leer"

echo "==> Schema vergleichen (Cloud ↔ Produktion)"
src_sql < "$HERE/schema-fingerprint.sql" > "$WORK/schema-src.txt"
dst_sql < "$HERE/schema-fingerprint.sql" > "$WORK/schema-dst.txt"
if diff "$WORK/schema-src.txt" "$WORK/schema-dst.txt" > "$WORK/schema.diff"; then
  echo "  identisch ($(wc -l < "$WORK/schema-src.txt") Objekte)"
else
  echo "  UNTERSCHIEDE ('<' nur in Cloud, '>' nur in Produktion):"
  grep '^[<>]' "$WORK/schema.diff" | sed 's/^/    /'
  echo "  (Weiter geht es trotzdem; bitte ansehen, bevor umgeschaltet wird.)"
fi

echo "==> Auth-Daten auslesen"
: > "$WORK/load.sql"
echo "SET session_replication_role = replica;" >> "$WORK/load.sql"
for t in users identities; do
  colq="select column_name from information_schema.columns
         where table_schema = 'auth' and table_name = '$t' order by ordinal_position"
  src_sql -c "$colq" > "$WORK/cols-src-$t.txt"
  # Ziel: nur beschreibbare Spalten (generierte wie identities.email auslassen)
  dst_sql -c "select column_name from information_schema.columns
               where table_schema = 'auth' and table_name = '$t' and is_generated = 'NEVER'
               order by ordinal_position" > "$WORK/cols-dst-$t.txt"
  cols=$(grep -Fxf "$WORK/cols-src-$t.txt" "$WORK/cols-dst-$t.txt" | sed 's/.*/"&"/' | paste -sd, -)
  dropped=$(grep -Fvxf "$WORK/cols-dst-$t.txt" "$WORK/cols-src-$t.txt" | paste -sd' ' - || true)
  [ -z "$dropped" ] || echo "  auth.$t: nur in Cloud, wird ausgelassen: $dropped"
  echo "COPY auth.$t ($cols) FROM stdin;" >> "$WORK/load.sql"
  src_sql -c "COPY (select $cols from auth.$t) TO STDOUT" >> "$WORK/load.sql"
  printf '\\.\n' >> "$WORK/load.sql"
done

echo "==> App-Daten auslesen (public)"
src pg_dump --data-only --schema=public --no-owner --no-privileges >> "$WORK/load.sql"
echo "  Dump: $(du -h "$WORK/load.sql" | cut -f1)"

src_sql < "$HERE/row-counts.sql" > "$WORK/src-counts.txt"

if [ "$DRY_RUN" = 1 ]; then
  echo "==> Probelauf: nichts eingespielt. Zeilen in Supabase Cloud:"
  sed 's/^/    /' "$WORK/src-counts.txt"
  exit 0
fi

echo "==> Einspielen (eine Transaktion)"
docker exec -i "$DB" psql -X -q -U supabase_admin -d postgres -v ON_ERROR_STOP=1 --single-transaction -f - \
  < "$WORK/load.sql" > "$WORK/load.log" 2>&1 || {
  echo "  FEHLER, nichts übernommen (Transaktion zurückgerollt):"
  tail -20 "$WORK/load.log" | sed 's/^/    /'
  exit 1
}

echo "==> Zeilen vergleichen (Cloud | Produktion)"
dst_sql < "$HERE/row-counts.sql" | LC_ALL=C sort > "$WORK/dst-counts.txt"
LC_ALL=C sort -o "$WORK/src-counts.txt" "$WORK/src-counts.txt"
LC_ALL=C join -a1 -a2 -e '-' -o 0,1.2,2.2 "$WORK/src-counts.txt" "$WORK/dst-counts.txt" |
  awk '{ mark = ($2 == $3) ? "ok" : "ABWEICHUNG"; printf "    %-45s %8s %8s  %s\n", $1, $2, $3, mark; if ($2 != $3) bad = 1 }
       END { exit bad }' || { echo "  Zeilenzahlen weichen ab (wurde in der Cloud gerade etwas geändert?)"; exit 1; }

echo "==> Fertig. Weiter vom PC: npm run migrate:storage, danach npm run migrate:verify"
