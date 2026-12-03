# Wandtafel Lernstudio – Übergabe

Stand: 3.12.2026, PR 98 (PDF-Import) veröffentlicht; Prüfung 16 läuft in einer eigenen Claude-Code-Sitzung. Dieses Dokument sagt der nächsten Sitzung, wo die Arbeit steht. Es liegt an zwei Orten mit gleichem Inhalt: `docs/Uebergabe.md` im Repository (für Claude Code) und «Wandtafel Lernstudio – Übergabe» im claude.ai-Projekt «Learning Tool» (für Chats). Wer arbeitet, ersetzt es am Ende durch den neuen Stand.

## Arbeitsteilung (Entscheid Guy, 2.12.2026)

- **Weiterentwicklung:** in Chats im Projekt «Learning Tool».
- **Prüfungen:** in Claude Code – prüfen, alle Befunde mit Tests beheben, nachprüfen lassen, per PR auf `main` zusammenführen.
- **Veröffentlichen:** nur aus einem Chat im Projekt («Veröffentliche PR N»). Claude Code trägt nach dem Merge hier unter «Zu veröffentlichen» die PR-Nummer ein.
- Einzelheiten in `CLAUDE.md`, Abschnitt «Wo die Arbeit stattfindet».

## So beginnt eine Sitzung

- **Chat:** `add_repo` mit guykru/Wandtafel-Lernstudio (Zugriff «push»), klonen nach `/home/claude/wandtafel`, `npm install`, `CLAUDE.md` und dieses Dokument lesen. Meldet `register_repo_root` einen anderen Pfad, `CLAUDE.md` direkt lesen.
- **Claude Code:** `npm install`, `CLAUDE.md` und `docs/Uebergabe.md` lesen.

## Stand

- `main` nach PR 98 (PDF-Import repariert). Veröffentlicht ist Version `1796297492-3499` (PR 98). Tests beim Veröffentlichen: 1803 grün, zwei volle Läufe.
- Tests: 1803 grün (zwei volle Läufe, PR 98), Lint sauber, `src/app.js` 449 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5.
- GitHub: nur noch Branch `main` (alte Branches am 2.12.2026 von Guy gelöscht); «Automatically delete head branches» ist an, Branches zusammengeführter PRs verschwinden von selbst. Sitzungen dürfen keine Branches löschen (Proxy-Sperre).

## Zu veröffentlichen

- Nichts offen. PR 98 am 3.12.2026 aus einem Chat veröffentlicht (Version `1796297492-3499`): `src/sources.js`, `src/i18n-en.js` sowie neu `vendor/pdfjs/pdf.min.js` und `vendor/pdfjs/pdf.worker.min.js` (vor dem Hochladen mit pdfjs-dist@3.11.174 aus npm verglichen: identisch). Projekt-Dokumente angeglichen.
- Noch offen: Guy liest in der echten Seite ein PDF ein; der Text muss ankommen. Aus dem Chat lässt sich die veröffentlichte Seite nicht bedienen.

## Nächstes Vorhaben: Prüfung 16 (Auftrag Guy, 3.12.2026)

Die App nochmals unabhängig und vollständig testen, in Claude Code.

- **Umfang:** ganze App (`src/`, `styles.css`, `index.html`), nicht nur die letzten Änderungen. Schwerpunkte: die neue Wahl der Claude-Stimme samt Probehören und Ausweichen auf die eingebaute Stimme (PR 94), Sprache neuer Lektionen bei englischer Oberfläche, Lektionen mit Abzweigungen und Entwürfen (Prüfung 12), Abgleich zwischen Fenstern, Sicherung und Import, Karteikarten und Wiederholung, Recherche-Task-Einstellungen, Barrierefreiheit (Tastatur, Fokus, Vorleseprogramme), ruhige Modi ohne jede Bewegung.
- **Vorgehen:** unabhängige Prüfer (Subagenten, Opus) mit frischem Blick; Darstellung und Bewegung zusätzlich im echten Chrome messen (Harness siehe «Hinweise für Prüfungen»), auch bei 390 px und mit gedrosselter CPU.
- **Befunde:** jeden mit Test beheben (rot → grün), danach nachprüfen lassen. Offene Entscheide unter «Offene Punkte für Guy» nicht ändern, nur melden, falls neue Befunde sie betreffen. Sichtbare Neuerungen nicht bauen, sondern als Vorschlag melden.
- **Abschluss:** volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen; Merge per PR; `docs/Neuerungen-2.md` (Abschnitt Prüfung 16) und diese Übergabe nachführen; unter «Zu veröffentlichen» die PR-Nummer eintragen und Guy «Veröffentlichen: PR N» melden.
- **Hinweis:** In Cloud-Sitzungen kann der Klon verkürzt sein (`--depth`). Vor Aussagen der Art «Commits nicht auf main» mit `git fetch --unshallow` die volle Geschichte holen.

## Danach: Recherche für Lektionen aus eigenen Unterlagen (Auftrag Guy an Claude Code, 3.12.2026)

Ausnahme zur Arbeitsteilung, von Guy am 3.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Mockup und Design sind in einem Chat entstanden und freigegeben.

- **Beginn:** erst nachdem Prüfung 16 auf `main` zusammengeführt ist (nie zwei Arbeiten gleichzeitig an der App).
- **Grundlage:** `docs/superpowers/specs/2026-12-03-recherche-unterlagen-design.md` (Design, verbindlich) und `docs/mockups/recherche-unterlagen/` (Mockup; gewählt ist **Variante B**, Datei `VarianteB.dc.html`; `Main.dc.html` zeigt Knopf und Dialog, `Wandtafel.dc.html` die Wandtafel). Die Festlegungen 1 bis 6 im Design gelten als übernommen.
- **Kurz:** Lektionen mit `sourceType: "document"` (ohne eigene Bilder) bekommen «Gründlich recherchieren». Ein Dialog zeigt die Suchbegriffe zur Bestätigung; ein neuer Auftragstyp `verify` nach dem Muster von `check` liefert ein Ergebnis im Warteschlangen-Eintrag, die App prüft es und legt es an die Lektion. Der Task ändert `lessons/{id}` nie. Kein Wort der Unterlage geht ins Web, nur die bestätigten Begriffe.
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan schreiben (`docs/superpowers/plans/`), Worktree, Tests zuerst, Darstellung im echten Chrome nachmessen (alle fünf Designs, 390 px, ruhige Modi ohne Bewegung), unabhängiger Prüfer (Subagent, Opus), Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-2.md` (neuer Abschnitt mit PR-Nummer), `docs/Stand-und-Bedienung.md` (Bedienung und die Grenze der Vertraulichkeit: Anweisung im Task-Text plus Begriffsprüfung in der App, keine technische Sperre), `EINRICHTUNG.md` (neuer Task-Text), englische Texte in `src/i18n-en.js`.
- **Nicht in Claude Code:** veröffentlichen und den geplanten Task ändern. Nach dem Merge hier unter «Zu veröffentlichen» eintragen: PR-Nummer, geänderte Dateien, und dass der Task `trig_01SsHqvTyHF6WwJgvdBoimss` den neuen Text aus `task/queue-prompt.md` braucht (Modell Opus 5.5 mitgeben). Guy melden: «Veröffentlichen: PR N».
- **Offene Fragen:** nicht selbst entscheiden, was das Design nicht regelt und sichtbar ist; hier unter «Offene Punkte für Guy» melden.
