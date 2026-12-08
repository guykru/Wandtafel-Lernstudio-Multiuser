# Recherche-Task sparsamer – Umsetzungsplan

> Umsetzung durch Claude Code (Native, Tests zuerst). Spec: `docs/superpowers/specs/2026-12-04-task-sparsamer-design.md`.

**Ziel:** Ein Auftrag pro Lauf, schlankes Eigentums-Protokoll, Recherche mit Budget; die App startet beim Abarbeiten Lauf um Lauf.

## Feste Vorgaben

- Opus 5.5 bleibt; der geplante Task wird in Claude Code weder geändert noch gestartet; nichts veröffentlichen.
- Quellen-, Sicherheits- und Vertraulichkeitsregeln bleiben wörtlich; Lektionsformat aus `src/generate.js` unverändert.
- Richtwerte genau: normal/auto 6 Suchen 5 Seiten; long 10/8; check/verify 4/3; watch zusätzlich 1/2; Ausnahme bis zum Anderthalbfachen.
- Task-Text kürzer als 37 207 Zeichen.

## Entscheide für den Bau (laut Design offen)

- Wartezeit zwischen zwei Läufen: `QUIET = 20 s` ohne jede Änderung der Warteschlange, nichts «in Arbeit», und der letzte Lauf hat einen Eintrag vom Start abgeschlossen. Gemessen ab der letzten Änderung (nicht ab dem letzten «working»): so startet kein zweiter Lauf in der Lücke zwischen «Mehrfach abgebrochen» und dem nächsten Kandidaten.
- Ein Zeitgeber (`later`) prüft nach `QUIET` nochmals; die Minuten-Abfrage der App bleibt als Rückfall.
- Folgestarts aus dem Abarbeiten übergehen die 2-Minuten-Sperre von `queue-run.js` (`fire({ force: true })`): das Abarbeiten hat das Ende des Laufs selbst festgestellt. Ein Start, der noch unterwegs ist (`busy`), sperrt weiter. Der erste Start beim Klick bleibt ohne `force` (ein eben gestarteter Lauf wird abgewartet).
- Obergrenze: `min(offen beim Klick + 3, 40)` Startversuche.
- «Alle Lektionen erneuern → Über die Warteschlange» startet das Abarbeiten statt eines einzelnen Laufs (das Design nennt «→ Sofort»; der Weg «Sofort» erzeugt Schnellversionen im Fenster ohne Task). Unter «Offene Punkte für Guy» gemeldet.

## Aufgaben

### 1. Task-Text (`task/build-prompt.js` → `task/queue-prompt.md`)
- Test `tests/task-sparsamer.test.js` (Task-Text): jede Festlegung wörtlich, keine Mehrfach-Lauf-Regel, Länge < 37 207.
- Bestehende Tests zum alten Mehrfach-Lauf (`tests/ein-lauf.test.js`) auf die neue Regel umstellen; alle übrigen Prüfungen am Task-Text bleiben unverändert grün (Schutzregeln).
- `node task/build-prompt.js > task/queue-prompt.md`.

### 2. Abarbeiten Lauf um Lauf (`src/queue-drain.js`, `src/queue-run.js`, `src/app.js`)
- Tests in `tests/queue-drain.test.js`: nächster Lauf nach 20 s, nicht früher; nie zwei gleichzeitig (auch bei gleichzeitigen `update()`); Lücke «Mehrfach abgebrochen» startet nichts; Stillstand; Obergrenze offen + 3 und 40; Folgestart mit `force`.
- Test in `tests/queue-run.test.js`: `fire({ force: true })` übergeht die Sperrzeit, nicht aber einen laufenden Start.

### 3. Einzelstarts setzen `first` (`src/lesson-parts.js`, `src/map-create.js`)
- Tests: «Nur Probleme und Praxis prüfen» auch bei Website-Lektionen mit `first: true`; neuer Auftrag aus Website und PDF mit `first: true`.

### 4. Texte
- Meldungen in `src/queue-drain.js`, Satz in `src/task-box.js`, Rückfrage in `src/renew-all.js`; Englisch in `src/i18n-en.js`. Test: jede neue Meldung hat eine Übersetzung.

### 5. Doku, Prüfer, Merge
- `docs/Neuerungen-3.md`, `docs/Stand-und-Bedienung.md`, `docs/Technik-und-Verlauf.md`, `EINRICHTUNG.md`, `docs/Uebergabe.md`.
- Unabhängiger Prüfer (Opus): Schutzregeln (zwei Läufe, gelöschte Lektion, eigene Bilder, Vertraulichkeit `pdf`/`verify`, Schreibrechte).
- Suite zweimal, Lint, `src/app.js` < 450 Zeilen, PR, Merge.

## Review Focus

- Zwei Läufe gleichzeitig (anderes Fenster, geplanter Lauf): Reservieren + Zurücklesen schützen; das Abarbeiten startet nie, solange etwas «in Arbeit» ist.
- Lektion unterwegs gelöscht oder mit eigenen Bildern: Prüfung vor dem ersten Schreiben bleibt.
- `pdf`/`verify`: kein Wort aus der Unterlage ins Web, Budget ändert daran nichts.
- Ein Lauf, der nur «Mehrfach abgebrochen» schreibt und dann den nächsten reserviert: kein zweiter Start in der Lücke.
- Ein Lauf endet in weniger als 2 Minuten: der Folgestart darf nicht an der Sperrzeit scheitern.
