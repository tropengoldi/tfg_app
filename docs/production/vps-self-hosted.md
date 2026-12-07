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

**SSH-Einträge** in `%USERPROFILE%\.ssh\config` (Windows) bzw. `~/.ssh/config`:
```
Host whizzky
    HostName 77.216.194.26
    User hermann
    IdentityFile ~/.ssh/id_ed25519

# Tunnel für Entwicklung und Verwaltung:  ssh -N whizzky-tunnel  (Fenster offen lassen)
Host whizzky-tunnel
    HostName 77.216.194.26
    User hermann
    IdentityFile ~/.ssh/id_ed25519
    LocalForward 8000 127.0.0.1:8000   # Studio Produktion
    LocalForward 8100 127.0.0.1:8100   # Studio Staging
    LocalForward 5432 127.0.0.1:5432   # Postgres Produktion
    LocalForward 5433 127.0.0.1:5433   # Postgres Staging
    LocalForward 8025 127.0.0.1:8025   # Mailpit-Postfach
    LocalForward 1025 127.0.0.1:1025   # Mailpit-SMTP (lokale App-Mails)
    ExitOnForwardFailure yes
    ServerAliveInterval 30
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

### 4.1 Mailpit-SMTP freigeben (einmalig)
Nach `scp -r deploy …` auf dem Server: `cd /opt/whizzky/staging/supabase && docker compose up -d`
(übernimmt den neuen Port 1025 von Mailpit).

### 4.2 `.env.local` auf Staging umstellen
Alte Werte sichern (`.env.local` → `.env.cloud.local`, ebenfalls gitignored), dann `.env.local` nach
[`.env.local.example`](../../.env.local.example) mit den Staging-Werten füllen:
```bash
grep -E '^(ANON_KEY|SERVICE_ROLE_KEY|POSTGRES_PASSWORD)=' /opt/whizzky/staging/supabase/.env   # auf dem Server
```
`FEEDBACK_EMAIL` beliebig (landet in Mailpit). Vercel bleibt unverändert auf Supabase Cloud.

### 4.3 Migrationen und Typen
Tunnel offen (`ssh -N whizzky-tunnel`), dann im Repo:
```bash
npm run db:push -- --dry-run   # zeigt die 31 Migrationen
npm run db:push
npm run db:types && git diff --stat src/lib/supabase/types.ts   # sollte (fast) leer sein
```

### 4.4 Testdaten, Tests, Probeabend
```bash
npm run db:seed          # Admin- und Testkonto auf Staging
npm run test:rls
npm run test:e2e
```
Danach auf https://staging.whizzky.melhar.de: Einladung und Passwort-Reset (Mails in Mailpit, http://localhost:8025),
Fotos hochladen, einen Abend mit 2–3 Handys durchspielen, `docker stats --no-stream` auf dem Server.

**Übergangsregel bis zum Umschalten:** Neue Migrationen gehen nach Staging (`db:push`) **und** in die Cloud
(`db:push:cloud`), sonst fehlen sie der Live-App. Besser: bis zum Umschalten keine Features mit Migrationen.

## Phase 5 – Probeumzug, Backups

Reihenfolge: leere Produktion ausrollen → Backup einrichten → Schema → Daten → Fotos → Abgleich → Rauchtest →
Wiederherstellung testen → Uptime-Monitor. Die Probedaten werden danach verworfen (siehe „Produktion zurücksetzen“),
beim Umschalten (Phase 6) läuft derselbe Ablauf mit frischem Stand.

### 5.1 Produktions-App ausrollen (noch leer, unangekündigt)
Auf dem Server:
```bash
cp /opt/whizzky/deploy/app/app.env.example /opt/whizzky/prod/app.env
grep -E '^(ANON_KEY|SERVICE_ROLE_KEY)=' /opt/whizzky/prod/supabase/.env    # Werte für app.env
nano /opt/whizzky/prod/app.env
sudo chgrp deploy /opt/whizzky/prod/app.env && chmod 640 /opt/whizzky/prod/app.env
```
**Während der Probe** gehen App-Mails (Nachrichten, Feedback) besser nach Mailpit, damit echte Mitglieder
nichts bekommen: in `prod/app.env` vorerst den Staging-SMTP-Block (`mailpit-staging`, Port 1025) verwenden,
erst beim Umschalten auf Gmail wechseln. Auth-Mails (Reset, Einladung) der Produktion gehen über Gmail: auf dem
Probesystem keine für andere auslösen.

GitHub → Settings → Environments → `production`: `NEXT_PUBLIC_SUPABASE_URL=https://api.whizzky.melhar.de`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY` (ANON_KEY aus `prod/supabase/.env`, in einem Stück), `NEXT_PUBLIC_SITE_URL=https://whizzky.melhar.de`.
Repo-Variable `PROD_DEPLOY_ENABLED=true`. Ab jetzt rollt jeder Tag `v*` auf Produktion aus.
```bash
git push origin v1.20.0-rc1        # Tag legt Claude lokal an
```
**Prüfpunkt:** Action grün, https://whizzky.melhar.de/login lädt.

### 5.2 Backup einrichten
rclone-Zugang zum Webspace (einmalig, als root, weil das Backup als root läuft):
```bash
sudo rclone config
#   n → Name: ionos → Typ: sftp → host: <sftp-host> → user: <sftp-user> → port: leer (22)
#   → pass: „y“ und Passwort eintippen → alles Weitere mit Enter → q
sudo rclone lsd ionos:                 # zeigt die Ordner auf dem Webspace
sudo rclone mkdir ionos:whizzky-backup # bzw. dein angelegter Ordner
```
restic einrichten (Repository in `restic.env` auf die rclone-Zeile umstellen):
```bash
sudo mkdir -p /opt/whizzky/backup
sudo cp /opt/whizzky/deploy/backup/restic.env.example /opt/whizzky/backup/restic.env
sudo nano /opt/whizzky/backup/restic.env   # Variante A auskommentieren, Variante B: rclone:ionos:whizzky-backup
openssl rand -base64 32 | sudo tee /opt/whizzky/backup/restic.password >/dev/null
sudo cat /opt/whizzky/backup/restic.password  # → in den Passwortmanager! Ohne ihn ist das Backup wertlos
sudo sh -c 'chmod 600 /opt/whizzky/backup/*'   # * muss root auswerten (Ordner nur für root lesbar)
sudo sh -c '. /opt/whizzky/backup/restic.env && restic init'
sudo cp /opt/whizzky/deploy/backup/whizzky-backup.service /opt/whizzky/deploy/backup/whizzky-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now whizzky-backup.timer
sudo systemctl start whizzky-backup.service && journalctl -u whizzky-backup -n 30 --no-pager
sudo sh -c '. /opt/whizzky/backup/restic.env && restic snapshots'
```

### 5.3 Lokale Datei `.env.production.local`
Im Repo-Ordner anlegen (gitignored), Werte aus `prod/supabase/.env`:
```
NEXT_PUBLIC_SUPABASE_URL=https://api.whizzky.melhar.de
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY der Produktion>
SUPABASE_DB_URL=postgresql://postgres:<POSTGRES_PASSWORD der Produktion>@127.0.0.1:5432/postgres?sslmode=disable
```
`.env.cloud.local` (Sicherung der alten `.env.local`) muss `NEXT_PUBLIC_SUPABASE_URL` und
`SUPABASE_SERVICE_ROLE_KEY` von Supabase Cloud enthalten.

### 5.4 Schema einspielen
Tunnel offen (`ssh -N whizzky-tunnel`), dann im Repo:
```bash
npm run db:push:prod -- --dry-run     # 31 Migrationen, „PRODUKTION“ eintippen
npm run db:push:prod
```

### 5.5 Daten aus Supabase Cloud übernehmen
Zugang: Supabase-Dashboard → „Connect“ → „Session pooler“. Auf dem Server:
```bash
mkdir -p /opt/whizzky/migrate
cp /opt/whizzky/deploy/migrate/cloud.env.example /opt/whizzky/migrate/cloud.env
nano /opt/whizzky/migrate/cloud.env && chmod 600 /opt/whizzky/migrate/cloud.env
sh /opt/whizzky/deploy/migrate/migrate-from-cloud.sh --dry-run   # Schema-Vergleich + Zeilen in der Cloud
sh /opt/whizzky/deploy/migrate/migrate-from-cloud.sh             # übernehmen (eine Transaktion)
```
Das Skript bricht ab, wenn die Produktion schon Daten hat, und rollt bei jedem Fehler komplett zurück.

### 5.6 Fotos und Abgleich
Vom PC (kein Tunnel nötig):
```bash
npm run migrate:storage -- --dry-run
npm run migrate:storage
npm run migrate:verify                # Tabellen, Nutzer, Fotos: muss „Alles stimmt überein“ melden
```

### 5.7 Rauchtest
Auf https://whizzky.melhar.de mit dem eigenen Konto anmelden (Passwort wie bisher), Archiv, Rangliste, ein Foto,
Profil ansehen. Danach ein Backup anstoßen: `sudo systemctl start whizzky-backup.service`.

### 5.8 Wiederherstellung testen
```bash
sudo sh /opt/whizzky/deploy/backup/restore-test.sh
```
Spielt den letzten Stand in einen Wegwerf-Container und vergleicht die Zeilen mit der Produktion (Produktion und
Staging bleiben unberührt). Meldungen über fehlende Rollen (z. B. `supabase_realtime_admin`) sind dabei normal.

**Echte Wiederherstellung** (Notfall): Stack mit der gesicherten `prod/supabase/.env` neu aufsetzen
(`docker compose up -d`), dann
`docker exec -i whizzky-prod-db pg_restore -U supabase_admin -d postgres --clean --if-exists < prod-db.dump`,
`volumes/storage` zurückkopieren, `docker compose restart`.

### 5.9 Uptime-Monitor
Uptime Kuma (eigene Instanz unter Proxmox), je ein HTTP(s)-Monitor mit Zertifikats-Warnung und Benachrichtigung:
- `https://whizzky.melhar.de/login`
- `https://api.whizzky.melhar.de/auth/v1/health?apikey=<ANON_KEY>` (der Anon-Key ist öffentlich; das Gateway
  nimmt ihn als Parameter an, ohne Key kommt 401). Key: `grep '^ANON_KEY=' /opt/whizzky/prod/supabase/.env | cut -d= -f2-`

Kuma läuft hinter dem Heimanschluss: Fällt der aus, gibt es keine Überwachung. Das nächtliche Backup kann Kuma nur
per Push-Monitor melden, wenn es aus dem Internet erreichbar ist; sonst optional `HEALTHCHECK_URL` in `restic.env`
(healthchecks.io) oder gelegentlich `restic snapshots` prüfen.

### Produktion zurücksetzen (nach der Probe, vor dem Umschalten)
```bash
cd /opt/whizzky/prod/supabase
docker compose down
sudo rm -rf volumes/db/data volumes/storage/*
docker compose up -d && docker compose ps
```
Secrets (`.env`) bleiben, Keys in `app.env` und GitHub bleiben gültig. Danach ab 5.4 wiederholen.

## Phase 6/7 – Umschalten, Aufräumen
Siehe PROJ-31. Ablauf wird vor dem Termin hier ergänzt.

## Wartung

- **Supabase-Update** (etwa vierteljährlich, erst Staging, dann Produktion): im Stack-Ordner das offizielle
  `update.sh` bzw. die Hinweise in `CHANGELOG.md` und `versions.md` des Stacks befolgen, danach
  `docker compose up -d` und den Prüfpunkt aus Phase 2 wiederholen.
- **Logs:** `docker logs -f whizzky-app-prod`, `docker compose logs -f auth` im Stack-Ordner.
- **Speicher:** `docker stats --no-stream`, `free -h`, `df -h`.
