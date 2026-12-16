# PROJ-32: Terminabstimmung (Doodle-artig)

## Status: Planned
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
- [ ] Soll die Abstimmungsseite live aktualisieren, wenn andere abstimmen (Realtime wie beim Tasting), oder reicht
  der Stand beim Öffnen/Neuladen? Klärt `/architecture`; aus Produktsicht reicht der Stand beim Öffnen.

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

---
<!-- Sections below are added by subsequent skills -->

## Tech Design (Solution Architect)
_To be added by /architecture_

## QA Test Results
_To be added by /qa_

## Deployment
_To be added by /deploy_
