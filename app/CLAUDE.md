# Wandtafel Lernstudio – Regeln für Claude

Persönliche Lern-App von Guy (Schweiz). Läuft als Artefakt in claude.ai (Datenbank, Claude-Aufrufe, Vorlesen, Diktat, Connector «Claude Code Remote»). Vanilla-JS, keine Build-Stufe. Diese Datei gilt für jede Arbeit an diesem Repository.

## Wo die Arbeit stattfindet (Entscheid Guy, 2.12.2026)

- **Weiterentwicklung:** in Chats im claude.ai-Projekt **«Learning Tool»**, ein Chat pro grösserem Vorhaben. Wird ein Verlauf lang oder beginnt ein neues Vorhaben: Übergabe schreiben und Guy einen Einstiegstext für den neuen Chat geben (Claude kann keine Chats selbst anlegen).
- **Prüfungen:** in **Claude Code** (Cloud-Sitzung oder Desktop-App). Claude Code prüft unabhängig (Subagenten), behebt alle Befunde mit Tests, lässt nachprüfen und führt per PR auf `main` zusammen. Verlangt Guy in einem Chat eine Prüfung, dort nicht prüfen: den Auftrag in die Übergabe schreiben und Guy den Einstiegstext für Claude Code geben.
- **Veröffentlichen:** nur aus einem Chat im Projekt. Claude Code kann die App nicht veröffentlichen (mehrere Dateien, Datenbank, Claude-Aufrufe, Vorlesen; geprüft am 2.12.2026). Claude Code meldet nach dem Merge: «Veröffentlichen: PR N» und trägt das in `docs/Uebergabe.md` ein; Guy gibt den Auftrag in einem Chat («Veröffentliche PR N»).
- **Übergabe an zwei Orten, gleicher Inhalt:** `docs/Uebergabe.md` im Repository (liest Claude Code) und das Projekt-Dokument «Wandtafel Lernstudio – Übergabe» (liest ein Chat). Wer arbeitet, führt die Fassung nach, die er erreicht; der veröffentlichende Chat gleicht das Projekt-Dokument an `docs/Uebergabe.md` an.
- Nie zwei Orte gleichzeitig an der App arbeiten lassen (Chat und Claude Code); zuerst fertig zusammenführen.
- **Einstieg Chat:** Repository über `add_repo` (guykru/Wandtafel-Lernstudio, Zugriff «push») holen, klonen, `npm install`, diese Datei und die Übergabe lesen.
- **Einstieg Claude Code:** Repository ist schon da; `npm install`, diese Datei und `docs/Uebergabe.md` lesen. Projekt-Dokumente im claude.ai-Projekt sind dort nicht erreichbar: nur `docs/` im Repository nachführen.

## Arbeitsweise (Superpowers)

- Jede Änderung in einem Worktree: `git worktree add .worktrees/pNN -b <branch>`, danach `ln -s ../../node_modules node_modules` im Worktree.
- Tests zuerst: Test schreiben, rot sehen, beheben, grün sehen. Ohne Test gilt ein Fehler nicht als behoben.
- Unabhängige Prüfungen nur nach grösseren Paketen, mit 3 Prüfern (Subagenten) auf Fable 5.2. Claude startet sie nicht selbst, sondern erinnert Guy, wenn eine fällig scheint. Befunde mit Test beheben.
- **Modellwahl (Entscheid Guy, 24.12.2026):** immer Opus 5.6 (`claude-opus-5-6`), für alles ausser unabhängigen Prüfungen. Unabhängige Prüfungen immer mit Fable 5.2 (`claude-fable-5-2`), ohne Ausweichmodell.
- Vor dem Merge die volle Suite frisch laufen lassen, bei Zeitfragen zweimal.
- Merge immer über einen Pull Request, danach Worktree und Branch aufräumen.
- Darstellung (Layout, Bewegung) zusätzlich im echten Browser nachmessen (Playwright, `channel="chrome"`); die Test-DOM kennt keine Stilberechnung.
- Vor sichtbaren Neuerungen zuerst ein Mockup zeigen und Guys Zustimmung abwarten.
- Fehlerbehebungen: zuerst die Ursache finden, nicht das Symptom flicken.

## Befehle

- Abhängigkeiten: `npm install` (nur beim ersten Klonen).
- Tests (Suite dauert rund 140 s bei 3450 Tests, gemessen 16.12.2026): `timeout 300 npm test > /tmp/t.log 2>&1; grep -E "^# (pass|fail)|^not ok" /tmp/t.log` – alle grün.
- Lint: `npx --no-install eslint --quiet src` – keine Fehler.
- `src/app.js` bleibt unter 450 Zeilen, **ohne** das mit langen Zeilen zu erkaufen: Neue Zeilen höchstens 160 Zeichen (`tests/zeilenlaenge.test.js` sperrt nach unten; Basis `tests/zeilenlaenge-basis.json`, Stand 16.12.2026). Kein Massen-Umbruch alter Zeilen (Konflikte beim Übertrag ins Multiuser-Repo).
- Tests warten auf Ergebnisse (`waitFor`), nicht auf feste Zeiten.

## Pull Requests und Commits

- **Zusammenarbeit im Repository `guykru/wandtafel-lernstudio-multiuser` (Entscheid Guy, 8.12.2026), geht allem hier vor:** Regeln in `CONTRIBUTING.md` und `CLAUDE.md` im Hauptordner. Jede Arbeit hat ein zugewiesenes Issue mit Bereich und Dateien; nie in einem Bereich arbeiten, der dem anderen zugewiesen ist. Nie direkt auf `main` pushen, nur Branch und PR. Zusammenführen: PRs von Guy (und von Claude für Guy) nach grüner Action «Tests» ohne «Approve» von Albrecht (Entscheid Guy, 15.12.2026); PRs von Albrecht erst nach «Approve» von Guy, Claude führt sie ohne diese Freigabe nicht zusammen.
- PR: `gh api repos/guykru/Wandtafel-Lernstudio/pulls -f title=… -f head=<branch> -f base=main -f body=… --jq .number`
- Merge: `gh api -X PUT repos/guykru/Wandtafel-Lernstudio/pulls/<N>/merge -f merge_method=merge`
- Commit- und PR-Texte auf Deutsch; die Zuschreibungszeilen der Sitzung anhängen.

## Veröffentlichen

- Nach dem Merge auf `main`, nur aus einem claude.ai-Chat mit den Artefakt-Werkzeugen.
- App: Slug `3f8ccbf5-6b8b-4b33-9ed9-f66226036b07` (https://claude.ai/artifact/8r9jTsWE4CfuoVmUGti6tE).
- Ablauf: `get_artifact` → `version` als `base_version`; `publish_files` (Modus patch) mit allen geänderten Dateien aus `src/`, `vendor/` und `styles.css` (`as` = Pfad im Repository).
- Neue Berechtigungen (Connector-Werkzeuge usw.) nur nach Rückfrage; EINRICHTUNG.md nachführen.

## Feste Regeln der App

- **Ruhe:** «Ruhige Darstellung», Animationen aus oder «Bewegung reduzieren» = keinerlei Bewegung, auch keine Übergänge.
- **Kein fleXunite-Logo** (das Design «fleXunite» bleibt, nur ohne Logo).
- **Recherche-Task:** geplanter Task `trig_015bdWM4QxBAXc5r1M4ea2PY` (seit 4.12.2026, ausserhalb des Projekts, ohne feste Sitzung; frühere IDs `trig_011QbDnpoVS3zoEpTh9i7yUz` (Projekt-Task, aus der App nicht startbar, gelöscht) und `trig_01SsHqvTyHF6WwJgvdBoimss`), immer Modell Opus 5.6 (`claude-opus-5-6`, Entscheid Guy, 22.12.2026), bei `update_trigger` das Modell immer mitgeben. Standard «Nur von Hand» (Zeitplan `CRON_TZ=Europe/Zurich 0 0 29 2 *`); «Automatisch» = `CRON_TZ=Europe/Zurich 0 7-22/3 * * *`.
- **Quellen** für Lektionen und Recherche: Hersteller, Wissenschaft, renommierte Fach-Blogs. Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora zählen nie als Quelle.
- **Texte:** Deutsch, Schweizer Schreibweise (ss statt ß), knapp. Englisch über `src/i18n-en.js` (neue Texte dort ergänzen, “” statt «»).
- **Anbieter-neutral (Entscheid Guy, 8.12.2026):** In sichtbaren Texten «die KI», «KI-Wissen», «natürliche Stimme» (Englisch “the AI”) statt «Claude». Die App läuft auch auf der Wandtafel-Plattform (`guykru/wandtafel-lernstudio-multiuser`, Ordner `app/`) mit frei wählbarem KI-Anbieter; neutrale Texte halten den Übertrag dorthin konfliktfrei. Dateien nur aus `src/`, `vendor/`, `styles.css`, `index.html` laden, nichts von fremden Servern.
- **Barrierefreiheit:** Tastatur und Vorleseprogramme müssen funktionieren; der Fokus geht nach Aktionen nicht verloren.

## Sicherheit (Entscheid Guy, 6.12.2026)

- Sicherheitsfragen prüft und entscheidet Claude selbst, ohne Rückfrage; im Zweifel die sicherere Variante. Gemeldet wird nur das Ergebnis. Rückfrage bleibt bei: sichtbar anderer Bedienung, Datenverlust, neuen Berechtigungen.
- Checkliste und Bedrohungsbild: `docs/Sicherheit.md`. Bei jeder Änderung, die fremde Inhalte anzeigt, speichert, einliest oder an Claude gibt, die Liste durchgehen und einen Test in `tests/sicherheit.test.js` ergänzen.
- `tests/sicherheit.test.js` läuft in der Suite mit und sperrt u. a. `innerHTML`, `eval` und Selektoren aus Daten im ganzen `src/`.

## Dokumentation

- Nach jeder Änderung `docs/Neuerungen-3.md` nachführen (neuer Abschnitt mit PR-Nummer), bei geänderter Bedienung auch `docs/Stand-und-Bedienung.md`.
- In einem Chat (nicht in Claude Code) danach die Projekt-Dokumente im claude.ai-Projekt mit `project_write` aus der Datei aktualisieren (Datei vorher ganz lesen), spätestens beim Veröffentlichen:
  - `claude/Wandtafel Lernstudio – Neuerungen 3.md` ← `docs/Neuerungen-3.md`
  - `claude/Wandtafel Lernstudio – Stand und Bedienung.md` ← `docs/Stand-und-Bedienung.md`
  - `claude/Wandtafel Lernstudio – Übergabe.md` ← `docs/Uebergabe.md`
- Technik im Überblick: `docs/Technik-und-Verlauf.md`. Ältere Neuerungen: `docs/Neuerungen.md` (bis PR 77) und `docs/Neuerungen-2.md` (PR 78 bis PR 98).

## Mit Guy

- Antworten kurz, Deutsch, Schweizer Schreibweise, strukturiert.
- **Nur Wichtiges melden (Entscheid Guy, 4.12.2026), gilt für Chat, Cowork und Claude Code:** keine Zwischenberichte, kein Erzählen der Schritte, keine Wiederholung von Bekanntem. Gemeldet werden nur Ergebnisse, Entscheide, die Guy treffen muss, Fragen und Probleme. Ziel: keine Tokens verschwenden.
- **Einstiegstexte und alle Anweisungen an Claude Code** (auch für einen neuen Chat) immer in einem Codeblock, damit Guy sie sofort kopieren kann.
- Fertige Ergebnisse statt Zwischenberichte; am Schluss sagen, was veröffentlicht und dokumentiert ist.
- Entscheide, die sich nicht rückgängig machen lassen oder Kontingent kosten, vorher fragen.
