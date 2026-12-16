# PROJ-32: Terminabstimmung (Doodle-artig)

## Status: Deployed
**Created:** 2026-12-16
**Last Updated:** 2026-12-16

## Dependencies
- **Requires: PROJ-3 (Admin – Teilnehmerverwaltung)**: Der Kreis der aktiven Mitglieder bestimmt, wer eingeladen
  werden kann. Wird jemand deaktiviert, wirkt sich das auf laufende Abstimmungen aus.
- **Requires: PROJ-4 (Admin – Tasting-Events verwalten)**: Aus einem festgelegten Termin kann der Admin ein Tasting
  anlegen. Das vorhandene Anlegeformular wird dabei vorbefüllt.
- **Reuses: PROJ-16 (Nachrichten an Teilnehmer)**: Mailversand über das vorhandene SMTP und die Auswahl-Logik
  „aktive Mitglieder auswählen, alle vorausgewählt“.
- **Beachtet: PROJ-26 (Testkonten unsichtbar)**: Testkonten tauchen für normale Mitglieder nicht in der Auswahl auf.

## Kontext
Den nächsten Tasting-Termin sucht die Runde heute über WhatsApp. Das PRD nennt das als Schmerzpunkt des Admins:
Absprachen sind verstreut und nirgends verbindlich festgehalten. Künftig soll jedes aktive Mitglied in der App eine
Abstimmung über mehrere mögliche Tage starten können, so wie bei der klassischen Doodle-Terminfindung. Die
Eingeladenen kreuzen pro Tag „Ja“, „Wenn nötig“ oder „Nein“ an. Wer die Abstimmung gestartet hat, legt am Ende den
Termin fest. Der Admin kann daraus mit einem Knopf ein Tasting anlegen.

## User Stories
- Als **Mitglied** möchte ich eine Terminabstimmung mit mehreren möglichen Tagen starten und dazu gezielt Mitglieder
  einladen, damit wir den nächsten Abend nicht im Gruppenchat suchen müssen.
- Als **eingeladenes Mitglied** möchte ich pro Tag schnell „Ja“, „Wenn nötig“ oder „Nein“ angeben und das bis zum
  Abschluss ändern können.
- Als **eingeladenes Mitglied** möchte ich sehen, wer an welchem Tag kann und welcher Tag gerade vorne liegt.
- Als **Person, die die Abstimmung gestartet hat**, möchte ich vergessene Tage oder Personen nachtragen und am Ende
  den finalen Termin festlegen oder die Abstimmung abbrechen.
- Als **Mitglied** möchte ich per Mail erfahren, wenn ich zu einer Abstimmung eingeladen werde und wenn der Termin
  feststeht.
- Als **Admin** möchte ich aus einem festgelegten Termin direkt ein Tasting anlegen, ohne Datum und Teilnehmer
  abzutippen.
- Als **Admin** möchte ich jede Abstimmung festlegen, abbrechen, bearbeiten oder löschen können, falls die startende
  Person ausfällt.

## Out of Scope
- **Uhrzeiten in den Vorschlägen.** Abgestimmt wird nur über Tage. Tastings haben ohnehin nur ein Datum (PROJ-4).
- **Beschreibung und strukturierte Felder** (Ort, Gastgeber, Thema) an der Abstimmung. Die legt der Admin erst beim
  Anlegen des Tastings fest.
- **Automatisches Anlegen eines Tastings** beim Festlegen. Tastings legt weiterhin nur der Admin an (PROJ-4).
- **Automatisches Schließen** bei Fristablauf. Die Frist ist nur ein Hinweis.
- **Automatische Erinnerungs-Mails**, eine Mail pro abgegebener Stimme und Mails über Änderungen an einer laufenden
  Abstimmung. Erinnern geht über die normalen Nachrichten (PROJ-16).
- **Push-Benachrichtigungen** (→ PROJ-17).
- **Verdeckte Abstimmung.** Alle Eingeladenen sehen alle Namen und Antworten.
- **Einladung von Personen außerhalb der Runde** und Abstimmen ohne Anmeldung (PRD: geschlossener Nutzerkreis).
- **Eigener Eintrag in der unteren Navigation.**
- **Kalender-Export** (ICS) und Abgleich mit externen Kalendern.
- **Kommentare** an der Abstimmung oder an einzelnen Tagen.

## Acceptance Criteria

**Format:** Angenommen [Vorbedingung] / Wenn [Aktion] / Dann [Ergebnis]

### Einstieg & Übersicht
- [ ] Angenommen ein aktives Mitglied ist auf der Startseite, dann führt ein Link „Termine“ zur Seite der
  Terminabstimmungen, so dezent wie der Link zu den Nachrichten.
- [ ] Angenommen das Mitglied ist zu mindestens einer offenen Abstimmung eingeladen, dann zeigt die Startseite
  zusätzlich eine Karte „Offene Terminabstimmungen“ mit Titel und Link je Abstimmung. Hat es bei einer davon noch
  keinen offenen, zukünftigen Tag beantwortet, steht dort „Noch nicht abgestimmt“.
- [ ] Angenommen das Mitglied ist zu keiner offenen Abstimmung eingeladen, dann erscheint die Karte nicht.
- [ ] Angenommen ein Mitglied öffnet die Seite „Termine“, dann sieht es den Knopf „Neue Abstimmung“, darunter die
  offenen Abstimmungen, zu denen es eingeladen ist (oder die es gestartet hat), und darunter die abgeschlossenen und
  abgebrochenen. Abgeschlossene zeigen den finalen Termin.
- [ ] Angenommen es gibt noch keine Abstimmung, dann zeigt die Seite einen Leerzustand mit dem Hinweis, dass man
  mit „Neue Abstimmung“ starten kann.
- [ ] Angenommen ein Mitglied ist zu einer Abstimmung weder eingeladen noch hat es sie gestartet, dann sieht es sie
  weder in der Liste noch über die direkte Adresse (Hinweis „nicht gefunden“). Der Admin sieht alle Abstimmungen.
- [ ] Angenommen jemand ist nicht angemeldet und öffnet den Link aus einer Mail, dann wird er zur Anmeldung
  umgeleitet und landet danach auf der Abstimmung.

### Abstimmung starten
- [ ] Angenommen ein aktives Mitglied tippt „Neue Abstimmung“, dann sieht es ein Formular mit **Titel** (Pflicht,
  max. 80 Zeichen), optionaler **Frist** (Datum), **Tagen** und **Eingeladenen**.
  Alle aktiven Mitglieder sind vorausgewählt, einzelne lassen sich abwählen.
- [ ] Angenommen das Formular ist geöffnet, dann werden die Tage über einen **Date Picker** (Monatskalender)
  gewählt: Antippen eines Tages wählt ihn aus, erneutes Antippen hebt die Auswahl auf, Blättern zwischen Monaten ist
  möglich. Gewählte Tage sind im Kalender deutlich markiert und erscheinen zusätzlich chronologisch sortiert als Liste
  darunter (z. B. „Fr 16.01.“), jeweils einzeln entfernbar.
- [ ] Angenommen ein Smartphone mit 360–375 px Breite, dann passt der Kalender ohne horizontales Scrollen auf den
  Bildschirm, die Tage sind groß genug zum sicheren Antippen, und keine Tastatureingabe eines Datums ist nötig.
- [ ] Angenommen das Formular ist geöffnet, dann ist die startende Person nicht abwählbar bzw. automatisch dabei und
  stimmt selbst mit ab.
- [ ] Angenommen der Titel ist leer oder besteht nur aus Leerzeichen, wenn abgeschickt wird, dann erscheint eine
  Fehlermeldung am Feld und nichts wird angelegt.
- [ ] Angenommen kein Tag ist gewählt, wenn abgeschickt wird, dann erscheint eine Fehlermeldung. Tage vor heute sind
  im Kalender nicht wählbar.
- [ ] Angenommen 15 Tage sind gewählt, dann lässt sich kein weiterer Tag wählen, und ein Hinweis nennt die
  Obergrenze.
- [ ] Angenommen außer der startenden Person ist niemand ausgewählt, wenn abgeschickt wird, dann erscheint eine
  Fehlermeldung „Lade mindestens eine weitere Person ein“.
- [ ] Angenommen eine Frist vor heute wird eingegeben, dann erscheint eine Fehlermeldung.
- [ ] Angenommen das Formular ist gültig, wenn es abgeschickt wird, dann ist die Abstimmung angelegt und offen, die
  startende Person landet auf der Abstimmungsseite, und alle Eingeladenen außer ihr erhalten eine Mail.
- [ ] Angenommen die Einladungs-Mail kommt an, dann enthält sie den Namen der startenden Person, den Titel, die
  Anzahl der Tage, die Frist (falls gesetzt) und einen Link direkt zur Abstimmung.
- [ ] Angenommen der Mailversand an einzelne Empfänger scheitert, dann bleibt die Abstimmung trotzdem angelegt, und
  die startende Person sieht einen Hinweis, dass nicht alle Mails verschickt werden konnten.
- [ ] Angenommen der Knopf „Starten“ wird angetippt, dann ist er bis zur Antwort gesperrt. Doppeltes Antippen legt
  keine zweite Abstimmung an.

### Abstimmen
- [ ] Angenommen ein eingeladenes, aktives Mitglied öffnet eine offene Abstimmung, dann kann es für jeden
  zukünftigen Tag „Ja“, „Wenn nötig“ oder „Nein“ wählen. Ohne Wahl gilt „keine Angabe“, nicht „Nein“.
- [ ] Angenommen das Mitglied ändert seine Antworten und speichert, dann sind sie gespeichert und für alle
  Eingeladenen sichtbar. Bei einem Fehler bleibt die Eingabe erhalten, und eine Fehlermeldung erscheint.
- [ ] Angenommen die Abstimmung ist abgeschlossen oder abgebrochen, dann lassen sich keine Antworten mehr abgeben
  oder ändern, auch nicht über einen direkten Aufruf.
- [ ] Angenommen ein Tag liegt inzwischen in der Vergangenheit, dann wird er ausgegraut angezeigt, und es lässt sich
  keine Antwort mehr dafür abgeben.
- [ ] Angenommen nach der eigenen Antwort ist ein Tag neu hinzugekommen, dann ist er bis zur eigenen Antwort als
  „Neu – noch offen“ markiert.
- [ ] Angenommen ein Mitglied ist nicht eingeladen (auch der Admin nicht), dann kann es nicht abstimmen.

### Ergebnis-Anzeige
- [ ] Angenommen ein eingeladenes Mitglied öffnet die Abstimmung, dann sieht es pro Tag die Summen „Ja“ und
  „Wenn nötig“ sowie, aufklappbar, welche Person was geantwortet hat oder keine Angabe gemacht hat.
- [ ] Angenommen mehrere zukünftige Tage haben Antworten, dann ist der beste Tag hervorgehoben: die meisten „Ja“,
  bei Gleichstand die meisten „Ja + Wenn nötig“. Bei vollständigem Gleichstand sind alle gleichauf liegenden Tage
  hervorgehoben.
- [ ] Angenommen die Abstimmung ist offen, dann steht ein Fortschritt „X von Y haben abgestimmt“ (abgestimmt =
  mindestens ein Tag beantwortet).
- [ ] Angenommen eine Frist ist gesetzt, dann wird sie angezeigt. Ist sie überschritten, steht „Frist abgelaufen“,
  ohne dass die Abstimmung schließt.
- [ ] Angenommen ein eingeladenes Mitglied wurde deaktiviert, dann bleiben seine Antworten mit dem Vermerk „inaktiv“
  sichtbar. Es zählt nicht mehr zum Fortschritt „X von Y“.
- [ ] Die Ansicht ist auf 360–375 px Breite ohne horizontales Scrollen bedienbar, auch mit 15 Tagen und 10
  Eingeladenen.

### Bearbeiten (startende Person oder Admin, nur solange offen)
- [ ] Angenommen die Abstimmung ist offen, wenn die startende Person oder der Admin „Bearbeiten“ wählt, dann lassen
  sich Titel und Frist ändern, Tage hinzufügen und entfernen sowie Mitglieder ein- und ausladen. Für alle anderen
  ist „Bearbeiten“ nicht sichtbar und serverseitig gesperrt.
- [ ] Angenommen Tage werden hinzugefügt, dann geschieht das über denselben Date Picker wie beim Start; bereits
  vorhandene Tage sind darin markiert. Es gilt weiterhin die Obergrenze von 15 Tagen, keine Doppelungen und
  keine Tage vor heute.
- [ ] Angenommen ein Tag mit Antworten soll entfernt werden, dann erscheint vorher ein Bestätigungsdialog, der sagt,
  dass die Antworten zu diesem Tag verloren gehen.
- [ ] Angenommen es ist nur noch ein Tag übrig, dann lässt er sich nicht entfernen.
- [ ] Angenommen ein Mitglied wird nachträglich eingeladen, dann erhält nur dieses Mitglied die Einladungs-Mail.
- [ ] Angenommen ein Mitglied wird ausgeladen, dann werden seine Antworten gelöscht, es sieht die Abstimmung nicht
  mehr und bekommt keine Mail. Die startende Person kann sich nicht selbst ausladen.
- [ ] Angenommen Titel, Frist oder Tage werden geändert, dann bekommen die bisherigen Eingeladenen keine Mail.
- [ ] Angenommen alle Tage liegen in der Vergangenheit und die Abstimmung ist offen, dann sieht die startende Person
  (und der Admin) den Hinweis „Alle Tage liegen in der Vergangenheit – neue Tage hinzufügen oder abbrechen“.

### Termin festlegen
- [ ] Angenommen die Abstimmung ist offen, wenn die startende Person oder der Admin „Termin festlegen“ wählt, dann
  kann sie einen der zukünftigen Tage auswählen. Der beste Tag ist vorausgewählt, aber jeder zukünftige Tag ist
  wählbar.
- [ ] Angenommen ein Tag liegt in der Vergangenheit, dann kann er nicht als Termin festgelegt werden.
- [ ] Angenommen der Termin wird bestätigt, dann ist die Abstimmung abgeschlossen, der Termin steht oben deutlich
  sichtbar, und niemand kann mehr abstimmen oder bearbeiten.
- [ ] Angenommen der Termin ist festgelegt, dann erhalten alle aktiven Eingeladenen eine Mail mit Titel und Termin
  sowie einen Link. Der Admin erhält dieselbe Mail auch dann, wenn er nicht eingeladen war.
- [ ] Angenommen zwei Personen (startende Person und Admin) legen gleichzeitig fest oder brechen gleichzeitig ab,
  dann gewinnt die erste Aktion. Die zweite erhält die Meldung, dass die Abstimmung bereits abgeschlossen ist.

### Tasting daraus anlegen (Admin)
- [ ] Angenommen eine Abstimmung ist abgeschlossen, wenn der Admin sie öffnet, dann sieht er den Knopf „Tasting
  anlegen“. Andere Mitglieder sehen ihn nicht.
- [ ] Angenommen der Admin tippt „Tasting anlegen“, dann öffnet sich das bestehende Anlegeformular (PROJ-4),
  vorbefüllt mit dem festgelegten Datum und als Teilnehmer mit allen aktiven Eingeladenen, die an diesem Tag „Ja“
  oder „Wenn nötig“ geantwortet haben. Alles lässt sich vor dem Speichern ändern.
- [ ] Angenommen der Admin hat aus einer Abstimmung bereits ein Tasting angelegt, dann bleibt der Knopf verfügbar
  (kein Sperren, keine Verknüpfung nötig).

### Abbrechen & Löschen
- [ ] Angenommen die Abstimmung ist offen, wenn die startende Person oder der Admin „Abbrechen“ wählt und bestätigt,
  dann ist sie als „abgebrochen“ markiert, es kann nicht mehr abgestimmt werden, und alle aktiven Eingeladenen
  erhalten eine kurze Mail.
- [ ] Angenommen die Abstimmung ist abgeschlossen oder abgebrochen, wenn die startende Person oder der Admin
  „Löschen“ wählt und bestätigt, dann verschwindet sie samt aller Antworten. Es gibt keine Mail.
- [ ] Angenommen die Abstimmung ist offen, dann gibt es kein „Löschen“, nur „Abbrechen“.

### Rechte & Sicherheit
- [ ] Angenommen ein deaktiviertes Mitglied ruft eine Abstimmung oder eine Aktion auf, dann wird es wie überall
  abgewiesen. Es kann keine Abstimmung starten, nicht abstimmen und erhält keine Mails.
- [ ] Angenommen die startende Person wurde deaktiviert, dann bleibt die Abstimmung bestehen, und der Admin kann sie
  festlegen, bearbeiten oder abbrechen.
- [ ] Angenommen ein normales Mitglied wählt Eingeladene aus, dann tauchen Testkonten nicht in der Auswahl auf
  (PROJ-26).
- [ ] Alle Regeln (wer sieht, wer abstimmt, wer bearbeitet und festlegt, offen/abgeschlossen, Obergrenzen) werden
  serverseitig in der Datenbank durchgesetzt, nicht nur in der Oberfläche.

### Neuigkeiten
- [ ] Angenommen das Feature ist live, dann kündigt `/neuigkeiten` die Terminabstimmung kompakt und mit Whisky-Charme
  an.

## Edge Cases
- **Alle Tage vergangen, Abstimmung offen:** Es gibt keine abstimmbaren und keine festlegbaren Tage mehr. Die
  startende Person und der Admin sehen einen Hinweis und können Tage nachtragen oder abbrechen.
- **Gleichstand beim besten Tag:** Alle gleichauf liegenden Tage sind hervorgehoben. Die startende Person
  entscheidet beim Festlegen.
- **Niemand hat abgestimmt:** Es ist kein Tag hervorgehoben. Festlegen ist trotzdem möglich, aber ohne Vorauswahl.
- **Tag mit Antworten wird entfernt:** Die Antworten zu diesem Tag gehen nach Bestätigung verloren. Antworten zu
  anderen Tagen bleiben erhalten.
- **Ausgeladene Person hat die Seite noch offen:** Beim Speichern erhält sie eine Meldung, dass sie nicht (mehr)
  eingeladen ist. Nichts wird gespeichert.
- **Abstimmung wird während des Abstimmens festgelegt oder abgebrochen:** Speichern scheitert mit der Meldung „Die
  Abstimmung ist bereits abgeschlossen“. Die Seite zeigt nach dem Neuladen den Endzustand.
- **Gleichzeitiges Festlegen oder Abbrechen durch startende Person und Admin:** Die erste Aktion gewinnt.
- **Eingeladenes Mitglied wird deaktiviert:** Seine Antworten bleiben sichtbar (Vermerk „inaktiv“), es zählt nicht
  mehr zum Fortschritt und erhält keine Mails. Bei „Tasting anlegen“ wird es nicht vorbefüllt.
- **Startende Person wird deaktiviert:** Die Abstimmung bleibt, der Admin übernimmt das Festlegen und Abbrechen.
- **Admin ist nicht eingeladen:** Er sieht und verwaltet die Abstimmung, stimmt aber nicht mit ab. Er zählt nicht zum
  Fortschritt und bekommt die Festlegungs-Mail trotzdem.
- **Netzwerkfehler beim Speichern oder Starten:** Es erscheint eine Fehlermeldung, die Eingabe bleibt erhalten, die
  Seite wird nicht ersetzt.
- **Frist liegt nach allen vorgeschlagenen Tagen oder ist abgelaufen:** Das ist erlaubt bzw. wird nur angezeigt, die
  Abstimmung bleibt offen.
- **Festgelegter Termin kollidiert mit einem bestehenden Tasting:** Es gibt keine Prüfung. Das Anlegen läuft über das
  normale Formular (PROJ-4) mit dessen Regeln.

## Technical Requirements (optional)
- Security: nur angemeldete, aktive Mitglieder; Sicht- und Schreibrechte in der Datenbank erzwungen (RLS/RPCs)
- Mails über das vorhandene SMTP (PROJ-16); Mailfehler blockieren die Aktion nicht
- Mobile-first: 360–375 px ohne horizontales Scrollen, große Bedienelemente; Lade-, Fehler- und Leerzustände
- Browser Support: Chromium + Mobile Safari (Playwright)

## Open Questions
- [x] Soll die Abstimmungsseite live aktualisieren, wenn andere abstimmen (Realtime wie beim Tasting), oder reicht
  der Stand beim Öffnen/Neuladen? **Geklärt in `/architecture` (2026-12-16):** kein Realtime. Die Seite zeigt den
  Stand beim Öffnen und nach jeder eigenen Aktion (siehe Technical Decisions).
- [x] **Text der Einladungsmail überarbeiten** (Wunsch des Nutzers, 2026-12-16): Der aktuelle Text in
  `src/lib/date-poll-mail.ts` gefällt noch nicht ganz. Bei Gelegenheit gemeinsam neu formulieren, spätestens vor
  dem Deploy. Die Unit-Tests in `date-poll-mail.test.ts` mitziehen. **Geklärt (2026-12-16):** persönliche
  Anrede mit Vornamen (erstes Wort des Anzeigenamens), die Tage stehen als Liste in der Einladung (bei späteren
  Einladungen nur noch nicht vergangene), Betreff „Wann passt's dir? <Titel>“, Ton mit etwas Whisky-Witz. „Termin
  steht“ und „Abgesagt“ wurden im selben Stil angepasst. Jede Mail wird dafür pro Empfänger erzeugt.

## Decision Log

### Product Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Ergebnis festhalten + Knopf „Tasting anlegen“ (vorbefüllt) für den Admin, kein automatisches Tasting | Nur der Admin legt Tastings an (PROJ-4). Das Rechtemodell bleibt, und trotzdem entfällt das Abtippen. | 2026-12-16 |
| Startende Person wählt Eingeladene aus aktiven Mitgliedern, alle vorausgewählt | Im Normalfall so bequem wie „alle“, erlaubt aber Sondertreffen und einen sauberen Fortschritt „X von Y“. Gleiche Logik wie PROJ-16. | 2026-12-16 |
| Nur Tage, keine Uhrzeiten | Die Uhrzeit ist bei der Runde praktisch immer gleich. Tastings haben ohnehin nur ein Datum. Hält die Bedienung schnell. | 2026-12-16 |
| Tage werden über einen Date Picker (Monatskalender, Mehrfachauswahl per Antippen) gewählt, nicht per Texteingabe | Wunsch des Nutzers: auf dem Handy die schnellste und fehlerärmste Eingabe; gleiche Bedienung wie das Datumsfeld beim Anlegen eines Tastings (PROJ-4). | 2026-12-16 |
| Max. 15 Tage, keine Tage in der Vergangenheit | Mobil überschaubar und reicht für zwei bis drei Wochen voller Abende. | 2026-12-16 |
| Antworten Ja / Wenn nötig / Nein, ohne Wahl = keine Angabe | „Wenn nötig“ zeigt bei knappen Terminen, wo ein Kompromiss für alle möglich ist. | 2026-12-16 |
| Bester Tag: meiste „Ja“, bei Gleichstand meiste „Ja + Wenn nötig“ | Einfach nachvollziehbar, entspricht dem Doodle-Verständnis. | 2026-12-16 |
| Antworten offen mit Namen sichtbar | Freundesrunde; zu sehen, *wer* nicht kann, hilft beim Planen. Eine Blindheit wie beim Tasting ist nicht nötig. | 2026-12-16 |
| Festlegen, Abbrechen, Bearbeiten: startende Person und Admin | Der Admin springt ein, wenn die startende Person ausfällt oder deaktiviert wird. | 2026-12-16 |
| Frist nur als Hinweis, kein automatisches Schließen | Sonst würde bei Gleichstand oder wenigen Antworten die Maschine entscheiden. | 2026-12-16 |
| Mails bei Start (an neu Eingeladene), Festlegen (inkl. Admin) und Abbrechen; keine Erinnerungen, keine Änderungs-Mails | Die App wird meist nur am Tasting-Abend geöffnet, die wichtigen Momente brauchen also eine Mail. Mehr wäre Spam. | 2026-12-16 |
| Mehrere offene Abstimmungen gleichzeitig erlaubt | Kein Grund für eine Sperre wie beim aktiven Tasting, z. B. reguläres Tasting plus Sondertreffen. | 2026-12-16 |
| Eigene Seite „Termine“ über Startseiten-Link und -Karte, kein Eintrag in der unteren Navigation | Die Leiste bleibt für den Tasting-Abend schlank. Die Karte erscheint nur, wenn es etwas zu tun gibt. | 2026-12-16 |
| Bearbeiten laufender Abstimmungen (Titel, Frist, Tage, Eingeladene) | Vergessene Tage oder Personen sind der Normalfall. Entfernen von Tagen nur mit Bestätigung. | 2026-12-16 |
| Keine Beschreibung, keine Felder für Ort, Gastgeber, Thema | Wunsch des Nutzers. Diese Angaben entstehen beim Anlegen des Tastings. | 2026-12-16 |
| Vorbefüllung: Datum + aktive Eingeladene mit „Ja“/„Wenn nötig“ am Termin | Das sind die Personen, die am Termin realistisch dabei sind. Der Admin kann anpassen. | 2026-12-16 |
| Vergangene Tage ausgegraut, nicht abstimmbar und nicht festlegbar | Ein Termin in der Vergangenheit ergibt keinen Sinn. | 2026-12-16 |
| Deaktivierte Mitglieder: Antworten bleiben sichtbar („inaktiv“), keine Mails, kein Fortschritt | Die Historie bleibt ehrlich, aber Inaktive verfälschen den Fortschritt nicht. | 2026-12-16 |
| Löschen nur bei abgeschlossenen/abgebrochenen Abstimmungen; offene erst abbrechen | So erfahren Eingeladene immer per Mail, dass eine Abstimmung nicht mehr läuft. | 2026-12-16 |
| Admin sieht alle Abstimmungen, stimmt aber nur ab, wenn er eingeladen ist | Ergibt sich aus seinem Recht zum Festlegen, Abbrechen und Bearbeiten, ohne die Auswahl der startenden Person zu unterlaufen. | 2026-12-16 |
| „Tasting anlegen“ gehört zu diesem Feature, obwohl es eine Admin-Funktion ist | Es ist nur ein Knopf auf der Abstimmungsseite, der das bestehende Formular (PROJ-4) vorbefüllt. Eigenständig nicht sinnvoll testbar. | 2026-12-16 |

### Technical Decisions
| Decision | Rationale | Date |
|----------|-----------|------|
| Speicherung in der Datenbank (vier neue Tabellen), RLS an | Mehrere Personen auf verschiedenen Geräten arbeiten an derselben Abstimmung. Gleiches Muster wie alle bisherigen Features. | 2026-12-16 |
| Lesen direkt mit RLS-Policies, Schreiben nur über SECURITY-DEFINER-RPCs (Direktrechte entzogen) | Projektkonvention. Rechte (startende Person/Admin/eingeladen) und Zustand (offen, Tag nicht vergangen, max. 15 Tage) werden an einer Stelle in der Datenbank geprüft. | 2026-12-16 |
| Antworten werden pro Person in einem Rutsch gespeichert („Speichern“), nicht pro Antippen | Ein Server-Aufruf statt bis zu 15. Bei Fehlern bleibt die Eingabe im Formular erhalten (AC). | 2026-12-16 |
| Kein Realtime auf der Abstimmungsseite; Stand beim Öffnen und nach jeder eigenen Aktion | Eine Terminabstimmung läuft über Tage, nicht über Sekunden. Realtime brächte zusätzliche Abo-Logik und Fehlerfälle ohne spürbaren Nutzen. Schließt die Open Question aus `/write-spec`. | 2026-12-16 |
| „Heute“ und „vergangen“ nach deutscher Zeit (Europe/Berlin), in der Datenbank wie in der Oberfläche | Sonst wäre ein Tag kurz nach Mitternacht je nach Server-Zeitzone noch abstimmbar oder schon gesperrt. | 2026-12-16 |
| Erst speichern, dann Mails; Mailfehler machen die Aktion nicht rückgängig | Anders als bei Nachrichten (PROJ-16) ist die Abstimmung selbst das Ergebnis, die Mail nur der Hinweis darauf. Fehlgeschlagene Empfänger werden der startenden Person angezeigt (AC). | 2026-12-16 |
| Mail-Adressen der Empfänger liefert die jeweilige RPC zurück (nur aktive Eingeladene, bei Festlegen zusätzlich der Admin) | Die App kommt nie selbst an fremde Adressen. Gleiches Muster wie `resolve_message_recipients` (PROJ-16). Nach dem Mailversand wird für weitere DB-Aufrufe ein frischer Supabase-Client erzeugt (bekannter Nodemailer-Effekt aus PROJ-16). | 2026-12-16 |
| Gleichzeitiges Festlegen/Abbrechen: Zustandswechsel nur von „offen“ aus, der zweite Aufruf erhält einen eigenen Fehlercode | Erste Aktion gewinnt, wie in der Spec gefordert. Kein Sperren in der Oberfläche nötig. | 2026-12-16 |
| Bester Tag und Fortschritt werden beim Lesen berechnet, nicht gespeichert | Reine, unit-testbare Logik in `src/lib/` (wie Punkte und Ranglisten). Keine Gefahr veralteter Summen. | 2026-12-16 |
| „Tasting anlegen“ öffnet das bestehende Admin-Formular mit Verweis auf die Abstimmung in der Adresse; die Seite liest Datum und Zusagen serverseitig und befüllt vor | Keine Änderung an Formular oder Speichern von Tastings (PROJ-4), keine Verknüpfung in der Datenbank nötig. | 2026-12-16 |
| Date Picker = vorhandener shadcn-Kalender im Mehrfachauswahl-Modus, keine neue Bibliothek | `react-day-picker` ist schon installiert und wird für das Tasting-Datum genutzt. Gleiche Optik, gleiche Bedienung. | 2026-12-16 |
| Empfängerauswahl = vorhandener `ParticipantPicker` (startende Person gesperrt) | Gleiche Bedienung wie beim Anlegen eines Tastings, kein Neubau. | 2026-12-16 |
| Testkonten: gleiche Sichtbarkeitsregel wie überall (PROJ-26); eine von einem Testkonto gestartete Abstimmung kann nur Testkonten einladen | Normale Mitglieder sehen weder Testkonten noch Test-Abstimmungen. E2E-Tests stören die echte Runde nicht und schicken ihr keine Mails. | 2026-12-16 |
| Neue Fehlercodes ab TS030 (z. B. „Abstimmung bereits abgeschlossen“, „nicht eingeladen“, „Tag liegt in der Vergangenheit“, „höchstens 15 Tage“) | Projektkonvention: Klasse TS, deutscher Text in der Exception und in `src/lib/errors.ts`. | 2026-12-16 |

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)

**Kurz gesagt:** Ein neuer Bereich „Termine“ mit vier Seiten, vier neuen Tabellen und einer Handvoll
Datenbank-Funktionen für alle Änderungen. Fast alle Bausteine gibt es schon: Kalender, Empfängerauswahl, Mailversand,
Testkonten-Regeln, Admin-Formular für Tastings. Es braucht keine neue Bibliothek und kein Realtime.

### A) Seiten & Komponenten

```
Startseite (bestehend)
+-- Karte „Offene Terminabstimmungen“         nur wenn eingeladen zu ≥ 1 offenen
|   +-- je Abstimmung: Titel, ggf. „Noch nicht abgestimmt“, Link
+-- dezenter Link „Termine“                     neben Nachrichten/Neuigkeiten

/termine                                        Übersicht
+-- Knopf „Neue Abstimmung“
+-- Abschnitt „Offen“        (Karten: Titel, Frist, „X von Y“, eigener Status)
+-- Abschnitt „Abgeschlossen & abgebrochen“ (Karten: Titel, finaler Termin bzw. „abgebrochen“)
+-- Leerzustand

/termine/neu                                    Abstimmung starten
+-- Abstimmungs-Formular (auch fürs Bearbeiten genutzt)
    +-- Titel
    +-- Frist (bestehendes Datumsfeld, optional)
    +-- Tage-Auswahl (Date Picker)
    |   +-- Monatskalender, Mehrfachauswahl, vergangene Tage gesperrt
    |   +-- Liste der gewählten Tage, chronologisch, je mit „entfernen“
    +-- Eingeladene (bestehender ParticipantPicker, alle vorausgewählt, man selbst gesperrt)
    +-- Knopf „Starten“

/termine/[id]                                   Abstimmung
+-- Kopf: Titel, Status, Frist, gestartet von, Fortschritt „X von Y“
+-- (abgeschlossen) Hinweisbox „Termin: Fr 16.01.“ + für Admin Knopf „Tasting anlegen“
+-- (nur startende Person/Admin, alle Tage vergangen) Hinweis „neue Tage hinzufügen oder abbrechen“
+-- Tagesliste (eine Karte pro Tag, mobil statt breiter Doodle-Tabelle)
|   +-- Datum, Summen Ja / Wenn nötig, Markierung „bester Tag“ bzw. „Neu – noch offen“
|   +-- eigene Antwort: drei große Knöpfe Ja / Wenn nötig / Nein   (nur eingeladen + offen + Tag nicht vergangen)
|   +-- aufklappbar: Namen mit Antwort bzw. „keine Angabe“, Vermerk „inaktiv“
+-- Knopf „Antworten speichern“ (unten fixiert, nur bei Änderungen aktiv)
+-- Verwaltung (nur startende Person/Admin): Bearbeiten · Termin festlegen · Abbrechen · Löschen
    +-- Dialog „Termin festlegen“: Auswahl der zukünftigen Tage, bester Tag vorausgewählt
    +-- Bestätigungsdialoge für Abbrechen, Löschen und das Entfernen von Tagen mit Antworten

/termine/[id]/bearbeiten                        nur startende Person/Admin, nur offen
+-- dasselbe Abstimmungs-Formular, vorbefüllt; bestehende Tage im Kalender markiert

/admin/events/neu?abstimmung=[id]               bestehende Seite (PROJ-4)
+-- Formular vorbefüllt: Datum = Termin, Teilnehmer = aktive Ja/Wenn-nötig-Antworten
```

Die neuen Komponenten liegen gebündelt unter `src/components/polls/` (Formular, Tage-Auswahl, Tageskarte,
Antwort-Knöpfe, Verwaltungs-Dialoge, Startseiten-Karte). Wiederverwendet werden der shadcn-Kalender, das
`ConfirmDialog`, der `ParticipantPicker` und das `PageHeader`-Layout.

### B) Datenmodell (in Alltagssprache)

**Abstimmung**
- eindeutige ID
- Titel (1–80 Zeichen)
- Frist (Datum, optional)
- gestartet von (Mitglied)
- Status: offen, abgeschlossen oder abgebrochen
- finaler Termin (nur bei „abgeschlossen“, muss einer ihrer Tage sein)
- angelegt am, abgeschlossen/abgebrochen am

**Tag einer Abstimmung**
- gehört zu einer Abstimmung, ein Datum
- pro Abstimmung jedes Datum nur einmal, höchstens 15 Tage
- angelegt am (für die Markierung „Neu – noch offen“)

**Einladung**
- Abstimmung + Mitglied (jede Person nur einmal)
- eingeladen am
- die startende Person ist immer eingeladen

**Antwort**
- Tag + Mitglied → „Ja“, „Wenn nötig“ oder „Nein“
- keine Zeile = keine Angabe
- verschwindet automatisch, wenn der Tag entfernt, die Person ausgeladen oder die Abstimmung gelöscht wird

Alles liegt in der eigenen Datenbank (Supabase). Sichtbar ist eine Abstimmung samt Tagen, Einladungen und Antworten
für Eingeladene, die startende Person und den Admin. Für alle anderen ist sie unsichtbar, so als gäbe es sie nicht.

### C) Wie geschrieben wird

Jede Änderung läuft über eine eigene Datenbank-Funktion, die Rechte und Zustand prüft. Die Oberfläche ruft sie über
Server Actions auf.

| Aktion | Wer | Prüft u. a. | Mail |
|---|---|---|---|
| Abstimmung starten | aktives Mitglied | Titel, 1–15 zukünftige Tage, ≥ 1 weitere eingeladene Person, Frist nicht vergangen | Einladung an alle außer der startenden Person |
| Antworten speichern | eingeladen + aktiv | offen, Tag nicht vergangen | – |
| Titel/Frist ändern | startende Person/Admin | offen | – |
| Tage hinzufügen/entfernen | startende Person/Admin | offen, max. 15, nicht vergangen, ≥ 1 Tag bleibt | – |
| Ein-/Ausladen | startende Person/Admin | offen, startende Person nicht ausladbar | Einladung nur an neu Eingeladene |
| Termin festlegen | startende Person/Admin | offen, Tag gehört dazu und ist nicht vergangen | an aktive Eingeladene + Admin |
| Abbrechen | startende Person/Admin | offen | an aktive Eingeladene |
| Löschen | startende Person/Admin | abgeschlossen oder abgebrochen | – |

Die Funktionen mit Mail geben die Empfänger-Adressen gleich mit zurück. Die Server Action verschickt danach die
Mails über das vorhandene SMTP und meldet, an wen der Versand gescheitert ist. Die Mail-Texte (Einladung, Termin
steht fest, abgebrochen) kommen als neue Vorlage neben die bestehenden unter `src/lib/email/`.

### D) Lesen & Berechnen

- **Lesen:** Je eine Server-seitige Abfrage für die Startseiten-Karte, die Übersicht `/termine` und die Detailseite
  (neue Datei unter `src/lib/queries/`).
- **Berechnen:** Bester Tag, Summen, Fortschritt „X von Y“, „Neu – noch offen“, „vergangen“ und die Vorbefüllung
  für „Tasting anlegen“ sind reine Logik in `src/lib/` mit Unit-Tests. So bleibt die Regel für Gleichstände an genau
  einer Stelle.
- **Aktualität:** Die Seiten zeigen den Stand beim Öffnen und laden nach jeder eigenen Aktion neu. Es gibt kein
  Realtime.

### E) Sicherheit

- Nur angemeldete, aktive Mitglieder. Deaktivierte werden in jeder Funktion abgewiesen.
- Lese- und Schreibrechte setzt die Datenbank durch (RLS + Funktionen). Direkt schreiben in die Tabellen ist für
  die App gesperrt.
- Testkonten nach PROJ-26: Normale Mitglieder sehen sie nicht in der Auswahl und sehen keine Test-Abstimmungen. Ein
  Testkonto kann nur Testkonten einladen.
- Der Link aus der Mail führt über die bestehende Anmelde-Umleitung zurück zur Abstimmung. Das kann die App schon.

### F) Tests

- Unit: Berechnungslogik (bester Tag inkl. Gleichstand, Fortschritt, vergangene Tage, Vorbefüllung), Zod-Schemas
- Integration gegen Staging (`test:rls`): Sichtbarkeit, Rechte je Rolle, Zustandsregeln, Obergrenzen, gleichzeitiges
  Festlegen, Testkonten
- E2E (Playwright, Chromium + Mobile Safari): starten → abstimmen → festlegen → „Tasting anlegen“ vorbefüllt;
  Mails in Mailpit (Staging) bzw. Trockenlauf

### G) Abhängigkeiten (Pakete)

Keine neuen Pakete. Genutzt werden `react-day-picker` (Kalender, schon da), `date-fns` (Datumsformat, schon da),
Nodemailer (Mail, schon da) und Zod (Validierung, schon da).

## Backend-Implementierung

**Stand 2026-12-16:** Migration auf Staging eingespielt, Typen erzeugt, `tsc` und Lint sauber, alle Tests grün.

### Migration `supabase/migrations/20261216120000_date_polls.sql`
- **Tabellen:** `date_polls` (inkl. `is_test` vom startenden Konto), `date_poll_days`, `date_poll_invitees`,
  `date_poll_votes` und `date_poll_mail_log` (reiner Zähler). RLS an, alle Direktrechte entzogen, nur `select` für
  `authenticated`. Lese-Policies über `can_view_date_poll()` (aktiv UND eingeladen oder Admin); der Mail-Zähler hat
  keine Policy.
- **Konsistenz in der DB:** Status ↔ `final_date`/`closed_at` per Check-Constraint. Antworten hängen per
  zusammengesetztem Fremdschlüssel an Tag UND Einladung: Tag entfernen oder ausladen löscht die Antworten
  automatisch. Alle Fremdschlüssel `on delete cascade`, `scripts/delete-user.mjs` braucht keine Änderung.
- **Funktionen (SECURITY DEFINER, `search_path = ''`):** `create_date_poll`, `save_date_poll_votes`,
  `update_date_poll`, `add_date_poll_days`, `remove_date_poll_day`, `invite_date_poll_members`,
  `uninvite_date_poll_member`, `finalize_date_poll`, `cancel_date_poll`, `delete_date_poll`; Helfer
  `date_poll_today()` (Europe/Berlin), `can_view_date_poll()`; intern (nicht aufrufbar) `date_poll_lock_managed()`
  (Zeilensperre + Rechte + „offen“) und `date_poll_register_mail()`.
- **Nebenläufigkeit:** Verwaltende Aktionen sperren die Abstimmung (`FOR UPDATE`), Abstimmen nimmt `FOR SHARE`.
  Gleichzeitiges Festlegen/Abbrechen: Die zweite Aktion bekommt TS031.
- **Fehlercodes:** TS030–TS043 (auch in `src/lib/errors.ts`).

### App-Code
- `src/lib/date-polls.ts`: bester Tag, Summen, Fortschritt, „Neu – noch offen“, vergangene Tage, Vorbefüllung,
  `berlinTodayISO()`, Datumsformate
- `src/lib/schemas/date-polls.ts`: Zod-Schemas (Titel ohne Steuerzeichen, 1–15 Tage, nicht vergangen)
- `src/lib/date-poll-mail.ts` + `src/lib/email/send-date-poll.ts`: Mail-Texte (Einladung, Termin steht, Abgesagt),
  Einzelversand, Rückgabe der nicht erreichten Empfänger
- `src/lib/actions/date-polls.ts`: zehn Server Actions; Mail-Actions liefern `failedRecipients` (Namen)
- `src/lib/queries/date-polls.ts`: Übersicht, Startseiten-Karte, Detail, Auswahl einladbarer Mitglieder,
  Vorbefüllung für „Tasting anlegen“

### Tests
- Unit: `src/lib/date-polls.test.ts`, `src/lib/date-poll-mail.test.ts`, `src/lib/schemas/date-polls.test.ts`
  (gesamte Suite 304/304 grün)
- Integration gegen Staging: `src/lib/supabase/__tests__/date-polls.integration.test.ts`, **30/30 grün**
  (Starten inkl. aller Ablehnungen, Sichtbarkeit, kein Direktschreiben, Abstimmen, Bearbeiten, Ein-/Ausladen,
  Festlegen/Abbrechen/Löschen, gleichzeitiges Festlegen + Abbrechen, Deaktivierte, Testkonten, Mail-Limit)

### Abweichungen und Ergänzungen zur Spec
- **Mail-Limit (neu):** Starten und Einladen zusammen höchstens 10 pro Person und Stunde (TS039). Das verlangen die
  Sicherheitsregeln für alles, was Mails verschickt.
- **Keine Mail an die handelnde Person:** Beim Festlegen und Abbrechen bekommt die Person, die die Aktion ausführt,
  keine eigene Mail.
- **Test-Abstimmungen:** Beim Festlegen bekommt der Admin keine Mail. Testkonten laden nur Testkonten ein, echte
  Mitglieder nur echte (TS040, gilt auch für den Admin).
- **Frist-Parameter:** Die RPCs erwarten `null` für „keine Frist“ ausdrücklich (kein Standardwert). Die Action
  schickt `null`, nicht `undefined`.

## Frontend-Implementierung

**Stand 2026-12-16:** umgesetzt, `tsc` und Lint sauber, Sichtprüfung bei 375 px (Chromium) bestanden.

### Seiten
- `src/app/(app)/termine/page.tsx` (+ `loading.tsx`, `error.tsx`): Übersicht mit „Neue Abstimmung“, Abschnitt
  „Offen“ und „Abgeschlossen & abgebrochen“, Leerzustand
- `src/app/(app)/termine/neu/page.tsx`: Abstimmung starten
- `src/app/(app)/termine/[pollId]/page.tsx` (+ `not-found.tsx`): Abstimmen, Ergebnis, Verwalten. Ungültige oder
  unsichtbare IDs → „Nicht gefunden“
- `src/app/(app)/termine/[pollId]/bearbeiten/page.tsx`: nur startende Person/Admin und nur offen, sonst Umleitung
  zur Abstimmung
- Startseite `src/app/(app)/page.tsx`: Karte „Offene Terminabstimmungen“ (nur wenn eingeladen, mit „Noch nicht
  abgestimmt“) und Link „Termine“
- Admin `src/app/(admin)/admin/events/neu/page.tsx`: `?abstimmung=<id>` befüllt Datum und Teilnehmer vor, mit
  Hinweis, dass Gastgeber und Ort noch fehlen

### Komponenten (`src/components/polls/`)
- `day-multi-picker.tsx`: Date Picker auf Basis des shadcn-Kalenders (`mode="multiple"`, deutsch, Wochenbeginn
  Montag, Tippflächen 44 px). Vergangene Tage gesperrt, vorhandene Tage durchgestrichen, Obergrenze 15 mit Hinweis.
  Darunter die gewählten Tage als entfernbare Chips
- `deadline-field.tsx`: bestehendes Datumsfeld plus „Frist entfernen“
- `poll-create-form.tsx`: Titel, Tage, Frist, Eingeladene (bestehender `ParticipantPicker`, alle vorausgewählt,
  man selbst gesperrt mit „(du)“). Feldfehler über dasselbe Zod-Schema, Startknopf fixiert über der Navigation
- `poll-detail.tsx` + `poll-day-row.tsx`: **kompakte Liste, eine Zeile pro Tag** (Nutzerwunsch nach der ersten
  Sichtprüfung). Links Datum und Summen („2 ✓ · 1 (✓)“), Stern für den besten Tag (nur solange offen), Kalender-Symbol
  und „Termin“ nach dem Festlegen, „neu“ bzw. „vorbei“. Antippen klappt die Namen mit Antwort bzw. „keine Angabe“
  und „(inaktiv)“ auf. Rechts drei Antwort-Knöpfe im Doodle-Stil ✓ / (✓) / ✗ (44 px, `aria-pressed`,
  `aria-label` Ja/Wenn nötig/Nein, nochmal tippen = zurücknehmen), darüber eine Legende. Speichern-Leiste fixiert,
  zählt die Änderungen. Verwalten: Termin festlegen, Bearbeiten, Abbrechen bzw. Löschen. Admin: „Tasting anlegen“
- `finalize-dialog.tsx`: Auswahl der zukünftigen Tage, bester Tag vorausgewählt (ohne Antworten: keine Vorauswahl)
- `poll-editor.tsx`: drei Bereiche (Titel & Frist, Tage, Eingeladen), jeder speichert für sich. Rückfrage nur,
  wenn beim Entfernen bzw. Ausladen Antworten verloren gehen
- `poll-list.tsx`, `open-polls-card.tsx`: Übersicht und Startseiten-Karte (ohne Test-Abzeichen, PROJ-26 BUG-2)

### Kleine Änderungen an Bestehendem
- `ParticipantPicker`: optionales `lockedLabel` (Standard weiterhin „(Gastgeber)“)
- `getDatePoll` liefert zusätzlich `isTest` (Mitgliederauswahl beim Bearbeiten)
- `failedMailText()` in `src/lib/date-polls.ts` (+ Unit-Test): Hinweis, wen die Mail nicht erreicht hat

### Abweichungen vom Tech Design
- Die Speichern-Leiste merkt sich die zuletzt gespeicherten Antworten. So springen sie nach dem Speichern nicht kurz
  auf „leer“ zurück, bis der neu geladene Stand da ist (in der Sichtprüfung aufgefallen und behoben).
- Nach dem Festlegen trägt der festgelegte Tag die Markierung „Termin“ statt „Bester Tag“.
- Statt einer großen Karte pro Tag gibt es eine kompakte Zeile pro Tag (auf 375 px passen etwa sechs Tage auf einen
  Bildschirm statt knapp drei). Die Namen klappen über das Datum auf statt über eine eigene Zeile „Wer kann?“.

### Sichtprüfung (Playwright, 375 × 812, Wegwerfkonten, Hilfstest danach gelöscht)
Übersicht leer → Abstimmung starten (Kalender passt ohne Scrollen) → abstimmen und speichern → zweite Person:
Startseiten-Karte „Noch nicht abgestimmt“, abstimmen, Namen aufklappen → Bearbeiten → Festlegen-Dialog → Termin
steht → Admin: „Tasting anlegen“ vorbefüllt mit Datum und den zwei Zusagen → Übersicht mit abgeschlossener
Abstimmung. Alle Schritte grün.

### Noch offen für später
- Ankündigung auf `/neuigkeiten` (AC „Neuigkeiten“) kommt beim Deploy, zusammen mit
  `tests/PROJ-27-neuigkeiten.spec.ts`.

## QA Test Results

**Tested:** 2026-12-16
**App URL:** http://localhost:3000 (Produktions-Build, Staging-Datenbank, Wegwerf-Testkonten + Wegwerf-Admin)
**Tester:** QA Engineer (AI)
**Browser:** Chromium (Desktop) + Mobile Safari (iPhone 13); 360/768/1440 px geprüft

### Automatisierte Tests
- **Neu E2E** `tests/PROJ-32-terminabstimmung.spec.ts`: **36/36 grün** (18 Fälle × 2 Browser, `--workers=2`)
- **Integration** `date-polls.integration.test.ts`: 30/30; dazu Regression `admin-events-rpcs` und `test-accounts`:
  zusammen 58/58
- **Unit:** 305/305 gesamt (neu für PROJ-32: `date-polls`, `date-poll-mail`, `schemas/date-polls`)
- **Lint:** sauber
- **Regression E2E:** PROJ-4 Admin-Events, PROJ-8 Dashboard, PROJ-26 Testkonten. Erster Lauf: 65 grün, 2 rot
  (PROJ-4 `fetch failed` zur Staging-DB, PROJ-8 Live-Weiterschalten = bekannter Realtime-Wackler aus dem Backlog).
  Wiederholung: PROJ-4 und PROJ-8 in Chromium grün; PROJ-4 in Mobile Safari mit `--repeat-each=2` 22/22 grün. Die 5
  übersprungenen PROJ-8-Fälle in Safari sind absichtlich „nur Chromium“. Keine Regression durch PROJ-32.

### Acceptance Criteria Status

#### Einstieg & Übersicht (7/7)
- [x] Link „Termine“ auf der Startseite → `/termine` (E2E)
- [x] Startseiten-Karte nur bei Einladung, „Noch nicht abgestimmt“, danach Fortschritt (E2E)
- [x] Keine Karte ohne offene Einladung (E2E)
- [x] Übersicht mit „Neue Abstimmung“, offen / abgeschlossen & abgebrochen, Termin sichtbar (E2E, Sichtprüfung)
- [x] Leerzustand (E2E)
- [x] Nicht Eingeladene: weder Liste noch Adresse („nicht gefunden“); Admin sieht alles (E2E + Integration)
- [x] Mail-Link ohne Anmeldung → Login → zurück zur Abstimmung (E2E)

#### Abstimmung starten (13/13)
- [x] Formular mit Titel, Frist, Tagen, Eingeladenen (alle vorausgewählt), eigene Person gesetzt „(du)“ (E2E)
- [x] Date Picker: Antippen wählt/abwählt, Liste darunter, Chips entfernbar, deutscher Monatskalender (E2E)
- [x] 360–375 px ohne Scrollen, 44-px-Tage, keine Tastatureingabe nötig (E2E Responsive + Sichtprüfung)
- [x] Leerer Titel, kein Tag, niemand eingeladen → Feldfehler, nichts angelegt (E2E)
- [x] Vergangene Tage nicht wählbar; Obergrenze 15 mit Hinweis, 16. Tag wird nicht übernommen (E2E)
- [x] Frist in der Vergangenheit abgelehnt (Unit-Schema + Integration TS041)
- [x] Gültig → angelegt, Weiterleitung zur Abstimmung, Einladungen an alle außer der startenden Person
  (E2E + Integration Empfängerliste)
- [x] Inhalt der Einladungs-Mail: Name, Titel, Anzahl Tage, Frist, Link (Unit `date-poll-mail`)
- [x] Mail-Fehler → Abstimmung bleibt, Hinweis mit Namen (Code-Review `mailRecipients` + Unit `failedMailText`)
- [x] Startknopf bis zur Antwort gesperrt (Code-Review: `disabled={pending}`)

#### Abstimmen (6/6)
- [x] Ja / Wenn nötig / Nein pro zukünftigem Tag, ohne Wahl = keine Angabe (E2E)
- [x] Speichern, sichtbar für alle, bleibt nach Neuladen; ohne Verbindung Fehlermeldung und Eingabe bleibt (E2E)
- [x] Nach Abschluss/Abbruch keine Antworten mehr, auch nicht direkt (E2E + Integration TS031)
- [x] Vergangener Tag ausgegraut, keine Antwort (E2E + Integration TS033)
- [x] Nachträglich hinzugekommener Tag als „neu“ markiert (E2E)
- [x] Nicht Eingeladene (auch der Admin) können nicht abstimmen (E2E + Integration TS032)

#### Ergebnis-Anzeige (6/6)
- [x] Summen pro Tag, Namen aufklappbar inkl. „keine Angabe“ (E2E)
- [x] Bester Tag nach Ja, dann Ja + Wenn nötig, Gleichstand → alle (E2E + Unit `bestDayIds`)
- [x] Fortschritt „X von Y haben abgestimmt“ (E2E)
- [x] Frist angezeigt, „Frist abgelaufen“ ohne Schließen (Code-Review + Integration)
- [x] Deaktivierte Person „(inaktiv)“, zählt nicht zum Fortschritt (E2E)
- [x] 360–375 px mit 15 Tagen ohne horizontales Scrollen (E2E Responsive)

#### Bearbeiten (8/8)
- [x] Nur startende Person/Admin; andere sehen keinen Knopf und werden umgeleitet (E2E + Integration TS004)
- [x] Tage hinzufügen über denselben Date Picker, vorhandene gesperrt; Obergrenze, nicht vergangen (E2E + Integration)
- [x] Tag mit Antworten nur nach Rückfrage entfernen (E2E)
- [x] Letzter Tag nicht entfernbar (Code-Review: Knopf gesperrt + Integration TS035)
- [x] Nachträglich Einladen → nur die Neuen bekommen eine Mail (E2E + Integration Empfängerliste)
- [x] Ausladen: Antworten weg, Abstimmung unsichtbar, startende Person nicht ausladbar (E2E + Integration TS037)
- [x] Änderungen an Titel, Frist, Tagen ohne Mail (Code-Review)
- [x] Alle Tage vergangen → Hinweis (E2E)

#### Termin festlegen (5/5)
- [x] Dialog mit zukünftigen Tagen, bester Tag vorausgewählt (E2E)
- [x] Vergangener Tag nicht festlegbar (E2E „alle Tage vergangen“ + Integration TS033)
- [x] Danach abgeschlossen, Termin oben, keine Antworten und kein Bearbeiten mehr (E2E + Integration)
- [x] Mail an aktive Eingeladene + Admin auch ohne Einladung (Integration Empfängerliste)
- [x] Gleichzeitig festlegen/abbrechen: erste Aktion gewinnt (Integration)

#### Tasting daraus anlegen (3/3)
- [x] Knopf nur für den Admin (E2E)
- [x] Formular vorbefüllt mit Datum und allen aktiven Ja/Wenn-nötig-Antworten (E2E)
- [x] Knopf bleibt verfügbar (Code-Review)

#### Abbrechen & Löschen (3/3)
- [x] Abbrechen nach Rückfrage, Mail an Eingeladene (E2E + Integration Empfängerliste)
- [x] Löschen erst nach Abschluss/Abbruch, mit Rückfrage, Kaskade (E2E + Integration)
- [x] Offen: kein Löschen (E2E + Integration TS038)

#### Rechte & Sicherheit (4/4)
- [x] Deaktivierte abgewiesen, keine Mails (Integration TS004 + Empfänger nur aktiv)
- [x] Startende Person deaktiviert → Admin übernimmt (Integration)
- [x] Testkonten nicht in der Auswahl normaler Mitglieder; Test-Abstimmungen nur mit Testkonten (Integration TS040)
- [x] Alle Regeln serverseitig in der DB (Integration 30/30)

#### Neuigkeiten (1/1)
- [x] Ankündigung auf `/neuigkeiten`: beim Deploy ergänzt (`tests/PROJ-27-neuigkeiten.spec.ts` grün)

### Edge Cases Status
- [x] Alle Tage vergangen: Hinweis, kein festlegbarer Tag (E2E)
- [x] Gleichstand: alle gleichauf markiert (Unit)
- [x] Niemand abgestimmt: kein bester Tag, Festlegen ohne Vorauswahl (Unit + Code-Review Dialog)
- [x] Tag mit Antworten entfernt: nur dessen Antworten weg (E2E + Integration)
- [x] Ausgeladene Person speichert noch: TS030, nichts gespeichert (Integration)
- [x] Abstimmung während des Abstimmens geschlossen: TS031 (Integration)
- [x] Gleichzeitiges Festlegen/Abbrechen: erste Aktion gewinnt (Integration)
- [x] Eingeladene Person deaktiviert: „(inaktiv)“, kein Fortschritt, keine Mail, keine Vorbefüllung (E2E + Integration + Unit)
- [x] Startende Person deaktiviert: Admin übernimmt (Integration)
- [x] Admin nicht eingeladen: sieht und verwaltet, stimmt nicht ab (E2E)
- [x] Netzwerkfehler: Meldung, Eingabe bleibt, keine Fehlerseite (E2E)
- [x] Frist nach allen Tagen bzw. abgelaufen: erlaubt bzw. nur Hinweis (Integration)
- [x] Kollision mit bestehendem Tasting: keine Prüfung, normales Formular (Code-Review)

### Security Audit Results
- [x] Ohne Anmeldung: Seiten leiten zum Login, RPCs für `anon` gesperrt (E2E + Integration)
- [x] Deaktiviert: alle RPCs TS004, Abstimmungen unsichtbar (Integration)
- [x] Fremde Rolle: nur startende Person/Admin verwalten (Integration TS004), Bearbeiten-Seite leitet um (E2E)
- [x] Direktzugriff: Schreiben in alle fünf Tabellen gesperrt, Mail-Zähler nicht lesbar (Integration)
- [x] Sichtbarkeit: Außenstehende sehen weder Abstimmung noch Tage, Einladungen oder Antworten (Integration)
- [x] XSS: Titel und Namen nur als React-Text, kein `dangerouslySetInnerHTML` (Code-Review)
- [x] Mail-Header-Injection: Titel ohne Steuerzeichen (Schema) und `oneLine` im Betreff (Unit)
- [x] Ratenlimit: Starten + Einladen max. 10/Stunde, Advisory-Lock (Integration TS039)
- [x] Parallelität: Zeilensperre, erste Aktion gewinnt (Integration)
- [x] Secrets im Bundle: `grep` in `.next/static` nach Service-Key, SMTP und E-Mail-Feldern ohne Treffer
- [x] Antworten an den Browser: Actions liefern nur Namen nicht erreichter Personen, Abfragen keine E-Mail-Adressen
- [x] Testkonten-Trennung: Test-Abstimmungen nur mit Testkonten, Admin ohne Festlegungs-Mail (Integration)
- Hinweis (kein Bug): Die RPCs zum Starten, Einladen, Festlegen und Abbrechen liefern dem Aufrufer die Mail-Adressen
  der Empfänger, damit der Server die Mails verschicken kann. Wer die RPC direkt mit dem Browser-Schlüssel aufruft,
  sieht also die Adressen der Eingeladenen. Das entspricht dem bestehenden PROJ-16-Muster
  (`resolve_message_recipients` gibt jedem aktiven Mitglied Adressen aktiver Mitglieder) und ist innerhalb der
  geschlossenen Runde vertretbar.

### Bugs Found

#### BUG-1: Feldfehler im Startformular bleiben nach dem Korrigieren stehen
- **Severity:** Low
- **Steps to Reproduce:**
  1. `/termine/neu` öffnen, ohne Titel auf „Abstimmung starten“ tippen
  2. Titel eintragen
  3. Expected: Die Meldung „Bitte einen Titel eingeben.“ verschwindet
  4. Actual: Sie bleibt bis zum nächsten Absenden stehen (fällt im E2E-Snapshot auf)
- **Priority:** Nice to have. Fix-Idee: Feldfehler beim Ändern des jeweiligen Felds zurücksetzen

#### Beobachtung (kein Bug): Neuladen nach Aktionen unter Last
Nach „Termin festlegen“ erscheint der Toast sofort. Unter hoher Last (zwei Browser parallel gegen Staging) zeigte die
Seite den neuen Stand erst nach mehr als 5 Sekunden. Im Einzellauf und bei normaler Nutzung kam er sofort. Die
E2E-Suite wartet deshalb bis zu 15 s.

### Test-Anpassungen während der QA (keine App-Fehler)
- Die Startseiten-Karte ist jetzt eine benannte `section` („Offene Terminabstimmungen“). Das ist besser für
  Screenreader und gibt den Tests einen stabilen Selektor.
- Namens-Selektoren tragen den Laufstempel, weil parallel laufende Browser die Wegwerfkonten des anderen Laufs sehen.
- Login im Mail-Link-Test über `fillField` (WebKit-Eigenheit bei `.fill()`).

### Summary
- **Acceptance Criteria:** 55/56 erfüllt, 1 folgt beim Deploy (Neuigkeiten); nach dem Deploy 56/56
- **Bugs Found:** 1 total (0 critical, 0 high, 0 medium, 1 low)
- **Security:** Pass
- **Production Ready:** YES, nach der Neuigkeiten-Ankündigung und dem offenen Punkt „Text der Einladungsmail“
- **Recommendation:** Deploy

## Deployment

- **Produktion:** https://whizzky.melhar.de/termine
- **Datum:** 2026-12-16
- **Version:** `v1.21.0` (Push auf `main` → Staging, Tag → Produktion per GitHub Actions)
- **Migration:** `20261216120000_date_polls.sql`, vom Nutzer vor dem Tag per `npm run db:push:prod` eingespielt
- **Umgebungsvariablen:** keine neuen (Mailversand über das bestehende SMTP)
- **Vor dem Deploy erledigt:**
  - Mailtexte persönlich und mit Tagesliste überarbeitet (offene Frage geschlossen).
  - Abschnitt „Neu im Dezember: Wann können wir?“ auf `/neuigkeiten` und im Claude-Doc ergänzt (AC Neuigkeiten
    erfüllt, damit 56/56).
- **Pre-Deploy-Checks:** Build und Lint grün, Unit 307/307, kein Secret im Diff seit `v1.20.0`
- **Offen (Backlog):** BUG-1 (Low), stehenbleibende Feldfehler im Startformular
- **Live zu prüfen:**
  - Eine echte Abstimmung mit 1–2 Personen starten: Kommt die Einladungsmail mit Vornamen, Tagesliste und
    funktionierendem Link an?
  - Termin festlegen: Mail „Termin steht“ kommt an, der Admin-Knopf „Tasting anlegen“ füllt das Formular vor.
  - Danach die Test-Abstimmung löschen.
