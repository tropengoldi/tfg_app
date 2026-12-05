# Runbook: Whizzky auf dem eigenen Server (Contabo)

> Gehört zu [PROJ-31](../../features/PROJ-31-self-hosting-contabo.md) (Plan, Zielbild, Akzeptanzkriterien).
> Hier stehen die konkreten Befehle. Alle Dateien für den Server liegen im Repo unter [`deploy/`](../../deploy/).
> Platzhalter: `<ip>` = Server-IP, `<admin>` = dein Nutzername auf dem Server.

## Überblick

| Was | Adresse / Ort | Erreichbar |
|---|---|---|
| App Produktion | https://whizzky.melhar.de | öffentlich |
| API Produktion | https://api.whizzky.melhar.de (nur `/auth/v1`, `/rest/v1`, `/realtime/v1`, `/storage/v1`) | öffentlich |
| App Staging | https://staging.whizzky.melhar.de | öffentlich (noindex) |
| API Staging | https://api.staging.whizzky.melhar.de | öffentlich |
| Studio Produktion / Staging | `127.0.0.1:8000` / `127.0.0.1:8100` | SSH-Tunnel |
| Postgres Produktion / Staging | `127.0.0.1:5432` / `127.0.0.1:5433` | SSH-Tunnel |
| Mailpit (Staging-Mails) | `127.0.0.1:8025` | SSH-Tunnel |

```
/opt/whizzky/
  deploy/            Kopie von deploy/ aus dem Repo (per scp, siehe unten)
  prod/supabase/     offizieller Supabase-Stack (setup.sh) + .env
  prod/app.env       Laufzeit-Variablen der App
  staging/supabase/  zweiter Stack + .env
  staging/app.env
  backup/            restic.env + restic.password (nur root)
```

**Tunnel für alles auf einmal** (in einem eigenen Terminal offen lassen):
```bash
ssh -N -L 8000:127.0.0.1:8000 -L 8100:127.0.0.1:8100 \
       -L 5432:127.0.0.1:5432 -L 5433:127.0.0.1:5433 \
       -L 8025:127.0.0.1:8025 <admin>@<ip>
```
Belegt bei dir lokal schon etwas einen dieser Ports, links einen anderen wählen (z. B. `-L 15432:127.0.0.1:5432`).

**`deploy/` auf den Server bringen** (nach jeder Änderung daran, vom Repo-Ordner aus):
```bash
scp -r deploy <admin>@<ip>:/opt/whizzky/
```

---

## Phase 0 – Vorbereitung (Nutzer)

- Contabo Cloud VPS: Ubuntu 24.04, Region „European Union“, SSH-Schlüssel hinterlegen
- DNS bei IONOS (`melhar.de`): A-Record `whizzky` → `<ip>` und A-Record `*.whizzky` → `<ip>`
  (bei IPv6 zusätzlich AAAA)
- Supabase-Dashboard sichern: *Authentication → Emails* (Vorlagen + Betreff), *URL Configuration*
- IONOS-Webspace: Ordner `whizzky-backup` anlegen, SFTP-Zugang notieren

Prüfen: `nslookup staging.whizzky.melhar.de` liefert `<ip>`.

## Phase 1 – Server einrichten

```bash
scp deploy/server/bootstrap.sh root@<ip>:/root/
ssh root@<ip>
ADMIN_USER=<admin> sh /root/bootstrap.sh
```
Das Skript installiert Docker, ufw, fail2ban, automatische Updates, 2 GB Swap, legt `<admin>` und `deploy` an,
erstellt das Docker-Netz `edge` und schaltet Root- und Passwort-Login ab.
**Bevor du die root-Sitzung schließt:** in einem zweiten Terminal `ssh <admin>@<ip>` testen.

Prüfen:
```bash
ssh root@<ip>                 # muss abgewiesen werden
docker run --rm hello-world   # als <admin>
docker compose version        # >= 2.24
```

## Phase 2 – Supabase-Stacks und Proxy

### 2.1 `deploy/` hochladen
```bash
scp -r deploy <admin>@<ip>:/opt/whizzky/     # lokal
```

### 2.2 Produktion aufsetzen
```bash
curl -fsSL https://raw.githubusercontent.com/supabase/supabase/master/docker/setup.sh -o /tmp/supabase-setup.sh
cd /opt/whizzky/prod
sh /tmp/supabase-setup.sh --skip-deps -p supabase
```
`setup.sh` holt das neueste Self-Hosting-Release (Stand 2026-12-04: `self-hosted/v0.8.6`), erzeugt alle Secrets
und lädt die Images (einige GB, dauert ein paar Minuten). Antworten auf die Fragen:

| Frage | Antwort |
|---|---|
| `SUPABASE_PUBLIC_URL` | `https://api.whizzky.melhar.de` |
| `API_EXTERNAL_URL` | Enter (Vorschlag übernehmen) |
| `SITE_URL` | `https://whizzky.melhar.de` |
| `PROXY_DOMAIN` | Enter (wird nicht genutzt, wir haben einen eigenen Caddy) |

Die „Next steps“ mit `run.sh` am Ende **nicht** ausführen. Stattdessen die Whizzky-Werte übernehmen:
```bash
cp /opt/whizzky/deploy/supabase/prod.env.example /tmp/prod.env
nano /tmp/prod.env          # nur den SMTP-Block ausfüllen (Gmail-Adresse + App-Passwort)
sh /opt/whizzky/deploy/supabase/apply-env.sh /tmp/prod.env /opt/whizzky/prod/supabase/.env
rm /tmp/prod.env
```
Starten und prüfen:
```bash
cd /opt/whizzky/prod/supabase
grep -nE 'this_password_is_insecure|your-super-secret|your-32-character|your-encryption-key|your-gmail' .env  # darf nichts finden
docker compose config --quiet && docker compose up -d
docker compose ps           # nach 1–2 Minuten alles "healthy"
rm .env.bak                 # Sicherung von apply-env.sh, wenn alles läuft
```

### 2.3 Staging aufsetzen
Eigener `setup.sh`-Lauf, damit Staging eigene Secrets bekommt:
```bash
cd /opt/whizzky/staging
sh /tmp/supabase-setup.sh --skip-deps -p supabase
#   SUPABASE_PUBLIC_URL: https://api.staging.whizzky.melhar.de
#   SITE_URL:            https://staging.whizzky.melhar.de   (Rest: Enter)
sh /opt/whizzky/deploy/supabase/apply-env.sh /opt/whizzky/deploy/supabase/staging.env.example /opt/whizzky/staging/supabase/.env
cd /opt/whizzky/staging/supabase
docker compose config --quiet && docker compose up -d
docker compose ps           # Functions und Pooler fehlen absichtlich, Mailpit ist dabei
rm .env.bak
```
Staging braucht keine echten SMTP-Daten, alle Mails gehen an Mailpit.

### 2.4 Proxy starten
```bash
cd /opt/whizzky/deploy/proxy
cp .env.example .env && nano .env     # ACME_EMAIL
docker compose up -d
docker compose logs -f caddy          # Zertifikate werden geholt
```

**Prüfpunkt Phase 2**
```bash
curl -s https://api.whizzky.melhar.de/auth/v1/health -H "apikey: <ANON_KEY prod>"
curl -s https://api.staging.whizzky.melhar.de/auth/v1/health -H "apikey: <ANON_KEY staging>"
curl -s -o /dev/null -w '%{http_code}\n' https://api.whizzky.melhar.de/     # 404 (Studio nicht öffentlich)
```
Von deinem Rechner: `Test-NetConnection <ip> -Port 5432` muss fehlschlagen. Studio über den Tunnel:
http://localhost:8000 (Zugang: `DASHBOARD_USERNAME`/`DASHBOARD_PASSWORD` aus der `.env`).

## Phase 3 – App-Container und automatisches Ausrollen

### 3.1 Laufzeit-Variablen
```bash
cp /opt/whizzky/deploy/app/app.env.example /opt/whizzky/prod/app.env
cp /opt/whizzky/deploy/app/app.env.example /opt/whizzky/staging/app.env
# Werte eintragen (Keys aus der jeweiligen supabase/.env), Staging: Block unten verwenden
sudo chgrp deploy /opt/whizzky/*/app.env && chmod 640 /opt/whizzky/*/app.env
```

### 3.2 Zugriff auf die Images (GHCR)
GitHub → Settings → Developer settings → Personal access tokens (classic) → nur `read:packages`.
```bash
sudo -u deploy docker login ghcr.io -u tropengoldi      # Token als Passwort
```

### 3.3 Deploy-Schlüssel für GitHub Actions
Lokal ein eigenes Schlüsselpaar erzeugen (ohne Passphrase):
```bash
ssh-keygen -t ed25519 -N "" -C github-actions-whizzky -f whizzky_deploy
```
Den **öffentlichen** Teil auf dem Server eintragen, eingeschränkt auf `deploy.sh`:
```bash
echo 'command="/bin/sh /opt/whizzky/deploy/app/deploy.sh",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 AAAA… github-actions-whizzky' \
  | sudo tee /home/deploy/.ssh/authorized_keys
```
Host-Schlüssel für `known_hosts` holen: `ssh-keyscan -t ed25519 <ip>`.

### 3.4 GitHub einrichten (Repo → Settings)
| Art | Name | Wert |
|---|---|---|
| Secret | `DEPLOY_SSH_KEY` | Inhalt von `whizzky_deploy` (privat), danach lokal löschen |
| Secret | `DEPLOY_KNOWN_HOSTS` | Ausgabe von `ssh-keyscan` |
| Variable | `DEPLOY_HOST` | `<ip>` |
| Variable | `STAGING_DEPLOY_ENABLED` | `true` (schaltet Staging-Deploys frei) |
| Variable | `PROD_DEPLOY_ENABLED` | erst in Phase 5 auf `true` |
| Environment `staging` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` | Staging-Werte |
| Environment `production` | dieselben drei | Produktions-Werte; optional „Required reviewers“ |

Der Workflow [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) prüft bei jedem Push (Lint,
Unit-Tests), baut das Image und ruft `deploy.sh` auf.

**Prüfpunkt Phase 3:** Push auf `main` → Action grün → https://staging.whizzky.melhar.de/login lädt.

**Von Hand ausrollen / zurückrollen** (auf dem Server):
```bash
sh /opt/whizzky/deploy/app/deploy.sh staging staging-<sha12>
sh /opt/whizzky/deploy/app/deploy.sh prod prod-v1.19.0
cat /opt/whizzky/prod/deploy-history.log
```

## Phase 4 – Staging komplett grün
_Wird ausgearbeitet, sobald Phase 3 steht:_ Migrationen per `--db-url` einspielen (Tunnel auf 5433),
`db:types` gegen Staging, `.env.local` auf Staging umstellen, `test:rls` und E2E, Abend mit mehreren Handys.

## Phase 5 – Probeumzug, Backups
_Wird ausgearbeitet:_ Dump aus Supabase Cloud → neue Produktion, Fotos kopieren, Abgleich.

**Backups einrichten** (Dateien liegen schon bereit):
```bash
sudo cp /opt/whizzky/deploy/backup/restic.env.example /opt/whizzky/backup/restic.env   # anpassen
openssl rand -base64 32 | sudo tee /opt/whizzky/backup/restic.password >/dev/null     # zusätzlich im Passwortmanager!
sudo chmod 600 /opt/whizzky/backup/*
sudo sh -c '. /opt/whizzky/backup/restic.env && restic init'
sudo cp /opt/whizzky/deploy/backup/whizzky-backup.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now whizzky-backup.timer
sudo systemctl start whizzky-backup.service && journalctl -u whizzky-backup -n 50
```
Für SFTP mit Schlüssel einen Host-Eintrag `ionos-backup` in `/root/.ssh/config` anlegen. Kann der Webspace nur
Passwort-Login, die rclone-Variante aus `restic.env.example` nehmen.

## Phase 6/7 – Umschalten, Aufräumen
Siehe PROJ-31. Ablauf wird vor dem Termin hier ergänzt.

## Wartung

- **Supabase-Update** (etwa vierteljährlich, erst Staging, dann Produktion): im Stack-Ordner das offizielle
  `update.sh` bzw. die Hinweise in `CHANGELOG.md` und `versions.md` des Stacks befolgen, danach
  `docker compose up -d` und den Prüfpunkt aus Phase 2 wiederholen.
- **Logs:** `docker logs -f whizzky-app-prod`, `docker compose logs -f auth` im Stack-Ordner.
- **Speicher:** `docker stats --no-stream`, `free -h`, `df -h`.
