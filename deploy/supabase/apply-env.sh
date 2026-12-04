#!/bin/sh
# PROJ-31: Werte aus einer Vorlage (prod.env.example / staging.env.example) in
# die .env eines Supabase-Stacks übernehmen. Vorhandene Schlüssel werden
# ersetzt, fehlende angehängt, alles andere (die von setup.sh erzeugten
# Secrets) bleibt unverändert.
#
#   sh apply-env.sh <werte-datei> <ziel-.env>
#
# Vorher wird eine Sicherung <ziel-.env>.bak angelegt (enthält Secrets,
# nach erfolgreichem Start löschen).
set -eu

[ $# -eq 2 ] || { echo "Aufruf: sh apply-env.sh <werte-datei> <ziel-.env>" >&2; exit 2; }
SRC=$1
DST=$2
[ -f "$SRC" ] || { echo "$SRC nicht gefunden." >&2; exit 1; }
[ -f "$DST" ] || { echo "$DST nicht gefunden." >&2; exit 1; }

umask 077
cp "$DST" "$DST.bak"

awk '
  # 1. Datei: Werte einsammeln (nur Zeilen KEY=...)
  FNR == NR {
    if ($0 ~ /^[A-Za-z_][A-Za-z0-9_]*=/) {
      k = substr($0, 1, index($0, "=") - 1)
      if (!(k in val)) order[++n] = k
      val[k] = $0
    }
    next
  }
  # 2. Datei: Zeilen der .env durchreichen, passende Schlüssel ersetzen
  {
    if ($0 ~ /^[A-Za-z_][A-Za-z0-9_]*=/) {
      k = substr($0, 1, index($0, "=") - 1)
      if (k in val) {
        if (!(k in done)) print val[k]
        done[k] = 1
        next
      }
    }
    print
  }
  END {
    added = 0
    for (i = 1; i <= n; i++) {
      k = order[i]
      if (!(k in done)) {
        if (!added) { print ""; print "# Ergänzt durch apply-env.sh (PROJ-31)"; added = 1 }
        print val[k]
      }
    }
  }
' "$SRC" "$DST" > "$DST.tmp"

mv "$DST.tmp" "$DST"
chmod 600 "$DST"

echo "Übernommen aus $SRC:"
grep -E '^[A-Za-z_][A-Za-z0-9_]*=' "$SRC" | cut -d= -f1 | sed 's/^/  /'
echo "Sicherung: $DST.bak"
