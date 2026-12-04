#!/bin/sh
# PROJ-31: App-Container einer Umgebung auf ein bestimmtes Image umstellen.
#
#   deploy.sh <staging|prod> <image-tag>
#   deploy.sh prod prod-v1.20.0          # auch für Rückrollen auf eine alte Version
#
# GitHub Actions ruft das Skript per SSH als Nutzer "deploy" auf. In dessen
# authorized_keys ist es als erzwungener Befehl eingetragen, der Schlüssel kann
# also nichts anderes ausführen. Der gesendete Befehl lautet dann
# "deploy <env> <tag>" und kommt über SSH_ORIGINAL_COMMAND herein.
set -eu
set -f # keine Platzhalter-Expansion beim Zerlegen des SSH-Befehls

if [ -n "${SSH_ORIGINAL_COMMAND:-}" ]; then
  # shellcheck disable=SC2086
  set -- $SSH_ORIGINAL_COMMAND
  [ "${1:-}" = "deploy" ] || { echo "Nur 'deploy <env> <tag>' erlaubt." >&2; exit 2; }
  shift
fi

[ $# -eq 2 ] || { echo "Aufruf: deploy.sh <staging|prod> <image-tag>" >&2; exit 2; }
ENV_NAME=$1
TAG=$2

case "$ENV_NAME" in
  staging|prod) ;;
  *) echo "Unbekannte Umgebung: $ENV_NAME" >&2; exit 2 ;;
esac

# Tag muss zur Umgebung passen (ein Staging-Image hat die Staging-URLs eingebacken).
if ! printf '%s' "$TAG" | grep -Eq "^${ENV_NAME}-[A-Za-z0-9._-]{1,64}\$"; then
  echo "Tag '$TAG' passt nicht zu '$ENV_NAME' (erwartet: ${ENV_NAME}-…)." >&2
  exit 2
fi

BASE=/opt/whizzky
COMPOSE_FILE_APP="$BASE/deploy/app/docker-compose.yml"
export APP_ENV="$ENV_NAME"
export APP_IMAGE_TAG="$TAG"
export APP_ENV_FILE="$BASE/$ENV_NAME/app.env"

[ -r "$APP_ENV_FILE" ] || { echo "$APP_ENV_FILE fehlt oder ist nicht lesbar." >&2; exit 1; }

compose() {
  docker compose -p "whizzky-app-$ENV_NAME" -f "$COMPOSE_FILE_APP" "$@"
}

echo "==> $ENV_NAME: ziehe $TAG"
compose pull
echo "==> $ENV_NAME: starte neu"
# --wait wartet auf den Healthcheck des Images; schlägt er fehl, endet das Skript mit Fehler.
compose up -d --wait --wait-timeout 120

echo "$(date -Is) $TAG" >> "$BASE/$ENV_NAME/deploy-history.log"
docker image prune -f >/dev/null
echo "==> $ENV_NAME läuft mit $TAG"
