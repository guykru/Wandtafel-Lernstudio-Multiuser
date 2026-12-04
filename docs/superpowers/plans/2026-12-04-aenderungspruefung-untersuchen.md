# Änderungsprüfung untersuchen – Plan

> Umsetzung durch Claude Code (Native). Auftrag: `docs/Uebergabe.md`, «Auftrag an Claude Code: Änderungsprüfung untersuchen». Design: `docs/superpowers/specs/2026-12-04-erneuern-sparsamer-design.md` (Bedingungen für «unverändert» bleiben wörtlich; Aufbau des Absatzes ist offen).

**Ziel:** Eine unveränderte, belegte Lektion ergibt zuverlässig «unverändert»; eine veraltete weiterhin «geändert», jetzt mit nachvollziehbarem Grund. Schalter `IF_CHANGED` bleibt aus.

## Ursache (belegt)

- **Protokoll Fall B** (Lauf `R4t8Wq2N`, Sitzung des geplanten Tasks, 14:56 UTC): Der Task rief die gespeicherte Quelle ab und startete im selben Zug 5 Suchen für eine neue Fassung (Voraussetzungen, Begriffe, Fehlerbehebung, Video), bevor ein Urteil feststand. Erlaubt sind 1–2 Suchen. Der Absatz wirkt nicht als Tor; «Erst planen» in «Recherche mit Budget» plant eine ganze Recherche.
- **Protokoll Fall A** ist nicht erreichbar (Läufe geplanter Tasks erscheinen nicht in der Sitzungsliste; der Task zeigt nur den letzten Lauf). Fall A lief noch («working»), als Fall B startete: zwei Läufe gleichzeitig (bekannter offener Punkt aus PR 123, nicht die Ursache).
- **Nachstellung** mit dem echten Task-Text und der heutigen Fall-A-Lektion (frisch, vom Prüfer bestätigt), zwei unabhängige Läufe (Opus): einmal «geändert», einmal «unverändert, knapp – ein anderer Lauf könnte ebenso «geändert» wählen». Auslöser jedes Mal «Im Zweifel gilt «geändert»», angewandt auf Dinge, die keine Änderung belegen:
  - dieselbe Seite unter anderem Pfad oder Sprachteil (Microsoft Learn: ohne Sprachteil 302 auf `/en-us/`, eine Seite 301 auf neuen Pfad desselben Artikels; mit `curl` nachgemessen);
  - ein Hinweis nur aus einer unzulässigen Quelle (Drittanbieter-Seite), der dem Hersteller widerspricht;
  - uneinheitliche Beispiele des Herstellers.
- Kein Grund im Ergebnis: Bei «geändert» bleibt nicht festgehalten, warum (Abnahme nicht nachvollziehbar).

## Änderungen

1. **Task-Text** (`task/build-prompt.js` → `task/queue-prompt.md`), Bedingungen (1)–(4) und «Im Zweifel gilt «geändert».» wörtlich:
   - Tor: zuerst nur prüfen, keine andere Suche und kein anderer Abruf, bis das Urteil feststeht; Hinweis im Absatz «"research" und "refresh"» und in «Erst planen».
   - Lesart der Bedingungen: «am selben Ort» (Sprachvariante, neuer Pfad mit demselben Titel zum selben Produkt), «widerspricht», Anlass für Zweifel nur aus einer Quelle, die als Beleg zählt; neue Funktionen ohne Bezug zu einer Aussage ändern nichts.
   - «seit "asOf"» bei heutigem `asOf`: aktueller Stand.
   - Geändert: `result` `{ "unchanged": false, "checkedAt", "changed": [ { "url", "claim", "finding" } ] }` im selben Schreiben wie status "done" (Feld `result` darf der Task schon schreiben).
   - «(siehe Schritt 3)» bei `guide` zeigt auf die richtige Stelle.
2. **App** (`src/store.js`): Ein `refresh` gilt nur mit `result.unchanged === true` als Prüfergebnis; mit `unchanged: false` wird die neu geschriebene Lektion normal übernommen (sonst übersprungen und als Fehler markiert).
3. **Nachweis:** dieselbe Nachstellung mit neuem Text: Fall A zweimal «unverändert»; Fall B (veraltete Testlektion) «geändert» mit Grund.
4. Prüfer (Opus), Suite zweimal, Lint, PR, Doku (Neuerungen-3, Technik-und-Verlauf, EINRICHTUNG, Übergabe).

## Review Focus

- Wird eine Bedingung gelockert? Kann eine veraltete Lektion durch die Lesart «am selben Ort» oder «Anlass nur aus zulässiger Quelle» als «unverändert» durchgehen?
- Geht eine neu geschriebene Lektion mit `result.unchanged: false` in der App verloren?
