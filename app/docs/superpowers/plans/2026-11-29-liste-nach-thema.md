# Liste nach Thema – Plan

**Goal:** Listenansicht mit Hauptthema/Unterthema wie auf der Karte.
**Spec:** docs/superpowers/specs/2026-11-29-liste-nach-thema-design.md

## Global Constraints
textContent, translate="no" für Titel, Schweizer Schreibweise, EN-Einträge, map-view.js ≤ 480 Zeilen.

## Review Focus
- Kreis in den Verbindungen (A→B→A): beide erscheinen, keine Endlosschleife.
- Verbindung auf gelöschte Lektion: wird ignoriert.
- Lektion ohne Schritte / ohne Titel: Zeile erscheint.
- Neuzeichnen (Snapshot) während etwas zugeklappt ist: bleibt zu.
- Gespeicherte alte Sortierung «title»: bleibt Tabelle.

### Task 1: `topicTree(lessons, edges)` in `src/map.js`
Produces: `[{ lesson, children: [...] }]`, Wurzeln und Kinder nach Titel sortiert. Test: tests/map.test.js.

### Task 2: `buildTopicList(doc, { lessons, edges, progress, due, closed, onOpen })` in `src/listview.js`; `LIST_SORTS` beginnt mit `["topic", "Nach Thema"]`
`due`: Map id → Zahl (optional). `closed`: Set von ids (wird beim Klappen verändert). Test: tests/listview.test.js.

### Task 3: Einbindung in `src/map-view.js` (Standard «topic», Kanten, fällige Karten im Modus Lernen), CSS, EN-Texte
Test: tests/app.test.js (bestehender Listentest wählt zuerst «title»; neuer Test für «Nach Thema»).
