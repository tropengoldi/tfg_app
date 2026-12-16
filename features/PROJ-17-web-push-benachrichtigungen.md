# PROJ-17: Web-Push-Benachrichtigungen

## Status: Planned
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

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)
_To be added by /architecture_

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_
