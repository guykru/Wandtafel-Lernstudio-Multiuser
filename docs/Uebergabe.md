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

## Danach: Recherche für Lektionen aus eigenen Unterlagen (Entscheid Guy, 3.12.2026)

- **Ort:** in einem Chat im Projekt, erst nachdem Prüfung 16 zusammengeführt ist. Nicht in Claude Code.
- **Ziel:** Lektionen aus eigenen Unterlagen (PDF, Text, Bilder) sollen bei Bedarf «Gründlich recherchieren» bekommen. Heute fehlt der Knopf dort bewusst, weil die Recherche die Schritte durch Webquellen ersetzen würde.
- **Gewählter Umfang:** Die Unterlage bleibt der Kern. Die Schritte aus der Unterlage bleiben; die Recherche prüft sie gegen Hersteller-Quellen, markiert Veraltetes und ergänzt aktuelle Probleme, «In der Praxis» und Quellen.
- **Vorgehen:** zuerst ein Mockup (Knopf, Hinweis, wie Veraltetes markiert wird), Zustimmung von Guy abwarten, dann Tests zuerst, Prüfer, PR, veröffentlichen.
- **Zu klären im Mockup:** Eigene Unterlagen können vertraulich sein; der Recherche-Task darf Inhalte der Unterlage nicht an fremde Adressen geben (nur Suchbegriffe). «Alle Lektionen erneuern» lässt Unterlagen weiterhin aus.
