# Erneuern sparsamer und Verbrauchsanzeige – Design

Stand: 4.12.2026. Von Guy in einem Chat im Projekt «Learning Tool» in Auftrag gegeben («Empfehlung umsetzen und für Claude Code vorbereiten»); Umsetzung durch Claude Code. Baut auf `2026-12-04-task-sparsamer-design.md` (PR 123) auf; wo dieses Dokument jenem widerspricht, gilt dieses. Bedingung von Guy wie dort: **kein Qualitätsverlust, Opus 5.5 bleibt.**

**Freigabe der sichtbaren Teile:** Die Skizzen in Abschnitt «Sichtbares» hat Guy am 4.12.2026 im Chat gesehen; seine Zustimmung steht in `docs/Uebergabe.md` beim Auftrag («Skizzen: freigegeben» oder «Skizzen: offen»). Solange dort «offen» steht, baut Claude Code nur die Teile ohne neue Anzeige (Festlegungen 1 und 2 ohne die Texte aus «Sichtbares») und meldet sich.

## Warum

Nach PR 123 kostet ein einzelner Auftrag weniger. Teuer bleibt, dass «Aktualisieren» und «Alle Lektionen erneuern» jede Lektion ganz neu schreiben, auch wenn sich am Thema nichts geändert hat. Die lange Ausgabe (die ganze Lektion als JSON) ist der teuerste Teil eines Laufs. Dazu fehlt jede Messung: Wo die App selbst Tokens braucht, ist bisher geschätzt.

## Ziele, Nicht-Ziele, Verbote

- **Ziel:** Bestehende, belegte Lektionen werden nur neu geschrieben, wenn sich etwas geändert hat. Guy sieht, welche Funktion wie viel braucht.
- **Nicht-Ziel:** einzelne Schritte einer Lektion ersetzen (später, eigenes Vorhaben); Antworten der Lernhilfen zwischenspeichern; weniger Kontext bei Fragen. Beides wird erst mit den Zahlen der Verbrauchsanzeige entschieden.
- **Darf nicht passieren:** eine veraltete Lektion gilt als «unverändert»; eine Lektion verliert Quellen; die Verbrauchsanzeige speichert Inhalte (Fragen, Lektionstexte, Themen).

## Wege, die geprüft wurden

| Weg | Entscheid |
|---|---|
| A: Änderungsprüfung vor dem Neuschreiben, Ergebnis im Auftrag (wie `check`) | **gewählt**: nutzt den bestehenden Weg `applyChecks`, der Task ändert die Lektion nicht |
| B: Task schreibt nur `asOf` in die Lektion | verworfen: der Task müsste ein Lektionsdokument teilweise ändern; heute ersetzt er nur ganz |
| C: Nur betroffene Schritte neu schreiben | später: Übergänge zwischen alten und neuen Schritten sind ein Qualitätsrisiko |

## Festlegungen

### 1. Änderungsprüfung beim Erneuern (Auftragstyp `refresh`)

- **Wann:** nur bei `type "refresh"` mit `"ifChanged": true`. Die App setzt das Feld, wenn die Lektion `status "researched"` hat, mindestens eine Quelle mit `kind "vendor"` oder `"science"` trägt und nicht `unverified` ist. Alle anderen Aufträge laufen wie heute.
- **Was der Task tut, bevor er schreibt:**
  1. `lessons/{lessonId}` lesen (wie heute; gelöscht oder eigene Bilder: wie heute).
  2. Die gespeicherten Quellen der Lektion mit `kind "vendor"` oder `"science"` erneut abrufen, höchstens 5, gezielt gelesen: Datum der Seite, und ob die Aussagen der Lektion, die sich auf diese Seite stützen, dort noch so stehen.
  3. Höchstens 2 Suchen nach Neuem seit `asOf`: Release Notes, Known Issues, Abkündigungen, Umbenennungen zum Thema.
- **«Unverändert» gilt nur, wenn alles zutrifft:**
  - jede geprüfte Quelle ist erreichbar und am selben Ort (keine Umleitung auf eine andere Seite oder ein anderes Produkt);
  - keine geprüfte Quelle widerspricht einer Aussage der Lektion;
  - die Suche zeigt keine Umbenennung, Abkündigung, kein geändertes Vorgehen und keine geänderte Voraussetzung, die eine Aussage der Lektion betrifft;
  - mindestens eine Quelle mit `kind "vendor"` oder `"science"` wurde in diesem Lauf abgerufen und gelesen.
  - **Im Zweifel gilt «geändert».** Ein neueres Datum allein ohne inhaltliche Änderung zählt nicht als geändert.
- **Unverändert:** Der Task schreibt keine Lektion und ändert weder `lessons/{lessonId}` noch `progress/{lessonId}`. Er legt im Auftrag `result` ab: `{ "unchanged": true, "checkedAt": "JJJJ-MM-TT", "issues", "requirements", "pitfalls", "sources" }` mit denselben Regeln wie bei `check` (in `sources` nur in diesem Lauf gelesene Seiten). Neue bekannte Probleme, die keine Aussage der Schritte betreffen, stehen in `issues` und machen die Lektion nicht «geändert».
- **Geändert:** Der Task schreibt die Lektion wie heute ganz neu (alle Regeln von `refresh` unverändert). Die schon abgerufenen Seiten zählen zum Recherche-Budget aus PR 123 und werden nicht nochmals abgerufen.
- **App:** Ein erledigter `refresh` mit `result.unchanged === true` läuft über `applyChecks` wie ein `check`: `issues`, `practice` und die Prüf-Quellen (`check: true`) werden übernommen, dazu `confirmedAt = checkedAt`. `asOf`, `steps`, `sources` der Schritte, Fortschritt und Karten bleiben. Für «evtl. veraltet» und für Festlegung 2 zählt das jüngere von `asOf` und `confirmedAt`. `validateLesson`, Sicherung und Import kennen `confirmedAt`.
- **«Trotzdem neu schreiben»:** Nach einer Prüfung «unverändert» kann Guy die Lektion von Hand ganz neu schreiben lassen (Auftrag `refresh` ohne `ifChanged`).

### 2. «Alle Lektionen erneuern» gezielter

`src/renew-all.js` dient heute einem anderen Zweck: bestehende Lektionen bekommen neue Funktionen (Merksätze, Animationen, Videos). Das bleibt möglich. Neu fragt der Dialog zuerst, **wozu**:

- **«Auf Stand bringen»** (neu, Standard): nur belegte Lektionen, als `refresh` mit `"ifChanged": true`. Übersprungen werden Lektionen mit `cloud: true`, deren Stand jünger als 30 Tage ist, und Lektionen mit `cloud: false`, deren Stand jünger als 180 Tage ist. Der Dialog nennt die Zahlen und lässt «alle prüfen» zu.
- **«Neu schreiben (neue Funktionen)»**: wie heute, beide bisherigen Wege (Warteschlange, sofort).
- Die Fristen 30 und 180 Tage sind Konstanten an einer Stelle.

### 3. Verbrauchsanzeige

- **Messen:** Jeder Claude-Aufruf der App läuft durch eine gemeinsame Hülle um `sample` (eine Stelle, in `src/app.js` nur die Verdrahtung; `app.js` bleibt unter 450 Zeilen). Sie zählt je Aufruf: Funktion (fester Name, z. B. «Lektion», «Anhang», «Frage», «Tafel-Antwort», «Quiz», «Störfall», «Was wäre wenn», «Vergleich», «Lernpfad», «Tipps», «Anleitung», «Bild-Lektion», «Suchbegriffe», «Erklär es selbst»), Modellstufe, Zeichen gesendet, Zahl der Bilder, Zeichen empfangen, Fehler ja/nein.
- **Speichern:** nur Summen je Tag und Funktion, 30 Tage, auf dem Gerät (Browser-Speicher mit try/catch; fällt er aus, zählt die Anzeige nur die laufende Sitzung und sagt das). **Keine Inhalte**, keine Themen, keine Titel.
- **Recherche-Task:** Die App sieht seine Tokens nicht. Sie zeigt, was sie weiss: Zahl der erledigten Aufträge je Typ und die Dauer (`startedAt` bis `finishedAt`), dazu bei `refresh`, wie viele «unverändert» endeten.
- **Ehrlich beschriftet:** Zeichen sind gemessen, Tokens geschätzt (Zeichen ÷ 3,5, Bilder nicht eingerechnet). Den wirklichen Verbrauch zeigt nur die Nutzungsanzeige von Claude; ein Satz sagt das.

## Sichtbares (Skizzen)

**Kopf einer Lektion nach «unverändert»:** Abzeichen wie heute, daneben

```
Stand 12.11.2026 · geprüft am 04.12.2026, unverändert
```

Darunter, nur direkt nach der Prüfung, eine Meldung mit Knopf: «Geprüft: Die Quellen sagen dasselbe wie am 12.11.2026. Die Lektion bleibt.» [Trotzdem neu schreiben]

**Dialog «Alle Lektionen erneuern»:**

```
Wozu?
(•) Auf Stand bringen – prüft die Quellen, schreibt nur neu, was sich geändert hat
( ) Neu schreiben – jede Lektion bekommt die neuen Funktionen (braucht viel Kontingent)

12 von 40 Lektionen werden geprüft.
28 übersprungen: 19 kürzlich geprüft, 6 ohne Recherche, 3 mit eigenen Bildern.
[ ] Auch kürzlich geprüfte prüfen

[Abbrechen]  [Prüfen]
```

**Einstellungen → «Daten und Technik» → «Verbrauch»:**

```
Verbrauch dieser App        [7 Tage] [30 Tage]

Funktion          Aufrufe   gesendet   empfangen   ca. Tokens
Lektion                14      210 k        96 k         87 k
Frage                  31       88 k        12 k         29 k
Quiz                    6       31 k         9 k         11 k
…
Summe                  63      374 k       131 k        144 k

Recherche-Task: 9 Aufträge (5 Lektionen, 3 Prüfungen, 1 Website),
davon 2 «unverändert». Dauer im Mittel 4 min.

Gezählt auf diesem Gerät. Zeichen sind gemessen, Tokens geschätzt.
Den wirklichen Verbrauch zeigt die Nutzungsanzeige von Claude.
[Zähler zurücksetzen]
```

Tabelle mit echten Tabellen-Elementen (Vorleseprogramme), nach «ca. Tokens» absteigend sortiert, in allen fünf Designs und bei 390 px lesbar (dort ohne die Spalten «gesendet» und «empfangen»). Keine Bewegung.

## Abnahme (im Chat, nicht in Claude Code – kostet Kontingent)

Erst nachdem PR 123 abgenommen und veröffentlicht ist.

1. Task auf den neuen Text umstellen (Modell Opus 5.5 mitgeben), App veröffentlichen.
2. **Frische Lektion:** eine eben recherchierte Lektion «Aktualisieren» → muss «unverändert» enden, Lektion und Fortschritt unberührt.
3. **Alte Lektion:** eine Lektion, deren Inhalt nachweislich überholt ist (Testlektion mit einem früheren Produktnamen oder einer abgekündigten Funktion, mit echter Hersteller-Quelle) → muss neu geschrieben werden.
4. Unabhängiger Prüfer (Subagent, Opus): Stimmen beide Urteile mit den Quellen überein? Fünf Aussagen der «unveränderten» Lektion gegen die Quellen: keine überholt.
5. Fällt Schritt 2 oder 3 anders aus: Die App setzt `ifChanged` nicht mehr (ein Schalter an einer Stelle), Befund unter «Offene Punkte für Guy».

## Für den Bau offen (darf Claude Code entscheiden)

- Name und Ort der Hülle um `sample` und die Zuordnung der Aufrufe zu den Funktionsnamen.
- Wie `applyChecks` den dritten Fall (`refresh` mit `unchanged`) aufnimmt.
- Genaue Wortlaute, solange sie den Skizzen entsprechen; englische Texte in `src/i18n-en.js`.
- Aufbau des neuen Absatzes im Task-Text (`task/build-prompt.js`), solange jede Bedingung für «unverändert» wörtlich wiederzufinden ist.

## Nicht offen (unter «Offene Punkte für Guy» melden)

- Jede Lockerung der Bedingungen für «unverändert».
- Andere Fristen als 30 und 180 Tage, andere Obergrenzen als 5 Seiten und 2 Suchen.
- Sichtbares über die Skizzen hinaus.

## Betroffene Dateien (Erwartung)

- `task/build-prompt.js`, daraus `task/queue-prompt.md`
- `src/store.js` (`applyChecks`), `src/schema.js` (`confirmedAt`), `src/lesson-head.js`, `src/research-progress.js` (setzt `ifChanged`), `src/renew-all.js` und sein Dialog, `src/backup.js`
- neu: Hülle und Zähler (z. B. `src/usage.js`), Ansicht (z. B. `src/usage-view.js`), `src/settings-view.js`, `styles.css`, `src/i18n-en.js`
- Tests zu allen drei Festlegungen; Darstellung im echten Chrome nachmessen
- Doku: `docs/Neuerungen-3.md`, `docs/Stand-und-Bedienung.md`, `docs/Technik-und-Verlauf.md`, `EINRICHTUNG.md`, `docs/Uebergabe.md`
