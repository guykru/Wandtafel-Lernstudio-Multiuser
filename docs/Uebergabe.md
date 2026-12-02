# Wandtafel Lernstudio – Übergabe

Stand: 2.12.2026, nach Prüfung 14 (PR 89, veröffentlicht). Dieses Dokument sagt der nächsten Sitzung, wo die Arbeit steht. Es liegt an zwei Orten mit gleichem Inhalt: `docs/Uebergabe.md` im Repository (für Claude Code) und «Wandtafel Lernstudio – Übergabe» im claude.ai-Projekt «Learning Tool» (für Chats). Wer arbeitet, ersetzt es am Ende durch den neuen Stand.

## Arbeitsteilung (Entscheid Guy, 2.12.2026)

- **Weiterentwicklung:** in Chats im Projekt «Learning Tool».
- **Prüfungen:** in Claude Code – prüfen, alle Befunde mit Tests beheben, nachprüfen lassen, per PR auf `main` zusammenführen.
- **Veröffentlichen:** nur aus einem Chat im Projekt («Veröffentliche PR N»). Claude Code trägt nach dem Merge hier unter «Zu veröffentlichen» die PR-Nummer ein.
- Einzelheiten in `CLAUDE.md`, Abschnitt «Wo die Arbeit stattfindet».

## So beginnt eine Sitzung

- **Chat:** `add_repo` mit guykru/Wandtafel-Lernstudio (Zugriff «push»), klonen nach `/home/claude/wandtafel`, `npm install`, `CLAUDE.md` und dieses Dokument lesen. Meldet `register_repo_root` einen anderen Pfad, `CLAUDE.md` direkt lesen.
- **Claude Code:** `npm install`, `CLAUDE.md` und `docs/Uebergabe.md` lesen.

## Stand

- `main` nach PR 89 (Prüfung 14). Veröffentlicht ist Version `1796219312-d0dd` (PR 89, am 2.12.2026 aus einem Chat).
- Tests: 1757 grün (zwei volle Läufe), Lint sauber, `src/app.js` 449 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5.

## Zu veröffentlichen

- Nichts offen (PR 89 veröffentlicht, Projekt-Dokumente angeglichen).

## Hinweise für Prüfungen

- Browser-Harness für Messungen (nicht im Repository): Python-Playwright mit `channel="chrome"`, lokaler Server aus dem Repository, `index.html` ausliefern, `window.claude` per Init-Script durch Attrappen für Datenbank, Claude und Stimme ersetzen, je Bild z. B. `getComputedStyle(ptr).transform` und `scrollLeft` aufzeichnen.
- Prüfung 13 und 14 haben nicht gemessen: echtes Browser-Vollbild, Systemstimme, «Ablauf abspielen» am Schrittende, echte Touch-Geräte.

## Offene Punkte für Guy

- **Abschlusskarte:** Der Text heisst jetzt «… sind jetzt in der Wiederholung» statt «… kommen ab morgen wieder», weil neue Karten im Modus «Lernen» sofort fällig sind. Sollen neue Karten wirklich erst ab morgen kommen, wäre das eine Änderung des Verhaltens: Entscheid offen.
- **Schmale Fenster:** Der Rahmen der Tafel folgt neu der Kreide (statt sofort zum Ziel zu rollen). Im Browser gemessen, auf einem echten iPad oder Handy noch nicht angesehen.
- Weg 2: Entscheide noch offen.
- Mockup-Artefakte «Mockup Erklärtext» und «Mockup Recherche-Task in den Einstellungen» (https://claude.ai/artifact/Xfd4JSBP94dJMK63oYKrBz) bestehen noch.

## Nächstes Vorhaben: Prüfung 15 (in Claude Code, Auftrag Guy vom 2.12.2026)

«Die App nochmals unabhängig prüfen und alle Probleme beheben.» Vorgehen wie Prüfung 13 und 14 (siehe «Neuerungen 2»):

1. Drei unabhängige Prüfer (Subagenten, Opus) parallel, nur lesen, je ein Bereich: Daten, Speicher und Erzeugen; Lernen und Üben; Lektion, Tafel, Kreide und Oberfläche (im echten Browser). Bericht mit Schwere, Stelle, Beleg und Vorschlag.
2. Besonders ansehen, was in Prüfung 13 und 14 neu kam: `store.saveEdit`, `store.remapSeen`, `stepMap`, Quellen mit Kennung `check`, «Gewusst» einmal pro Tag, Rahmen folgt der Kreide auf schmalen Fenstern, Zähler der Umstellungen beim Recherche-Task.
3. Nachholen, was bisher nicht gemessen wurde, soweit im Browser möglich: Browser-Vollbild, «Ablauf abspielen» am Schrittende.
4. Alle Befunde beheben, je mit Test (rot → grün) in `tests/pruefung15.test.js`; Darstellung und Bewegung im Browser nachmessen.
5. Unabhängiger Nachprüfer über den ganzen Branch, dessen Befunde ebenfalls beheben.
6. Volle Suite zweimal grün, PR auf `main`, `docs/Neuerungen-2.md` (Abschnitt «Prüfung 15») und dieses Dokument nachführen, unter «Zu veröffentlichen» die PR-Nummer eintragen und Guy «Veröffentlichen: PR N» melden.
