# PROJ-31: Self-Hosting auf Contabo (Produktion + Staging)

## Status: Deployed
**Created:** 2026-12-04
**Last Updated:** 2026-12-07

## Dependencies
- Betrifft die gesamte App (PROJ-1..30). Keine neue Funktion für die Runde, sondern ein Umzug der Infrastruktur.
- Ersetzt den pausierten Entwurf `docs/production/vps-self-hosted.md` mit `Dockerfile`, `docker-compose.app.yml` und
  `Caddyfile`. Der Entwurf wird in Phase 2/3 überarbeitet und nach `deploy/` verschoben.

## Kontext & Ziel
Heute läuft die App auf **Vercel** und **Supabase Cloud**. Künftig soll alles auf **einem eigenen Contabo-Server**
laufen (Cloud VPS, 4 vCores, 8 GB RAM, Region „European Union“ = Rechenzentrum in Deutschland, Ubuntu 24.04 LTS):

- **Produktion:** offizieller Supabase-Self-Hosting-Stack + Next.js-Container
- **Staging:** zweiter, schlanker Supabase-Stack + eigener Next.js-Container, mit Mailpit statt echtem Mailversand
- **Das bestehende Setup bleibt nutzbar,** bis die neue Instanz sauber läuft. Danach dient es noch 2–4 Wochen als
  Rückfallebene.

Entscheidungen des Nutzers (2026-12-04):
1. **Domain:** `whizzky.melhar.de` (IONOS) mit `api.`, `staging.` und `api.staging.` darunter
2. **Ausrollen:** Push auf `main` → Staging; Versions-Tag `v*` → Produktion
3. **Staging-Daten:** nur Testdaten, keine Kopie der Produktion; alle Mails landen in Mailpit
4. **Backups:** extern, verschlüsselt, per restic auf den IONOS-Webspace (SFTP vorhanden, bestätigt 2026-12-04)
5. **Stack:** Produktion = offizielle Supabase-Compose-Datei **unverändert** (Anpassungen nur per Override-Datei);
   Staging = dieselbe Datei, aber nur die nötigen Dienste gestartet

## Zielbild

```
                          Contabo VPS (Ubuntu 24.04, Docker)
Internet ──► Caddy (80/443, Let's Encrypt)
              ├─ whizzky.melhar.de              ─► app-prod      (Next.js, Port 3000)
              ├─ api.whizzky.melhar.de          ─► kong (prod)   ─► auth · rest · realtime · storage
              ├─ staging.whizzky.melhar.de      ─► app-staging   (Next.js)
              └─ api.staging.whizzky.melhar.de  ─► kong (staging)

Nur über SSH-Tunnel (nicht öffentlich):
  Studio prod/staging · Postgres prod (127.0.0.1:5432) · Postgres staging (127.0.0.1:5433) · Mailpit-Oberfläche

Extern:  GitHub Actions baut die Images → GHCR → Server holt sie per SSH-Deploy
         restic-Backup (täglich, verschlüsselt) → SFTP-Ziel
         tfg-app-self.vercel.app  ─► leitet nach dem Umschalten auf whizzky.melhar.de weiter
```

Subdomain-Namen sind ein Vorschlag (`whizzky.melhar.de`). Im DNS bei IONOS genügt ein A-Record (und ggf. AAAA) für
`whizzky` plus ein Wildcard-Record `*.whizzky` auf die Server-IP.

**RAM-Budget (Schätzung):** Prod-Stack 2–3 GB · Staging-Stack 1–1,5 GB · 2 App-Container je ~250 MB · Caddy/Mailpit
~100 MB · dazu 2 GB Swap. Gebaut wird **nicht** auf dem Server.

**Verzeichnisse auf dem Server:**
```
/opt/whizzky/
  proxy/            Caddy-Compose + Caddyfile + Mail-Vorlagen (statisch für GoTrue)
  prod/supabase/    offizielle Supabase-docker/ + docker-compose.override.yml + .env (chmod 600)
  prod/app/         compose für app-prod (Image aus GHCR) + .env
  staging/supabase/ dito, eigener Compose-Projektname, eigene Secrets
  staging/app/      compose für app-staging + Mailpit
  backup/           restic-Skript + systemd-Timer
```
Jeder Stack bekommt einen eigenen Compose-Projektnamen (`whizzky-prod`, `whizzky-staging`) und eigene Netze. Caddy
hängt in beiden Netzen. Öffentlich gebunden sind nur 80/443. Postgres hört nur auf `127.0.0.1`, weil **Docker ufw
umgeht**: Ein veröffentlichter Port wäre trotz Firewall offen.

## Änderungen im Repo

| Bereich | Änderung |
|---|---|
| `next.config.ts` | `output: 'standalone'` nur bei `BUILD_STANDALONE=1`. So läuft `next start` für Playwright weiter |
| `Dockerfile` | setzt `BUILD_STANDALONE=1`. Die `NEXT_PUBLIC_*`-Werte werden beim Build eingebacken, daher **je Umgebung ein eigenes Image** (`:staging`, `:prod-vX.Y.Z`) |
| `deploy/` (neu) | `proxy/` (Caddy), `app/` (Compose je Umgebung), `supabase/` (Override-Dateien, `.env.example` je Umgebung), `backup/` (restic + Timer). `docker-compose.app.yml` und `Caddyfile` aus dem Wurzelverzeichnis wandern hierher |
| `deploy/supabase/templates/` (neu) | Auth-Mail-Vorlagen (Einladung, Passwort-Reset) mit der `{{ .TokenHash }}`-Form, als Dateien. GoTrue lädt sie per URL, ein kleiner Caddy-Container im Stack liefert sie intern aus |
| `.github/workflows/deploy.yml` (neu) | Push auf `main`: Lint, Unit-Tests, Image bauen → GHCR → Staging. Tag `v*`: dasselbe für Produktion. Ausrollen per SSH auf einen Schlüssel, der nur `deploy.sh` ausführen darf |
| `package.json` | `db:push:staging` / `db:push:prod` und `db:types` per `--db-url` über SSH-Tunnel statt `--project-id` |
| `.env`-Dateien lokal | `.env.local` → **Staging** (Entwicklung, `test:rls`, E2E). Neu: `.env.production.local` → Produktion, nur für Wartungsskripte, mit ausdrücklichem Schalter |
| `scripts/` | neu: `migrate-storage.mjs` (Fotos Cloud → neu), `verify-migration.mjs` (Zeilen- und Objektzahlen vergleichen). Bestehende Skripte wählen die Umgebung per `--env` |
| `vercel.json` (erst beim Umschalten) | Weiterleitung von `tfg-app-self.vercel.app` → `whizzky.melhar.de` (301, Pfad bleibt) |
| Doku | `docs/production/vps-self-hosted.md` wird zum Runbook. Angepasst werden außerdem CLAUDE.md (Tests gegen Staging, neuer DB-Ablauf), PRD (Constraints), `docs/maintenance.md` und CHANGELOG |

## Phasen

Jede Phase endet mit einem **Prüfpunkt**. Erst wenn er erfüllt ist, geht es weiter. Bis Phase 6 merkt die Runde
nichts, die Produktion auf Vercel und Supabase Cloud läuft unverändert weiter.
**Rollen:** Claude schreibt Configs, Skripte, Workflows und Runbook-Schritte und passt das Repo an. Der Nutzer führt
die Befehle auf dem Server aus und bedient die Anbieter-Oberflächen (Contabo, IONOS-DNS, GitHub-Secrets).

### Phase 0 – Vorbereitung
- Contabo-Server bestellen (Ubuntu 24.04, Region EU), SSH-Schlüssel hinterlegen
- DNS bei IONOS: `whizzky` + `*.whizzky` → Server-IP
- A(Redirect-URLs, Ablaufzeiten) aus dem Supabase-Dashboard sichern
- SFTP-Zugang des IONOS-Webspace für restic beruth-Mail-Vorlagen und Auth-Einstellungen eitlegen (eigener Ordner, eigener SSH-Schlüssel, falls möglich)
- **Prüfpunkt:** `ssh` auf den Server klappt; `dig whizzky.melhar.de` zeigt die Server-IP

### Phase 1 – Server einrichten und absichern
- Eigener Nutzer statt root, SSH nur mit Schlüssel, `PermitRootLogin no`
- ufw (22/80/443), fail2ban, `unattended-upgrades`, 2 GB Swap, Zeitzone/NTP
- Docker + Compose-Plugin, separater `deploy`-Nutzer für GitHub Actions (nur Docker-Rechte)
- **Prüfpunkt:** Root-Login und Passwort-Login abgewiesen; `docker run hello-world` läuft

### Phase 2 – Supabase-Stacks und Proxy
- Offizielles `supabase/docker` zweimal ablegen (Version festhalten), **alle Standard-Secrets neu erzeugen**
  (JWT-Secret, anon/service-Key, Postgres-, Dashboard-Passwort), für Staging und Produktion verschieden
- Override-Dateien: Ports nur auf `127.0.0.1`, Netze, `SITE_URL` und Redirect-URLs, SMTP (prod: Gmail wie bisher,
  staging: Mailpit), Mail-Vorlagen per URL, auf Staging höhere Auth-Ratenlimits
- Staging startet nur `db auth rest realtime storage kong meta studio`
- Caddy mit beiden API-Subdomains, Studio und Mailpit nur über SSH-Tunnel
- **Prüfpunkt:** `https://api.staging.whizzky.melhar.de/auth/v1/health` und dasselbe für prod antworten mit
  gültigem Zertifikat; Studio per Tunnel erreichbar; von außen ist Port 5432 zu (`nmap`)

### Phase 3 – App-Container und Ausrollen
- Repo-Änderungen: `next.config.ts`, `Dockerfile`, `deploy/`, Workflows (siehe Tabelle)
- GitHub: Secrets/Variablen je Umgebung (`NEXT_PUBLIC_*`, Service-Key, SMTP, SSH-Deploy-Schlüssel), GHCR-Zugriff
- **Prüfpunkt:** Ein Push auf `main` landet automatisch auf `staging.whizzky.melhar.de`, und die Seite lädt

### Phase 4 – Staging komplett grün
- Alle 31 Migrationen per `db:push:staging` einspielen, `db:types` gegen Staging (Ergebnis darf sich nicht vom
  heutigen `types.ts` unterscheiden)
- `.env.local` auf Staging umstellen; `npm run test:rls` und `npm run test:e2e` gegen Staging
- Testdaten und Admin-Konto per Skript anlegen, Einladung, Reset und Feedback in Mailpit prüfen, Fotos hochladen
- Einen kompletten Tasting-Abend mit 2–3 Handys durchspielen: Live-Sync, Abschluss, Rangliste
- **Prüfpunkt:** Alle Tests grün, Abend ohne Auffälligkeiten, RAM-Verbrauch gemessen (`docker stats`)

### Phase 5 – Probeumzug in die neue Produktion
- Dump aus Supabase Cloud mit der Supabase-CLI (`db dump`: Rollen, Schema, Daten), in die **leere** neue
  Produktions-DB einspielen. Die Schemas `auth`, `public`, `storage` und `supabase_migrations` kommen mit, damit
  später `db:push` weiß, welche Migrationen schon drin sind
- Prüfen: Realtime-Publication, RLS-Policies, Rechte der RPCs, Bucket-Konfiguration
- Fotos mit `migrate-storage.mjs` kopieren, Abgleich mit `verify-migration.mjs`
- Produktions-App läuft unter `whizzky.melhar.de`, vorerst unangekündigt. Mit einem echten Konto anmelden: Passwörter
  wandern mit, Sitzungen nicht
- Backups einrichten (restic → SFTP, täglich; 7 tägliche, 4 wöchentliche, 6 monatliche Stände) und **einmal
  testweise wiederherstellen**. Uptime-Monitor für App und API (z. B. UptimeRobot)
- **Prüfpunkt:** Zahlen stimmen überein, Anmeldung und Archiv funktionieren, Wiederherstellung aus dem Backup getestet.
  Danach wird die Probe-DB verworfen und der Ablauf beim echten Umschalten wiederholt

### Phase 6 – Umschalten
- Termin ohne Tasting, eine Woche vorher in der Runde ankündigen
- Zeitfenster (~1 h): Runde nutzt die App nicht → frischer Dump → Einspielen → Fotos → Abgleich → Rauchtest
- `vercel.json` mit Weiterleitung auf Vercel ausrollen; Eintrag auf `/neuigkeiten`: neue Adresse, einmal neu
  anmelden, Homescreen-Icon neu anlegen
- **Rückweg:** Solange auf dem neuen System nichts geschrieben wurde, genügt es, die Weiterleitung zurückzunehmen.
  Danach würden neue Daten verloren gehen. Entscheidungsfenster daher bis vor das erste Tasting auf dem neuen System
- **Prüfpunkt:** Erstes echtes Tasting auf dem neuen System ohne Probleme

### Phase 7 – Aufräumen (nach 2–4 Wochen)
- Letzten Dump aus Supabase Cloud archivieren, Projekt pausieren und dann löschen. Alte Keys und den Personal Access
  Token widerrufen (offener Backlog-Punkt)
- Vercel: nur die Weiterleitung behalten, Builds abschalten („Ignored Build Step“)
- Doku und Konventionen final: CLAUDE.md, PRD, `docs/maintenance.md`, CHANGELOG, Backlog-Punkte
  (Ratenlimit, E2E-Sharding, Supabase Advisors) neu bewerten

## Risiken & offene Punkte
- ~~**`db:types` per `--db-url`**~~ Geklärt in Phase 4: `db:types` läuft über den postgres-meta-Container auf dem
  Server, ohne lokales Docker
- **Sitzungen nach dem Umzug:** Neuer JWT-Secret → alle melden sich einmal neu an (akzeptiert). Den alten Secret zu
  übernehmen, ginge nur bei Legacy-JWT-Keys und ist nicht geplant
- **Leistung bei Contabo** schwankt stärker als bei anderen Anbietern. Für ~10 Nutzer unkritisch, in Phase 4 messen
- **Einzelner Server = Single Point of Failure.** Abgefedert durch Backups mit getesteter Wiederherstellung und den
  Uptime-Monitor. Kein Hochverfügbarkeits-Ziel
- **Supabase-Updates** macht künftig der Nutzer: etwa vierteljährlich zuerst auf Staging, dann auf Produktion.
  Ablauf kommt ins Runbook
- **Mails:** GoTrue braucht für Produktion denselben Gmail-SMTP-Zugang wie die App. Gmail-Limits (~500/Tag) reichen

## Akzeptanzkriterien
- [x] Angenommen, jemand ruft `whizzky.melhar.de` auf, dann lädt die App mit gültigem HTTPS-Zertifikat, und alle
      Funktionen (Login, Bewertung mit Live-Sync, Ergebnisse, Fotos, Nachrichten, Feedback) funktionieren wie bisher
- [x] Angenommen, ein Mitglied hatte vor dem Umzug ein Konto, dann meldet es sich mit dem bisherigen Passwort an und
      sieht alle alten Tastings, Bewertungen, Notizen, Fotos und seine Sammlung
- [x] Angenommen, jemand öffnet den alten Link `tfg-app-self.vercel.app/...`, dann landet er auf derselben Seite unter
      der neuen Adresse
- [x] Angenommen, Code wird auf `main` gepusht, dann ist er ohne Handarbeit auf Staging. Bei einem Tag `v*` ist er
      auf Produktion
- [x] Angenommen, auf Staging wird eine Mail ausgelöst, dann landet sie in Mailpit und nie bei einer echten Adresse
- [x] `npm run test:rls` und `npm run test:e2e` laufen gegen Staging, nicht gegen Produktion
- [x] Von außen sind nur Port 22, 80 und 443 erreichbar. Postgres, Studio und Mailpit nur über SSH-Tunnel
- [x] Ein tägliches, verschlüsseltes Backup liegt extern, und eine Wiederherstellung wurde erfolgreich getestet
- [x] Bis zum Umschalten bleibt das bestehende Setup auf Vercel und Supabase Cloud unverändert nutzbar

## Umsetzung: Repo-Vorbereitung für Phase 1–3 (2026-12-04)

Gebaut, während der Nutzer Phase 0 erledigt. Auf einem Server noch nicht getestet.

- **App:** `next.config.ts` setzt `output: 'standalone'` nur bei `BUILD_STANDALONE=1` (lokal geprüft: Build läuft,
  `.next/standalone/server.js` entsteht). `Dockerfile` überarbeitet (Standalone, Healthcheck auf `/login`,
  `APP_COMMIT_SHA`). Feedback-Mails nehmen `APP_COMMIT_SHA`, wenn `VERCEL_GIT_COMMIT_SHA` fehlt.
- **`deploy/proxy/`:** Caddy für alle vier Subdomains. Für die API werden nur `/auth/v1`, `/rest/v1`,
  `/realtime/v1` und `/storage/v1` weitergereicht. Studio (`/`), `/pg/`, MCP und Functions bleiben unerreichbar.
- **`deploy/supabase/`:** Override-Dateien für Produktion und Staging zur offiziellen Compose-Datei, eingebunden
  per `COMPOSE_FILE`. Darin: eigene Projekt- und Containernamen, Ports nur auf 127.0.0.1, Gateway im Netz `edge`,
  Mail-Vorlagen. Auf Staging zusätzlich Mailpit, abgeschaltete Functions/Pooler und hohe Auth-Ratenlimits.
  Dazu `.env`-Vorlagen je Umgebung.
- **`deploy/app/`:** eine Compose-Datei für beide Umgebungen und `deploy.sh`. Das Skript prüft Umgebung und
  Image-Tag, wartet auf den Healthcheck und protokolliert. Es dient auch zum Zurückrollen.
- **`deploy/backup/`:** restic-Backup (pg_dump, Fotos, `.env`-Dateien) mit systemd-Timer um 03:30, Aufbewahrung
  7/4/6, sonntags `restic check`.
- **`deploy/server/bootstrap.sh`:** Phase 1 als Skript: Pakete, Swap, Docker, Nutzer `<admin>` und `deploy`, ufw,
  fail2ban, automatische Updates, SSH-Härtung (`00-whizzky.conf`, damit cloud-init-Einstellungen nicht gewinnen).
- **CI:** `.github/workflows/deploy.yml`. Ausrollen erst, wenn `STAGING_DEPLOY_ENABLED`/`PROD_DEPLOY_ENABLED` auf
  `true` stehen. Vorher läuft nur Lint + Unit-Tests.
- **Runbook:** `docs/production/vps-self-hosted.md` neu, mit Befehlen für Phase 0–3 und Backup-Einrichtung.
- Alte Entwürfe `docker-compose.app.yml` und `Caddyfile` im Wurzelverzeichnis entfernt.

**Abweichungen vom Plan**
- Supabase nutzt inzwischen **Envoy statt Kong** als Gateway (Service `api-gw`). Die Overrides sind darauf
  ausgelegt. Logflare/Vector sind im Standard-Stack nicht mehr enthalten, damit ist die Produktion von sich aus
  schlanker.
- Die Supabase-Stacks werden mit dem offiziellen `setup.sh` angelegt (erzeugt alle Secrets).
- Mail-Vorlagen liegen unter `deploy/supabase/templates/` statt `supabase/templates/`, damit auf dem Server ein
  einziger Ordner `deploy/` genügt.
- Die Mail-Vorlagen sind neu formuliert und müssen vor dem Umzug mit den gesicherten Dashboard-Vorlagen
  abgeglichen werden.

**Noch offen (Phase 4+):** `db:push`/`db:types` per `--db-url`, Umstellung von `.env.local` auf Staging,
Umzugsskripte (`migrate-storage.mjs`, `verify-migration.mjs`), Anpassung von CLAUDE.md/PRD/maintenance.md.

## Fortschritt auf dem Server

- **2026-12-04 Phase 0 ✅** Contabo-Server (77.216.194.26, IPv6 2a02:c207:3021:5334::1), DNS für alle vier Namen
  (A + AAAA), Auth-Vorlagen und -Einstellungen aus Supabase Cloud übernommen, SFTP-Benutzer auf dem Webspace
  (nur Passwort → Backup über rclone, Variante B).
- **2026-12-04 Phase 1 ✅** `bootstrap.sh` gelaufen (Admin `hermann`). Fund: Benutzername muss klein geschrieben
  sein → Prüfung im Skript ergänzt. Compose v5.8.1, IPv6 funktioniert, ufw aktiv.
- **2026-12-05 Phase 2 ✅** Produktion (12 Container) und Staging (11, ohne Functions/Pooler, mit Mailpit) mit
  Supabase `self-hosted/v0.8.6` gesund. Caddy hat Zertifikate für alle vier Namen, `/auth/v1/health` antwortet auf
  beiden APIs, die API-Wurzel liefert 404.
- **2026-12-05 Phase 3 ✅** GitHub-Action baut das Image und rollt per erzwungenem SSH-Befehl auf Staging aus,
  `staging.whizzky.melhar.de/login` erreichbar. Funde: `chgrp` auf `app.env` braucht `sudo`; GHCR verlangt einen
  klassischen Token (`read:packages`).
- **2026-12-05 Phase 4 vorbereitet:** `db:push`/`db:types` zeigen jetzt auf Staging (`scripts/db-push.mjs` über
  SSH-Tunnel, `scripts/db-types.mjs` über den postgres-meta-Container per SSH, ohne lokales Docker). Alte Wege als
  `db:push:cloud`/`db:types:cloud`. Wartungsskripte akzeptieren die neuen API-Adressen. Mailpit-SMTP per Tunnel
  für lokale App-Mails.
- **2026-12-05 Phase 4 (Tests) ✅** 31 Migrationen auf Staging fehlerfrei. Typen gegen Staging inhaltlich identisch
  (nur Format des neueren postgres-meta: `ComputedFields`, `Record<PropertyKey, never>`, `total_points` beim
  Schreiben `never`). `npm run test:rls`: **252/252 in einem Durchlauf**, kein Auth-Ratenlimit mehr. E2E gegen
  Staging grün (Chromium + Mobile Safari, `--workers=1`; 1 Wackler in PROJ-5 „Tastings-Tab“, im Retry grün).
  Funde:
  - E2E brauchen das Admin-Konto → `npm run db:seed` gehört zum Aufsetzen von Staging.
  - Staging-GoTrue verweigerte SMTP-Login zu Mailpit („unencrypted connection“) → Staging ohne SMTP-Anmeldung.
  - Abgeschnittener Anon-Key in der GitHub-Variable landete unbemerkt im Image → Login im Browser scheiterte am
    Gateway. Der Workflow prüft den Key jetzt vor dem Build gegen die API.
  - `db:types` braucht das Windows-OpenSSH (nur das kennt den ssh-agent) → im Skript fest eingestellt.
- **2026-12-07 Phase 4 (Handtests) ✅** Einladung, Passwort zurücksetzen, Nachricht, Feedback und Foto-Upload über
  Mailpit bzw. im Browser geprüft; Probeabend mit mehreren Handys (Live-Sync, Abschluss, Rangliste) ohne
  Auffälligkeiten. RAM: 3,1 von 7,8 GB belegt (beide Stacks, Staging-App), 4,7 GB verfügbar. Funde:
  - Route-Handler leiteten hinter dem Proxy auf `https://0.0.0.0:3000/…` um (Abmelden, Einladungslink), weil
    `request.url` die Container-Adresse enthält → neues `src/lib/app-url.ts` baut Ziele aus
    `NEXT_PUBLIC_SITE_URL` (nicht aus dem Host-Header). Die Middleware (`src/proxy.ts`) war nicht betroffen, sie
    antwortet mit relativen `Location`-Headern.
  - Das vermeintliche „`fehler=link`“ bei der Einladung war ein zweiter Klick auf den bereits eingelösten Link
    (GoTrue: `otp_expired`); der erste Klick war erfolgreich, nur die Weiterleitung kaputt. `auth/confirm`
    protokolliert Fehlschläge jetzt mit Grund.

- **2026-12-07 Phase 5 (Probeumzug) ✅** Produktions-App `v1.20.0-rc1` per Tag ausgerollt (App-Mails während der
  Probe nach Mailpit). Backup restic → rclone/SFTP auf den IONOS-Webspace, Timer 03:30, Wiederherstellung mit
  `restore-test.sh` in einen Wegwerf-Container getestet (Zeilen und Fotos stimmen). Schema per `db:push:prod`
  (31 Migrationen), Fingerabdruck Cloud ↔ Produktion identisch (495 Objekte). Daten mit
  `migrate-from-cloud.sh`: 37 Nutzer, 3 Tastings, 18 Whiskies, 88 Bewertungen …; 20/20 Fotos mit
  `migrate:storage`; `migrate:verify` ohne Abweichung. Rauchtest mit echtem Konto (Anmeldung mit bisherigem
  Passwort, Archiv, Rangliste, Fotos) ohne Fehler. Uptime Kuma (eigene Instanz) überwacht App und API. Funde:
  - `db:push:prod` hing unter Windows nach der eigenen Rückfrage → CLI läuft jetzt ohne Konsole mit `--yes`.
  - `.pgpass` im Container griff beim Supabase-Pooler nicht („password authentication failed“, obwohl das
    Passwort stimmte) → Zugang per `docker exec --env-file`.
  - Fingerabdruck zeigte Scheinunterschiede (`uid()` statt `auth.uid()`, abhängig vom Suchpfad des Benutzers) →
    Vergleich mit leerem `search_path`.
  - `auth.users.confirmed_at` und `auth.identities.email` sind im eigenen Auth-Server berechnete Spalten und
    werden nicht kopiert (kein Datenverlust).
  - Backup-Dienst ohne `HOME` → restic ohne Cache; behoben.
  - Offen bis Phase 6: Probedaten verwerfen („Produktion zurücksetzen“ im Runbook), beim Umschalten frischer Lauf.

- **2026-12-07 Phase 6 (Umschalten) ✅** Am selben Tag nach Ankündigung in der Runde: Produktion zurückgesetzt,
  `db:push:prod`, frischer Lauf von `migrate-from-cloud.sh` (37 Nutzer, 3 Tastings, 18 Whiskies, 88 Bewertungen),
  Fotos kopiert, `migrate:verify` ohne Abweichung, App-Mails auf Gmail. Push auf `main` (Vercel leitet per
  `vercel.json` mit 307 samt Pfad und Query auf `whizzky.melhar.de` um) und Tag `v1.20.0` (Produktion). Rauchtest
  mit echtem Konto inkl. Feedback-Mail über Gmail fehlerfrei. Von außen nur Port 22/80/443 offen (geprüft).

## Deployment
- **Version:** `v1.20.0`, live seit 2026-12-07 unter https://whizzky.melhar.de (eigener Server, Contabo).
- **Akzeptanzkriterien:** 9/9 erfüllt (Nachweise im Abschnitt „Fortschritt auf dem Server“).
- **Keine neue Migration**; das Schema kam per `db:push:prod` (31 Migrationen) in die neue Datenbank.
- **Rückweg** bis zum ersten Schreiben auf dem neuen System: `vercel.json` zurücknehmen. Danach nur mit
  Datenverlust; Supabase Cloud bleibt als Fallback 2–4 Wochen unverändert stehen.
- **Offen (Phase 7, nach 2–4 Wochen, im Backlog des Index):** Supabase Cloud archivieren und löschen, Keys und
  Personal Access Token widerrufen, Vercel-Builds abschalten, `cloud.env` auf dem Server löschen.

