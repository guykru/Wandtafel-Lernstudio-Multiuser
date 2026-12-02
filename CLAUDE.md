# Wandtafel Lernstudio – Regeln für Claude

Persönliche Lern-App von Guy (Schweiz). Läuft als Artefakt in claude.ai (Datenbank, Claude-Aufrufe, Vorlesen, Diktat, Connector «Claude Code Remote»). Vanilla-JS, keine Build-Stufe. Diese Datei gilt für jede Arbeit an diesem Repository.

## Wo die Arbeit stattfindet

- Entwickelt, veröffentlicht und dokumentiert wird in Chats im claude.ai-Projekt **«Learning Tool»**. Claude Code kann die App nicht veröffentlichen (mehrere Dateien, Datenbank, Claude-Aufrufe, Vorlesen); geprüft am 2.12.2026.
- **Prüfungen immer in einem neuen Chat** (Entscheid Guy, 2.12.2026): Verlangt Guy in einem laufenden Chat eine Prüfung der App, nicht dort prüfen, sondern den Auftrag in die Übergabe schreiben und den Einstiegstext geben. Ausnahme: Guy sagt ausdrücklich, es solle im laufenden Chat geschehen.
- **Ein Chat pro grösserem Vorhaben.** Wird ein Verlauf lang oder beginnt ein neues Vorhaben: Übergabe in «Wandtafel Lernstudio – Übergabe» schreiben (Stand, offene Punkte, nächster Schritt) und Guy einen fertigen Einstiegstext für den neuen Chat geben. Claude kann keine Chats selbst anlegen.
- Neuer Chat: Repository über `add_repo` (guykru/Wandtafel-Lernstudio, Zugriff «push») holen, klonen, diese Datei und die Übergabe lesen.

## Arbeitsweise (Superpowers)

- Jede Änderung in einem Worktree: `git worktree add .worktrees/pNN -b <branch>`, danach `ln -s ../../node_modules node_modules` im Worktree.
- Tests zuerst: Test schreiben, rot sehen, beheben, grün sehen. Ohne Test gilt ein Fehler nicht als behoben.
- Grössere Änderungen: unabhängiger Prüfer (Subagent, Opus) vor dem Merge; Befunde mit Test beheben.
- Vor dem Merge die volle Suite frisch laufen lassen, bei Zeitfragen zweimal.
- Merge immer über einen Pull Request, danach Worktree und Branch aufräumen.
- Darstellung (Layout, Bewegung) zusätzlich im echten Browser nachmessen (Playwright, `channel="chrome"`); die Test-DOM kennt keine Stilberechnung.
- Vor sichtbaren Neuerungen zuerst ein Mockup zeigen und Guys Zustimmung abwarten.
- Fehlerbehebungen: zuerst die Ursache finden, nicht das Symptom flicken.

## Befehle

- Abhängigkeiten: `npm install` (nur beim ersten Klonen).
- Tests: `timeout 118 npm test > /tmp/t.log 2>&1; grep -E "^# (pass|fail)|^not ok" /tmp/t.log` – alle grün.
- Lint: `npx --no-install eslint --quiet src` – keine Fehler.
- `src/app.js` bleibt unter 450 Zeilen.
- Tests warten auf Ergebnisse (`waitFor`), nicht auf feste Zeiten.

## Pull Requests und Commits

- PR: `gh api repos/guykru/Wandtafel-Lernstudio/pulls -f title=… -f head=<branch> -f base=main -f body=… --jq .number`
- Merge: `gh api -X PUT repos/guykru/Wandtafel-Lernstudio/pulls/<N>/merge -f merge_method=merge`
- Commit- und PR-Texte auf Deutsch; die Zuschreibungszeilen der Sitzung anhängen.

## Veröffentlichen

- Nach dem Merge auf `main`, nur aus einem claude.ai-Chat mit den Artefakt-Werkzeugen.
- App: Slug `3f8ccbf5-6b8b-4b33-9ed9-f66226036b07` (https://claude.ai/artifact/8r9jTsWE4CfuoVmUGti6tE).
- Ablauf: `get_artifact` → `version` als `base_version`; `publish_files` (Modus patch) mit allen geänderten Dateien aus `src/` und `styles.css` (`as` = Pfad im Repository).
- Neue Berechtigungen (Connector-Werkzeuge usw.) nur nach Rückfrage; EINRICHTUNG.md nachführen.

## Feste Regeln der App

- **Ruhe:** «Ruhige Darstellung», Animationen aus oder «Bewegung reduzieren» = keinerlei Bewegung, auch keine Übergänge.
- **Kein fleXunite-Logo** (das Design «fleXunite» bleibt, nur ohne Logo).
- **Recherche-Task:** geplanter Task `trig_01SsHqvTyHF6WwJgvdBoimss`, immer Modell Opus 5.5 (`claude-opus-5-5`), bei `update_trigger` das Modell immer mitgeben. Standard «Nur von Hand» (Zeitplan `CRON_TZ=Europe/Zurich 0 0 29 2 *`); «Automatisch» = `CRON_TZ=Europe/Zurich 0 7-22/3 * * *`.
- **Quellen** für Lektionen und Recherche: Hersteller, Wissenschaft, renommierte Fach-Blogs. Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora zählen nie als Quelle.
- **Texte:** Deutsch, Schweizer Schreibweise (ss statt ß), knapp. Englisch über `src/i18n-en.js` (neue Texte dort ergänzen, “” statt «»).
- **Barrierefreiheit:** Tastatur und Vorleseprogramme müssen funktionieren; der Fokus geht nach Aktionen nicht verloren.

## Dokumentation

- Nach jeder Änderung `docs/Neuerungen-2.md` nachführen (neuer Abschnitt mit PR-Nummer), bei geänderter Bedienung auch `docs/Stand-und-Bedienung.md`.
- Danach die Projekt-Dokumente im claude.ai-Projekt mit `project_write` aus der Datei aktualisieren (Datei vorher ganz lesen):
  - `claude/Wandtafel Lernstudio – Neuerungen 2.md` ← `docs/Neuerungen-2.md`
  - `claude/Wandtafel Lernstudio – Stand und Bedienung.md` ← `docs/Stand-und-Bedienung.md`
- Technik im Überblick: `docs/Technik-und-Verlauf.md`. Ältere Neuerungen (bis PR 77): `docs/Neuerungen.md`.

## Mit Guy

- Antworten kurz, Deutsch, Schweizer Schreibweise, strukturiert.
- Fertige Ergebnisse statt Zwischenberichte; am Schluss sagen, was veröffentlicht und dokumentiert ist.
- Entscheide, die sich nicht rückgängig machen lassen oder Kontingent kosten, vorher fragen.
