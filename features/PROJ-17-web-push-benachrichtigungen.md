# PROJ-17: Web-Push-Benachrichtigungen

## Status: In Progress
**Created:** 2026-09-29
**Last Updated:** 2026-12-16

## Dependencies
- **Requires: PROJ-16 (Nachrichten an Teilnehmer)**: Eine neue Nachricht löst einen Push aus. Empfänger und
  Testkonten-Regeln kommen von dort.
- **Requires: PROJ-32 (Terminabstimmung)**: Einladung, „Termin steht“ und „Abgesagt“ lösen einen Push aus, mit denselben
  Empfängern wie die Mails.
- **Requires: PROJ-12 (App-Icon & Homescreen)**: Auf dem iPhone geht Web Push nur, wenn Whizzky auf dem Homescreen
  liegt. Das Web-App-Manifest ist vorhanden.
- **Beachtet: PROJ-3 (Teilnehmerverwaltung)**: Deaktivierte Mitglieder bekommen keine Pushes mehr.
- **Beachtet: PROJ-26 (Testkonten unsichtbar)**: Pushes gehen nur an die Empfänger, die auch die Mail bekommen.

## Kontext
Die Runde erfährt von neuen Nachrichten und Terminabstimmungen bisher nur per Mail. Die wird oft erst Stunden später
gelesen. Push-Benachrichtigungen bringen dieselben Anlässe direkt aufs Handy: antippen, und Whizzky öffnet die
passende Seite. Die Mail bleibt unverändert der verbindliche Kanal, Push kommt zusätzlich.

## User Stories
- Als **Mitglied** möchte ich Push-Benachrichtigungen auf meinem Handy einschalten, damit ich neue Nachrichten und
  Terminabstimmungen sofort mitbekomme.
- Als **Mitglied** möchte ich mit einem Testknopf prüfen, ob die Benachrichtigungen auf meinem Gerät ankommen.
- Als **Mitglied mit iPhone** möchte ich verständlich erklärt bekommen, was ich tun muss, wenn Push bei mir noch nicht
  geht (App auf den Homescreen legen).
- Als **Empfänger einer Nachricht** möchte ich nach dem Antippen der Benachrichtigung die ganze Nachricht in Whizzky
  lesen können, und Links darin sollen direkt zur richtigen Seite in der App führen.
- Als **eingeladenes Mitglied** möchte ich nach dem Antippen einer Benachrichtigung zur Terminabstimmung direkt auf der
  Abstimmung landen.
- Als **Mitglied** möchte ich Push pro Gerät ein- und ausschalten, zum Beispiel am Handy an und am Laptop aus.

## Out of Scope
- **Weitere Anlässe:** Noten für den Steward (PROJ-29), „Kenner der Woche“ (PROJ-22), Feedback an den Admin (PROJ-30),
  neue Neuigkeiten (PROJ-27), „Das Tasting hat begonnen“ und sonstige Ereignisse während eines Abends. Später leicht
  ergänzbar, wenn der Grundbau steht.
- **Push statt Mail.** Die Mail lässt sich nicht abschalten, auch nicht bei aktivem Push.
- **Feinauswahl pro Anlass** (z. B. nur Nachrichten, nur Termine).
- **Posteingang** mit einer Liste aller empfangenen Nachrichten. Es gibt nur die Leseseite für eine einzelne Nachricht
  als Ziel des Pushs.
- **Antworten in der App.** Geantwortet wird weiterhin per Mail (PROJ-16).
- **Zustellstatus oder Lesebestätigung.** Der Absender erfährt nicht, ob ein Push angekommen ist.
- **Andere Kanäle** wie ntfy, Telegram, WhatsApp oder SMS (siehe Decision Log).
- **Native App** (PRD-Non-Goal bleibt bestehen).
- **Admin-Übersicht**, wer Push eingeschaltet hat.
- **Links in Mails in der App öffnen.** Ein Link in der Mail öffnet wie bisher den Browser. Das Betriebssystem
  entscheidet, ob Homescreen-Apps Links übernehmen (siehe Edge Cases).

## Acceptance Criteria

**Format:** Angenommen [Vorbedingung] / Wenn [Aktion] / Dann [Ergebnis]

### Einschalten & Verwalten
- [ ] Angenommen ein aktives Mitglied öffnet sein Profil, dann gibt es dort einen Bereich „Benachrichtigungen“ mit dem
  Schalter „Push auf diesem Gerät“ und einem Satz, wofür Pushes kommen (neue Nachrichten, Terminabstimmungen).
- [ ] Angenommen Push ist auf dem Gerät aus, wenn das Mitglied den Schalter einschaltet, dann fragt das Gerät nach der
  Erlaubnis für Benachrichtigungen; nach „Erlauben“ steht der Schalter auf „an“ und bleibt es nach dem Neuladen.
- [ ] Angenommen das Mitglied lehnt die Erlaubnis ab oder hat sie früher abgelehnt, dann bleibt der Schalter „aus“
  und der Bereich erklärt kurz, wie man Benachrichtigungen für Whizzky in den Einstellungen des Geräts erlaubt.
- [ ] Angenommen Push ist an, wenn das Mitglied den Schalter ausschaltet, dann kommen auf diesem Gerät keine Pushes
  mehr, andere Geräte bleiben unberührt.
- [ ] Angenommen das Mitglied hat Push auf zwei Geräten eingeschaltet, wenn ein Anlass eintritt, dann kommt der Push
  auf beiden Geräten an.
- [ ] Angenommen Whizzky läuft auf einem iPhone im normalen Browser (nicht vom Homescreen), dann zeigt der Bereich
  statt eines wirkungslosen Schalters eine kurze Anleitung in zwei Sätzen, wie man Whizzky auf den Homescreen legt
  und von dort öffnet.
- [ ] Angenommen der Browser unterstützt Web Push gar nicht, dann zeigt der Bereich „Auf diesem Gerät nicht
  verfügbar“ und keinen Schalter.
- [ ] Angenommen Push ist an, wenn das Mitglied „Testbenachrichtigung senden“ tippt, dann kommt innerhalb weniger
  Sekunden ein Test-Push auf diesem Gerät an; antippen öffnet Whizzky.
- [ ] Angenommen die Verbindung bricht beim Ein- oder Ausschalten ab, dann erscheint eine Fehlermeldung, der Schalter
  zeigt den tatsächlichen Stand und die Seite bleibt bedienbar.

### Hinweis auf der Startseite
- [ ] Angenommen ein Mitglied hat Push auf dem aktuellen Gerät nicht eingeschaltet und das Gerät unterstützt Push (oder
  ist ein iPhone, das ihn nach dem Ablegen auf dem Homescreen unterstützen würde), dann zeigt die Startseite einen
  dezenten Hinweis „Neue Nachrichten und Termine direkt aufs Handy?“ mit einem Link zum Bereich „Benachrichtigungen“.
- [ ] Angenommen das Mitglied blendet den Hinweis aus, dann erscheint er auf diesem Gerät nicht wieder.
- [ ] Angenommen Push ist auf dem Gerät an, dann erscheint der Hinweis nicht.

### Anlässe & Inhalte
- [ ] Angenommen ein Mitglied hat Push eingeschaltet und ist Empfänger einer neuen Nachricht, dann kommt zusätzlich zur
  Mail ein Push mit dem Titel „Nachricht von <Absender>“ und den ersten rund 100 Zeichen der Nachricht als Text.
- [ ] Angenommen ein Mitglied mit Push wird zu einer Terminabstimmung eingeladen (beim Start oder nachträglich), dann
  kommt ein Push mit dem Titel „Tasting Anfrage“ und dem Text „<Name> plant „<Titel>“ – <n> Tage zur Wahl“.
- [ ] Angenommen ein Termin wird festgelegt, dann bekommen dieselben Personen wie bei der Mail einen Push mit dem Titel
  „Termin steht: <Titel>“ und dem Datum als Text (z. B. „Freitag, 15. Januar“).
- [ ] Angenommen eine Terminabstimmung wird abgebrochen, dann bekommen dieselben Personen wie bei der Mail einen Push
  mit dem Titel „Abgesagt: <Titel>“ und dem Text „<Name> hat die Abstimmung abgebrochen“.
- [ ] Angenommen ein Mitglied löst selbst einen Anlass aus (Nachricht senden, Abstimmung starten, festlegen,
  abbrechen), dann bekommt es dafür selbst keinen Push.
- [ ] Angenommen ein Anlass tritt ein, dann wird die Mail genauso verschickt wie bisher, unabhängig davon, ob Pushes
  ankommen.

### Antippen & Leseseite
- [ ] Angenommen ein Push zu einer Terminabstimmung wird angetippt, dann öffnet Whizzky die Abstimmung.
- [ ] Angenommen ein Push zu einer Nachricht wird angetippt, dann öffnet Whizzky die Leseseite dieser Nachricht mit
  Absender, Datum, vollständigem Text, Tasting-Bezug (falls vorhanden) und dem Hinweis „Antworten per Mail an
  <Absender>“.
- [ ] Angenommen der Text einer Nachricht enthält einen Link auf eine Whizzky-Seite (z. B. eine Terminabstimmung), wenn
  er auf der Leseseite angetippt wird, dann öffnet sich die Seite direkt in Whizzky, im selben Fenster.
- [ ] Angenommen der Text enthält einen Link auf eine andere Website, wenn er angetippt wird, dann öffnet er sich in
  einem neuen Tab bzw. im Browser.
- [ ] Angenommen das Mitglied ist beim Antippen nicht angemeldet, dann führt Whizzky über die Anmeldung zurück zur
  Zielseite.
- [ ] Angenommen jemand ist weder Absender noch Empfänger einer Nachricht, wenn er die Adresse der Leseseite aufruft,
  dann sieht er „nicht gefunden“ (auch der Admin; Nachrichten sind privat zwischen Absender und Empfängern).

### Geräte, Abmelden & Aufräumen
- [ ] Angenommen ein Mitglied meldet sich auf einem Gerät ab, dann bekommt dieses Gerät keine Pushes mehr; nach dem
  nächsten Anmelden steht der Schalter auf „aus“.
- [ ] Angenommen ein Mitglied wird deaktiviert, dann bekommt es keine Pushes mehr und seine Geräte-Anmeldungen werden
  entfernt.
- [ ] Angenommen eine Geräte-Anmeldung ist ungültig geworden (Erlaubnis entzogen, App vom Homescreen gelöscht, Gerät
  gewechselt), wenn der nächste Push daran scheitert, dann wird sie automatisch entfernt und im Profil steht auf dem
  Gerät wieder „aus“.
- [ ] Angenommen ein Push lässt sich nicht zustellen, dann merkt der Absender davon nichts; die Meldung „nicht
  erreicht“ gilt weiterhin nur für Mails.

### Rechte & Sicherheit
- [ ] Angenommen jemand ist nicht angemeldet oder deaktiviert, dann kann er weder Push einschalten noch einen
  Test-Push auslösen.
- [ ] Angenommen ein Testkonto löst einen Anlass aus, dann gehen Pushes nur an Testkonten (gleiche Empfänger wie die
  Mail).
- [ ] Angenommen ein Mitglied hat Push eingeschaltet, dann kann niemand sonst dessen Geräte-Anmeldungen lesen, ändern
  oder ihm direkt Pushes schicken; Pushes entstehen nur durch die genannten Anlässe und den eigenen Testknopf.
- [ ] Angenommen jemand tippt den Testknopf sehr oft, dann wird das begrenzt (z. B. wenige Test-Pushes pro Stunde) mit
  einer freundlichen Meldung.

### Neuigkeiten
- [ ] Angenommen PROJ-17 ist live, dann kündigt `/neuigkeiten` die Push-Benachrichtigungen kompakt und mit
  Whisky-Charme an, inklusive des Hinweises für iPhones (Homescreen).

## Edge Cases
- **iPhone ohne Homescreen:** kein Schalter, sondern die Anleitung. Wer Whizzky vom Homescreen öffnet, bekommt den
  Schalter. Ältere iOS-Versionen (vor 16.4) zeigen „Auf diesem Gerät nicht verfügbar“.
- **Homescreen-App und Browser auf demselben iPhone** zählen als zwei Geräte; Push wirkt nur dort, wo er eingeschaltet
  wurde.
- **Erlaubnis in den Geräte-Einstellungen entzogen:** Beim nächsten Öffnen des Profils zeigt der Schalter „aus“; die
  Anmeldung wird spätestens beim nächsten gescheiterten Push entfernt.
- **Gerät geteilt / verliehen:** Abmelden beendet Pushes auf dem Gerät, damit niemand die Nachrichten des Vorbesitzers
  sieht.
- **Nachricht ohne Text-Anfang (nur Link oder sehr kurz):** Der Push zeigt den Text, wie er ist; sehr lange Wörter oder
  Links werden nach rund 100 Zeichen mit „…“ abgeschnitten.
- **Viele Empfänger gleichzeitig:** Eine Nachricht an die ganze Runde verschickt die Pushes, ohne das Senden spürbar zu
  verzögern; einzelne Fehlschläge halten die anderen nicht auf.
- **Abstimmung oder Nachricht inzwischen gelöscht:** Antippen eines alten Pushs zeigt die bekannte „nicht
  gefunden“-Seite.
- **Ausgeladen nach dem Push:** Antippen der Einladung zeigt „nicht gefunden“, wie in PROJ-32.
- **Link in einer Mail:** öffnet den Browser, nicht die Homescreen-App. Das bestimmt das Betriebssystem. Wer dort
  angemeldet ist, landet direkt auf der Seite.
- **Link auf eine Whizzky-Seite mit anderer Schreibweise** (z. B. `http://`, ohne `www`, alte Vercel-Adresse): zählt
  als Whizzky-Link, wenn er auf die App-Adresse zeigt; die alte Vercel-Adresse leitet ohnehin weiter.
- **Push-Dienst des Herstellers nicht erreichbar:** Der Push geht verloren, die Mail kommt trotzdem; kein erneuter
  Versuch nötig.

## Technical Requirements (optional)
- Kein kostenpflichtiger Dienst und kein Drittanbieter-Konto; Versand vom bestehenden App-Server über den
  Web-Push-Standard.
- Security: nur angemeldete aktive Mitglieder; Geräte-Anmeldungen nur für die eigene Person lesbar und änderbar.
- Push-Versand darf Senden einer Nachricht oder Aktionen der Terminabstimmung nicht spürbar verlangsamen.
- Browser Support: Chromium + Mobile Safari (Playwright), mobile-first; real geprüft auf iPhone (Homescreen) und
  Android.

## Open Questions
- [ ] Wie verlässlich kommen Pushes auf den Handys der Runde im Alltag an (vor allem iPhone)? Nach dem Deploy mit 2–3
  Personen ausprobieren; bei Problemen ntfy als Plan B prüfen.
- [ ] Holt ein Antippen auf dem iPhone ein bereits offenes Whizzky (Homescreen) zuverlässig auf die Zielseite? In der
  QA auf einem echten Gerät prüfen; notfalls öffnet Whizzky die Zielseite neu.

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Anlässe nur dort, wo heute schon eine Mail rausgeht (Nachricht, Einladung / Termin steht / Abgesagt) | Erprobte, seltene, relevante Anlässe; Push als schneller Zweitkanal, keine Dauerbimmel. Weitere Anlässe später | 2026-12-16 |
| Push immer zusätzlich zur Mail | Web Push ist nicht garantiert (iPhone nur vom Homescreen, stille Abmeldung bei Gerätewechsel); die Mail bleibt verbindlich und nachlesbar | 2026-12-16 |
| Web Push statt ntfy, Telegram o. ä. | Kostenlos, läuft vom bestehenden Server, keine zweite App für die Runde, Antippen öffnet direkt die richtige Seite. ntfy braucht eine fremde App, Telegram nutzt die Runde nicht, WhatsApp kostet bzw. verletzt die Nutzungsbedingungen, Gotify nur Android | 2026-12-16 |
| Einschalten im Profil (Bereich „Benachrichtigungen“), pro Gerät, plus einmaliger Hinweis auf der Startseite | Bewusste Entscheidung des Mitglieds; Handy an, Laptop aus möglich; der Hinweis macht das Feature bekannt, ohne zu nerven | 2026-12-16 |
| Keine Feinauswahl pro Anlass | Bei so wenigen Anlässen wäre das Überbau | 2026-12-16 |
| iPhone ohne Homescreen: Anleitung statt Schalter | Ein Schalter, der nichts bewirkt, verwirrt | 2026-12-16 |
| Inhalte: Nachricht mit Absender + ca. 100 Zeichen Text; Einladung mit Titel „Tasting Anfrage“ | Auf einen Blick erkennen, worum es geht. Sperrbildschirm-Privatsphäre regelt das Handy selbst. Titel „Tasting Anfrage“ auf Wunsch des Nutzers | 2026-12-16 |
| Leseseite für eine einzelne Nachricht als Ziel des Pushs (kein Posteingang) | Ohne Ziel liefe der Tipp ins Leere; lange Nachrichten sind im Push abgeschnitten. Ein Posteingang wäre ein eigenes Feature | 2026-12-16 |
| Leseseite nur für Absender und Empfänger, auch nicht für den Admin | Nachrichten sind privat zwischen Absender und Empfängern | 2026-12-16 |
| Links in Nachrichten: Whizzky-Links in der App, fremde Links im neuen Tab | Wunsch des Nutzers: ein Link auf z. B. eine Terminabstimmung soll direkt in der App landen | 2026-12-16 |
| Testknopf mit Begrenzung | Sofortige Rückmeldung, ob es klappt; Begrenzung gegen Dauerfeuer | 2026-12-16 |
| Abmelden beendet Pushes auf dem Gerät; Deaktivierte bekommen keine | Geteilte Geräte; geschlossener Nutzerkreis | 2026-12-16 |
| Push-Fehlschläge unsichtbar für den Absender | Die Mail ist der verbindliche Kanal; ein zweiter Fehlerstatus würde verwirren | 2026-12-16 |

### Technical Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Web-Push-Standard mit eigenem VAPID-Schlüsselpaar, Paket `web-push` | Kostenlos, kein Anbieterkonto, gleich für Apple/Google/Mozilla; keine selbstgebaute Kryptografie | 2026-12-16 |
| Minimaler eigener Service Worker (`/sw.js`), kein PWA-Framework | Nur anzeigen + öffnen; kein Offline-Caching (PRD-Non-Goal), keine verzögerten Updates | 2026-12-16 |
| Tabelle für Geräte-Anmeldungen, Zustelladresse eindeutig, Schreiben nur über zwei RPCs (anmelden/abmelden) | Eigene Zeilen lesbar, fremde nie; geteiltes Gerät wechselt beim Einschalten zur neuen Person | 2026-12-16 |
| Versand liest Geräte-Anmeldungen mit dem Verwaltungszugang (Service Role), nur serverseitig | Zustelladressen gelangen nie in fremde Browser; Empfänger kommen nur aus geprüften RPC-Ergebnissen | 2026-12-16 |
| Versand nach der Antwort (`after`), parallel, mit Zeitgrenze, wirft nie | Senden und Abstimmen bleiben schnell; Push-Fehler beeinflussen Mail und Ergebnis nicht | 2026-12-16 |
| Tote Zustelladressen (404/410) beim Versand löschen; Trigger löscht bei Deaktivierung | Automatisches Aufräumen ohne Wartungsskript | 2026-12-16 |
| Abmelden über serverseitig lesbares Cookie mit der Zustelladresse | Funktioniert ohne JavaScript und beim erzwungenen Abmelden | 2026-12-16 |
| Öffentlicher VAPID-Schlüssel zur Laufzeit vom Server statt `NEXT_PUBLIC_` | Keine Änderung an GitHub Actions/Image; drei reine Server-Variablen pro Umgebung | 2026-12-16 |
| Ohne VAPID-Variablen: Push „nicht verfügbar“, Versand tut nichts | App läuft lokal und bei Fehlkonfiguration normal weiter | 2026-12-16 |
| Leseregel `messages` um Empfänger erweitert (Empfängerliste bleibt nur für den Absender, kein Admin-Zugriff) | Ziel der Leseseite; Empfänger kennen den Text ohnehin aus der Mail | 2026-12-16 |
| Test-Push-Limit 5/Stunde über Zähler-Tabelle + RPC (Muster PROJ-30), Fehlercode TS044 | Schutz gegen Dauerfeuer ohne Inhalte zu speichern | 2026-12-16 |
| Link-Erkennung als reine Funktion; Whizzky-Adressen (Prod, Staging, alte Vercel-Adresse) → App-interner Link | Unit-testbar; nie HTML einfügen (kein XSS) | 2026-12-16 |
| `/sw.js` an der Anmelde-Wache vorbei (`proxy.ts`) und ohne Cache | Service-Worker-Skripte dürfen nicht umgeleitet werden; Updates kommen sofort an | 2026-12-16 |
| Gleichartige Pushes einer Abstimmung ersetzen einander (gemeinsames Kennzeichen) | Kein Stapel veralteter Benachrichtigungen | 2026-12-16 |
| E2E mit simuliertem Push-Zugang und `PUSH_DRY_RUN=1`; echte Zustellung manuell auf iPhone/Android | Testbrowser empfangen keine echten Pushes | 2026-12-16 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)

### Überblick: wie ein Push entsteht
1. **Einschalten:** Das Handy erzeugt beim Erlauben eine persönliche „Zustelladresse“ beim Push-Dienst seines
   Herstellers (Apple, Google, Mozilla). Whizzky speichert diese Adresse zur Person.
2. **Anlass:** Wird eine Nachricht verschickt oder eine Abstimmung gestartet, festgelegt oder abgebrochen, ermittelt
   der Server wie bisher die Mail-Empfänger. Nach der Antwort an den Absender schickt er an alle gespeicherten
   Zustelladressen dieser Empfänger einen kurzen, verschlüsselten Push.
3. **Anzeige:** Auf dem Handy nimmt ein kleiner **Service Worker** den Push entgegen und zeigt die Benachrichtigung an.
   Antippen öffnet Whizzky auf der passenden Seite bzw. holt ein offenes Whizzky-Fenster nach vorn.

Für die Runde kostet das nichts: Die Push-Dienste der Hersteller sind frei, und gesendet wird vom bestehenden
App-Server. Der Server weist sich gegenüber diesen Diensten mit einem eigenen Schlüsselpaar aus (VAPID), damit nur
Whizzky an die gespeicherten Adressen senden kann.

### A) Komponenten-Struktur

```
Profil (/profil)                                   [bestehend]
+-- Bereich „Benachrichtigungen“                   [neu]
    +-- Zustand A: Schalter „Push auf diesem Gerät“ + Satz „wofür“
    |   +-- Knopf „Testbenachrichtigung senden“ (nur wenn an)
    +-- Zustand B: iPhone im Browser → Anleitung „Zum Home-Bildschirm“ (2 Sätze)
    +-- Zustand C: Erlaubnis abgelehnt → Hinweis auf die Geräte-Einstellungen
    +-- Zustand D: „Auf diesem Gerät nicht verfügbar“
+-- Abmelden-Knopf                                 [bestehend, ändert sich nicht sichtbar]

Startseite (/)                                     [bestehend]
+-- Hinweis-Karte „Neue Nachrichten und Termine direkt aufs Handy?“   [neu]
    +-- Link zum Bereich „Benachrichtigungen“ · Ausblenden (merkt sich das Gerät)

Leseseite einer Nachricht (/nachrichten/<id>)      [neu]
+-- Kopf: Absender, Datum, ggf. Tasting-Bezug
+-- Nachrichtentext mit klickbaren Links
|   +-- Whizzky-Links → öffnen in der App
|   +-- fremde Links → neuer Tab
+-- Hinweis „Antworten per Mail an <Absender>“
+-- „nicht gefunden“ für alle anderen (auch Admin)

Service Worker (unsichtbar, im Hintergrund des Handys)   [neu]
+-- Push empfangen → Benachrichtigung zeigen
+-- Benachrichtigung angetippt → Whizzky auf der Zielseite öffnen
```

Kein Offline-Modus: Der Service Worker speichert keine Seiten zwischen (PRD-Non-Goal), er ist nur für Pushes da.

### B) Datenmodell (Alltagssprache)

**Geräte-Anmeldungen für Push (neue Tabelle):** eine Zeile pro Gerät, auf dem jemand Push eingeschaltet hat.
- Zu welcher Person sie gehört
- Die Zustelladresse beim Push-Dienst (eindeutig, ein Gerät gehört immer genau einer Person) plus die zwei
  Schlüssel, mit denen der Inhalt für genau dieses Gerät verschlüsselt wird
- Eine grobe Gerätebezeichnung (z. B. „iPhone“, „Android“, „Chrome auf Windows“), nur zur Fehlersuche
- Angelegt am, zuletzt erfolgreich benutzt am

Regeln:
- Jede Person sieht nur ihre eigenen Geräte-Anmeldungen. Schreiben läuft nur über zwei abgesicherte Funktionen:
  „dieses Gerät anmelden“ und „dieses Gerät abmelden“.
- Meldet sich auf einem Gerät eine andere Person an und schaltet Push ein, wechselt die Geräte-Anmeldung zu ihr
  (geteiltes Gerät).
- Wird jemand deaktiviert, löscht die Datenbank seine Geräte-Anmeldungen sofort. Beim Löschen eines Kontos
  verschwinden sie mit.
- Scheitert ein Push mit „Adresse existiert nicht mehr“, löscht der Server die Zeile.

**Zähler für Test-Pushes (neue Tabelle, Muster aus PROJ-30):** wer wann einen Test-Push ausgelöst hat; höchstens
5 pro Stunde je Person. Neuer Fehlercode **TS044** („Bitte warte kurz mit der nächsten Testbenachrichtigung.“).

**Nachrichten lesen (Änderung an bestehender Regel, PROJ-16):** Bisher darf in der Datenbank nur der Absender eine
Nachricht lesen. Neu dürfen das auch die **Empfänger dieser Nachricht** (sie haben den Text ohnehin per Mail). Die
Empfängerliste selbst bleibt nur für den Absender sichtbar; der Admin bekommt keinen Sonderzugriff. Das ist eine
bewusste Änderung an einer Leseregel und wird im Backend-Schritt mit Integrationstests abgesichert.

**Gespeichert wird nicht:** der Inhalt der Pushes, ob einer angekommen ist, ob der Startseiten-Hinweis ausgeblendet
wurde (das merkt sich das Gerät selbst).

### C) Abläufe im Detail

**Einschalten:** Der Bereich prüft, was das Gerät kann (Push vorhanden? iPhone im Browser oder vom Homescreen?
Erlaubnis erteilt, abgelehnt oder offen?) und zeigt den passenden Zustand. Beim Einschalten: Service Worker
anmelden → Erlaubnis anfragen → Zustelladresse erzeugen → an Whizzky übergeben. Der Schalter steht auf „an“, wenn
das Gerät eine Zustelladresse hat **und** Whizzky sie dieser Person zuordnet.

**Abmelden:** Beim Einschalten merkt sich der Browser die Zustelladresse zusätzlich in einem nur für den Server
lesbaren Cookie. Die bestehende Abmelde-Route liest es und löscht die Geräte-Anmeldung, bevor sie die Sitzung
beendet. Das funktioniert ohne JavaScript und auch beim erzwungenen Abmelden (z. B. „Zugang deaktiviert“).

**Versand:** Ein gemeinsamer Baustein „Pushes an Personen schicken“ bekommt die Empfänger und den Inhalt, holt
deren Geräte-Anmeldungen (nur aktive Mitglieder) und schickt parallel, mit kurzer Zeitgrenze pro Gerät. Er wirft
nie einen Fehler nach außen. Aufgerufen wird er:
- beim Senden einer Nachricht, nachdem die Nachricht gespeichert ist (Ziel: Leseseite). Push geht nur an
  Empfänger, deren Mail rausging; genau die stehen auch in der Empfängerliste und dürfen die Leseseite öffnen.
- bei Start, Einladen, Festlegen und Abbrechen einer Terminabstimmung, an dieselben Empfänger wie die Mails
  (Ziel: die Abstimmung).
- beim Testknopf, nur an die Geräte der eigenen Person.

Der Versand passiert **nach** der Antwort an den Absender (Next.js `after`). Senden und Abstimmen werden also
nicht langsamer, auch wenn ein Push-Dienst hängt.

**Inhalte:** Titel und Text erzeugt eine kleine, unit-getestete Funktion (wie die Mailtexte aus PROJ-32), ebenso das
Kürzen auf rund 100 Zeichen. Gleichartige Pushes einer Abstimmung ersetzen einander auf dem Handy statt sich
zu stapeln (z. B. „Termin steht“ ersetzt die Einladung).

**Links auf der Leseseite:** Eine kleine, unit-getestete Funktion zerlegt den Text in normalen Text und Links. Links
auf die eigene App-Adresse (Produktion, Staging, alte Vercel-Adresse) werden zu App-internen Links auf denselben
Pfad. Alles andere wird ein externer Link im neuen Tab. Der Text wird nie als HTML eingefügt, also kein Einschleusen
von Code.

**Startseiten-Hinweis:** reine Anzeige im Browser. Er prüft dieselben Gerätefähigkeiten wie der Profilbereich und
merkt sich das Ausblenden auf dem Gerät.

### D) Tech-Entscheidungen (warum so)
- **Web-Push-Standard mit eigenem Schlüsselpaar (VAPID)** statt Firebase oder ähnlichem: kein Konto bei einem
  Anbieter, keine Kosten, funktioniert für Apple, Google und Mozilla gleich.
- **Bewährtes Paket `web-push`** für Verschlüsselung und Signatur. Die Kryptografie bauen wir nicht selbst nach.
- **Handgeschriebener, minimaler Service Worker** statt eines PWA-Frameworks: Er hat nur zwei Aufgaben (anzeigen,
  öffnen). Ein Framework brächte Offline-Caching mit, das wir laut PRD nicht wollen und das Updates verzögern kann.
- **Zustelladressen nur auf dem Server lesen:** Beim Versand liest der Server die Geräte-Anmeldungen der Empfänger
  mit dem Verwaltungszugang. Niemand bekommt fremde Zustelladressen in den Browser. Dafür wird der bisher nur für
  die Admin-Funktionen genutzte Verwaltungszugang an genau dieser einen Stelle eingesetzt. Die Empfänger stammen
  immer aus bereits geprüften Datenbank-Funktionen, nie aus einer Eingabe.
- **Öffentlicher Schlüssel zur Laufzeit statt fest im Image:** Die Seite bekommt ihn vom Server. So reichen drei
  neue Server-Variablen, ohne Änderung an GitHub Actions und ohne neue `NEXT_PUBLIC_`-Variable. Staging und
  Produktion bekommen je ein eigenes Schlüsselpaar.
- **Ohne Schlüssel kein Push:** Fehlen die Variablen (z. B. lokal), zeigt das Profil „Auf diesem Gerät nicht
  verfügbar“, und der Versand tut nichts. Die App läuft normal weiter.
- **Abmelden über ein Cookie** statt über JavaScript im Abmelde-Knopf: robust, auch bei erzwungenem Abmelden.
- **Service-Worker-Datei an der Anmeldung vorbei ausliefern:** Die Datei `/sw.js` muss ohne Umleitung zum Login
  erreichbar sein und darf nicht lange zwischengespeichert werden. Sie kommt in die Ausnahmen der „Wache“
  (`src/proxy.ts`) und bekommt einen „nicht cachen“-Header. Das ist eine bewusste, kleine Änderung an `proxy.ts`.
- **Tests:** Inhalte, Kürzen und Link-Erkennung als Unit-Tests. Rechte, Ummelden, Aufräumen bei Deaktivierung,
  Testlimit und die neue Leseregel als Integrationstests gegen Staging. Die Oberfläche (Zustände, Hinweis,
  Leseseite, Links) im E2E mit simuliertem Push-Zugang im Browser. Der Versand selbst läuft im E2E im Trockenlauf
  (`PUSH_DRY_RUN=1`, wie beim Feedback). Echte Zustellung prüfen wir von Hand auf iPhone und Android, weil
  Testbrowser keine echten Pushes empfangen.

### E) Abhängigkeiten (Pakete)
- `web-push`: Pushes nach dem Standard verschlüsseln, signieren und an den Push-Dienst schicken
- `@types/web-push` (nur Entwicklung): Typen dazu

### F) Neue Umgebungsvariablen (nur Server)
| Variable | Inhalt | Wo setzen |
|---|---|---|
| `VAPID_PUBLIC_KEY` | öffentlicher Schlüssel (darf in den Browser, kommt aber zur Laufzeit) | `.env.local`, `/opt/whizzky/staging/app.env`, `/opt/whizzky/prod/app.env` |
| `VAPID_PRIVATE_KEY` | privater Schlüssel, **geheim** | wie oben |
| `VAPID_SUBJECT` | Kontakt für die Push-Dienste, z. B. `https://whizzky.melhar.de` | wie oben |

Erzeugt werden die Schlüsselpaare einmalig mit einem Befehl des Pakets (je eins für Staging/lokal und Produktion).
Die Anleitung kommt im Backend-Schritt in `.env.local.example` und ins Runbook.

### G) Betroffene bestehende Teile
- Nachricht senden (PROJ-16) und die Aktionen der Terminabstimmung (PROJ-32): je ein zusätzlicher Push-Aufruf
- Abmelde-Route: löscht vorher die Geräte-Anmeldung
- Profilseite: neuer Bereich; Startseite: neuer Hinweis
- `src/proxy.ts`, `next.config.ts`: Ausnahme und Header für `/sw.js`
- Neuigkeiten-Seite: Ankündigung beim Deploy

## Backend-Implementierung

**Migration** `supabase/migrations/20261217120000_web_push.sql`
- Tabelle `push_subscriptions`:
  - Spalten: Person, `endpoint` (eindeutig, nur https), `p256dh`, `auth`, `device_label`, `created_at`,
    `last_used_at`
  - Lesen: RLS nur eigene Zeilen
  - Schreiben: Direktrechte entzogen; Kaskade beim Löschen des Kontos
- Tabelle `push_test_log`: reiner Zähler (Muster PROJ-30), für Mitglieder komplett gesperrt.
- RPC `save_push_subscription(endpoint, p256dh, auth, device_label)`:
  - nur aktives Mitglied (TS004), ungültige Werte → TS045
  - Upsert auf die Zustelladresse: Ein geteiltes Gerät wechselt zur aufrufenden Person.
- RPC `delete_push_subscription(endpoint)`: nur eigene Geräte. Auch Deaktivierte dürfen das, damit das Abmelden immer
  aufräumen kann.
- RPC `register_push_test()`: höchstens 5 pro Person und Stunde (TS044), mit Advisory-Lock.
- Trigger `profiles_push_cleanup_on_deactivate`: Wechselt `is_active` auf false, werden alle Geräte-Anmeldungen der
  Person gelöscht.
- Nachrichten:
  - Hilfsfunktion `is_message_recipient(message)` (aktiv + Empfänger) und neue Policy
    `messages_select_recipient`.
  - `message_recipients` bleibt nur für den Absender lesbar, der Admin bekommt keinen Sonderzugriff.

**Fehlercodes:** TS044 Test-Push-Limit, TS045 ungültige Geräte-Anmeldung (`src/lib/errors.ts`).

**App-Code**
- `src/lib/push-content.ts`:
  - Push-Inhalte: Nachricht, Einladung „Tasting Anfrage“, „Termin steht“, „Abgesagt“, Test
  - Kürzen auf 100 Zeichen
  - Gerätebezeichnung aus dem User-Agent
- `src/lib/message-links.ts`: zerlegt den Nachrichtentext in Text, App-interne Links (Produktion, Staging, alte
  Vercel-Adresse, `NEXT_PUBLIC_SITE_URL`) und externe Links. App-interne Pfade laufen über `safeInternalPath`.
- `src/lib/schemas/push.ts`: Zustelladresse (https, bis 2048 Zeichen), Schlüssel im base64url-Format.
- `src/lib/push/config.ts`:
  - VAPID-Variablen; ohne sie gilt „nicht verfügbar“
  - `PUSH_DRY_RUN`
  - Cookie-Name `whizzky_push_endpoint`
- `src/lib/push/send.ts` `sendPushToProfiles(ids, payload)`:
  - liest die Geräte aktiver Empfänger mit dem Verwaltungszugang
  - sendet parallel (TTL 24 h, Zeitgrenze 10 s)
  - löscht 404/410-Anmeldungen, setzt `last_used_at`
  - wirft nie, liefert die Zahl der Zustellungen
- `src/lib/actions/push.ts`:
  - `savePushSubscriptionAction`: setzt zusätzlich das httpOnly-Cookie mit der Zustelladresse
  - `deletePushSubscriptionAction`
  - `checkPushSubscriptionAction`: Schalterstellung
  - `sendTestPushAction`: Limit, dann Versand an die eigenen Geräte; Fehlermeldung, wenn nichts ankam
- Anbindung über `after()` von Next.js (Versand nach der Antwort):
  - `sendMessageAction`: nur an Empfänger mit geglückter Mail, Ziel `/nachrichten/<id>`
  - `mailRecipients` in `src/lib/actions/date-polls.ts`: Start, Einladen, Festlegen, Abbrechen an dieselben
    Empfänger wie die Mail
- Abmelde-Route `src/app/auth/abmelden/route.ts`: liest das Cookie, löscht die Geräte-Anmeldung vor `signOut` und
  entfernt das Cookie.
- Umgebung:
  - `.env.local.example` und `deploy/app/app.env.example`: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
    `VAPID_SUBJECT`
  - `playwright.config.ts`: `PUSH_DRY_RUN=1`
- Paket: `web-push` 4.0 (ESM, benannte Exporte), dazu `@types/web-push`.
- `src/lib/supabase/admin.ts`: Kommentar um die zweite vorgesehene Verwendung (Push-Versand) ergänzt.

**Tests**
- Unit:
  - `push-content.test.ts`, `message-links.test.ts`, `schemas/push.test.ts`: 23 neue Tests
  - gesamt 330/330
- Integration `src/lib/supabase/__tests__/push.integration.test.ts`:
  - Anmelden, Ummelden, TS045, anonym, kein Direktschreiben, Abmelden nur eigene
  - Trigger bei Deaktivierung, Kaskade, TS044
  - Leseregel Nachrichten: Empfänger ja, Liste nein, Außenstehende, Admin und Deaktivierte nein, kein Ändern

**Auf Staging eingespielt (2026-12-17)**
- Migration vom Nutzer per `npm run db:push` eingespielt; Typen per `npm run db:types` neu erzeugt.
- VAPID-Schlüsselpaar für lokal und Staging gesetzt (`.env.local`, `/opt/whizzky/staging/app.env`); der
  Staging-Container wurde per `deploy.sh` neu erzeugt.
- `npx tsc --noEmit` sauber, Lint sauber, Unit 330/330.
- Integration: `push` 18/18. Regression `messages`, `date-polls` und `test-accounts` zusammen 64/64. Ein
  PROJ-16-Test prüfte noch „Empfänger sieht die Nachricht nicht“ und wurde an die neue Leseregel angepasst.

**Abweichungen vom Tech Design**
- Die Gerätebezeichnung ermittelt der Server aus dem User-Agent, statt sie vom Browser zu übernehmen (verlässlicher,
  keine freie Eingabe).
- `/sw.js` samt Ausnahme in `src/proxy.ts` und Cache-Header kommen im Frontend-Schritt.

## Frontend-Implementierung

**Neue Dateien**
- `public/sw.js`: minimaler Service Worker.
  - `push` zeigt Titel, Text und Icon; das Kennzeichen (`tag`) ersetzt ältere Pushes derselben Abstimmung.
  - `notificationclick` holt ein offenes Whizzky-Fenster nach vorn und navigiert es zum Ziel, sonst öffnet es ein
    neues. Es öffnet nur Pfade der eigenen App.
  - Kein fetch-Handler, kein Caching.
- `src/lib/push-client.ts`:
  - Geräte-Erkennung `detectPushEnvironment`: `supported`, `ios-browser` (iPhone/iPad nicht vom Homescreen, auch
    das iPad, das sich als Mac ausgibt) oder `unsupported`
  - `base64UrlToBytes`, `currentSubscription`
  - `subscribeDevice`: meldet den Service Worker an; passt der Schlüssel einer vorhandenen Zustelladresse nicht mehr,
    wird sie ersetzt
  - Merker für den Startseiten-Hinweis
  - Unit-Test `push-client.test.ts` (6 Tests)
- `src/components/push/notification-settings.tsx`: Profil-Bereich „Benachrichtigungen“ (Anker
  `#benachrichtigungen`).
  - Zustände: prüfen, nicht verfügbar (auch ohne VAPID-Schlüssel), iPhone-Anleitung, blockiert, Schalter aus/an.
  - Testknopf nur bei „an“.
  - Die Erlaubnis wird direkt beim Tippen angefragt (iOS verlangt eine Nutzeraktion).
  - Alle Aktionen mit try/catch; bei Fehlern wird der tatsächliche Stand neu ermittelt.
- `src/components/push/push-hint-card.tsx`: Hinweis-Karte auf der Startseite mit Link zu
  `/profil#benachrichtigungen`.
  - Ausblenden merkt sich das Gerät (`localStorage`).
  - Unsichtbar ohne Schlüssel, bei fehlender Push-Fähigkeit, bei blockierter Erlaubnis und wenn Push schon an ist.
- Leseseite:
  - `src/app/(app)/nachrichten/[messageId]/page.tsx` + `not-found.tsx`
  - Absender, Datum, Tasting-Bezug, Text, Hinweis „Antworten per Mail an …“
  - Bei eigenen Nachrichten Titel „Deine Nachricht“, ohne Antwort-Hinweis
- `src/components/messages/message-body.tsx`: Text mit Links über `splitMessageLinks`. Whizzky-Links als Next-`Link`
  (in der App), fremde mit `target="_blank" rel="noopener noreferrer"`, nie HTML.
- `src/lib/queries/messages.ts` `getReadableMessage`: RLS entscheidet über die Sichtbarkeit, sonst `null` und damit
  „nicht gefunden“.

**Geänderte Dateien**
- `src/app/(app)/profil/page.tsx`: Bereich nach der Bilanz, Schlüssel per `vapidPublicKey()` zur Laufzeit.
- `src/app/(app)/page.tsx`: Hinweis-Karte unter den offenen Terminabstimmungen.
- `src/proxy.ts`: `sw.js` von der Anmelde-Wache ausgenommen.
- `next.config.ts`: `/sw.js` mit `Cache-Control: no-cache, no-store, must-revalidate`.

**Abweichungen vom Tech Design**
- Keine.
- Der Service Worker wird erst beim Einschalten angemeldet, nicht bei jedem Seitenaufruf. Wer Push nie einschaltet,
  bekommt also keinen.

**Nachbesserung nach Test des Nutzers auf dem iPhone (2026-12-17)**
- Fund: Der Tipp auf einen Push öffnete Whizzky meist nur dort, wo es zuletzt stand. Nur einmal kam die Leseseite,
  vermutlich als die App ganz geschlossen war.
- Ursache: WebKit setzt `WindowClient.navigate()` bei einer aus dem Hintergrund geholten Homescreen-App nicht
  zuverlässig um.
- Lösung:
  - Der Service Worker holt das Fenster nach vorn und schickt ihm das Ziel als Nachricht
    (`whizzky:navigate`); die App wechselt dann selbst die Seite.
  - Neue, unsichtbare Komponente `src/components/push/push-navigation-listener.tsx` im Layout des angemeldeten
    Bereichs. Sie nimmt nur Pfade der eigenen Adresse an (`pushTargetPath`, unit-getestet).
  - Lädt iOS die Seite beim Aufwecken neu, merkt sich der Service Worker das Ziel 60 Sekunden lang. Die App fragt
    beim Laden und beim Sichtbarwerden nach (`whizzky:pending?`).
  - Ist kein Fenster offen, öffnet der Service Worker wie bisher ein neues direkt mit dem Ziel.
  - Die Komponente stößt außerdem ein Update des Service Workers an, damit Geräte die neue Fassung schnell bekommen.
- Geprüft in Chromium mit nachgestellter Nachricht: Die Seite wechselt, fremde Ziele werden ignoriert. Die
  Bestätigung auf dem iPhone steht noch aus.
- **Zweiter Anlauf (gleicher Tag), nachdem der Nutzer gemeldet hat, dass es weiter hakt:**
  - Annahme: iOS beendet den Service Worker sofort nach dem Antippen (das im Speicher gemerkte Ziel ist weg) bzw.
    meldet die offene App nicht als Fenster.
  - Neu: Der Service Worker legt das Ziel vor allem anderen im Cache Storage ab (`whizzky-push` /
    `/__push-target`, mit Zeitstempel). Die App liest und löscht es beim Laden, bei `visibilitychange`, `pageshow`
    und `focus` selbst (`takeRememberedPushTarget`), Ziele älter als 2 Minuten verwirft sie.
  - Die Nachricht an ein offenes Fenster bleibt als zusätzlicher Weg; die Frage-Antwort-Runde mit dem Service
    Worker entfällt.
  - Geprüft in Chromium: Ziel bei Fokus, verworfenes altes Ziel, Nachricht mit fremdem Ziel ignoriert, Ziel nach
    Neuladen.

**Sichtprüfung (375 px, Chromium, Wegwerfkonten gegen Staging, simulierter Push-Zugang)**
- Geprüft und sauber:
  - Startseite mit Hinweis
  - Schalter aus und an, Testknopf mit Toast „Testbenachrichtigung ist unterwegs.“
  - Zustand „blockiert“ (echter Headless-Zustand)
  - iPhone-Anleitung (iPhone-UA)
  - Leseseite mit internem und externem Link, Satzzeichen hinter dem Link bleiben Text
- Beobachtung: Der Testknopf braucht lokal rund 3,4 s, wegen der Wege vom lokalen Rechner zur Staging-Datenbank.
- Typprüfung und Lint sauber, Unit-Tests grün.

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_
