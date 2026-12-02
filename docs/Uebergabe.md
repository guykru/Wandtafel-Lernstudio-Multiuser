# Wandtafel Lernstudio – Übergabe

Stand: 2.12.2026, nach Prüfung 15 (PR 92). Dieses Dokument sagt der nächsten Sitzung, wo die Arbeit steht. Es liegt an zwei Orten mit gleichem Inhalt: `docs/Uebergabe.md` im Repository (für Claude Code) und «Wandtafel Lernstudio – Übergabe» im claude.ai-Projekt «Learning Tool» (für Chats). Wer arbeitet, ersetzt es am Ende durch den neuen Stand.

## Arbeitsteilung (Entscheid Guy, 2.12.2026)

- **Weiterentwicklung:** in Chats im Projekt «Learning Tool».
- **Prüfungen:** in Claude Code – prüfen, alle Befunde mit Tests beheben, nachprüfen lassen, per PR auf `main` zusammenführen.
- **Veröffentlichen:** nur aus einem Chat im Projekt («Veröffentliche PR N»). Claude Code trägt nach dem Merge hier unter «Zu veröffentlichen» die PR-Nummer ein.
- Einzelheiten in `CLAUDE.md`, Abschnitt «Wo die Arbeit stattfindet».

## So beginnt eine Sitzung

- **Chat:** `add_repo` mit guykru/Wandtafel-Lernstudio (Zugriff «push»), klonen nach `/home/claude/wandtafel`, `npm install`, `CLAUDE.md` und dieses Dokument lesen. Meldet `register_repo_root` einen anderen Pfad, `CLAUDE.md` direkt lesen.
- **Claude Code:** `npm install`, `CLAUDE.md` und `docs/Uebergabe.md` lesen.

## Stand

- `main` nach PR 92 (Prüfung 15). Veröffentlicht ist Version `1796223287-65bc` (PR 92).
- Tests: 1781 (in Claude Code zweimal grün; beim Veröffentlichen 1 wackliger Test, siehe unten), Lint sauber, `src/app.js` 449 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5.

## Zu veröffentlichen

- Nichts offen (PR 92 am 2.12.2026 aus einem Chat veröffentlicht, Version `1796223287-65bc`; Projekt-Dokumente angeglichen).

## Wackliger Test (beim Veröffentlichen von PR 92 gefunden)

- `tests/pruefung13.test.js`, «Oberfläche 3: Schmale Fenster – der Rahmen folgt der Kreide und rollt nicht sofort zum Ziel» (Zeile ~508): scheitert im vollen Lauf und auch einzeln etwa jedes dritte Mal (`expected 384, actual 0` bei «solange die Kreide noch im Bild ist, rollt nichts»). Unter Last immer: `node --import ./tests/tools/last.mjs --test --test-name-pattern="rollt nicht sofort zum Ziel" tests/pruefung13.test.js`.
- Ein Versuch, nur die Uhr (`Date.now`) im Test zu verlangsamen, reichte nicht (dann `actual 8`): Der Rahmen springt schon beim Auftrag `word(4, …)` zum Ziel. Ursache noch unklar (Verdacht: `follow` bekommt `ms` 0, z. B. weil `at` nach `calm()` fehlt, oder ein Zeitgeber aus `narrate-motion.js` endet zwischen den Bildern). Zuerst klären, ob nur der Test wackelt oder die App unter Last wirklich springt; dann beheben (Test oder App), mit Beleg unter Last.

## Hinweise für Prüfungen

- Browser-Harness für Messungen (nicht im Repository): Python-Playwright mit `channel="chrome"`, lokaler Server aus dem Repository, `index.html` ausliefern, `window.claude` per Init-Script durch Attrappen für Datenbank, Claude und Stimme ersetzen, je Bild z. B. `getComputedStyle(ptr).transform` und `scrollLeft` aufzeichnen.
- Prüfung 15 hat Browser-Vollbild und «Ablauf abspielen» gemessen. Weiterhin nicht gemessen: Systemstimme, echte Touch-Geräte.
- Messskripte von Prüfung 15 (nicht im Repository): Menü «Mehr» über 600–1300 px, Ablauf-Punkt im Rahmen bei 390 px, keine Bewegung in der Pause bzw. in den ruhigen Modi.

## Offene Punkte für Guy

- **Pause und Ablauf am Schrittende (Prüfung 15):** Die Pause hält den wandernden Punkt am Schrittende nicht an (so seit Prüfung 8 gewollt), die Kreide schon. Soll auch der Ablauf anhalten?

- **Abschlusskarte:** Der Text heisst jetzt «… sind jetzt in der Wiederholung» statt «… kommen ab morgen wieder», weil neue Karten im Modus «Lernen» sofort fällig sind. Sollen neue Karten wirklich erst ab morgen kommen, wäre das eine Änderung des Verhaltens: Entscheid offen.
- **Schmale Fenster:** Der Rahmen der Tafel folgt neu der Kreide (statt sofort zum Ziel zu rollen). Im Browser gemessen, auf einem echten iPad oder Handy noch nicht angesehen.
- Weg 2: Entscheide noch offen.
- Mockup-Artefakte «Mockup Erklärtext» und «Mockup Recherche-Task in den Einstellungen» (https://claude.ai/artifact/Xfd4JSBP94dJMK63oYKrBz) bestehen noch.

## Nächstes Vorhaben

Den wackligen Test oben klären und beheben (kleiner Auftrag für Claude Code). Danach der Auftrag «Stimme ohne englischen Akzent» (Guy hat den Auftragstext).
