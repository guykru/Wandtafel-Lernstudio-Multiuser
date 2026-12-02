# Wandtafel Lernstudio – Übergabe

Stand: 2.12.2026, nach der Wahl der Claude-Stimme (PR 94). Dieses Dokument sagt der nächsten Sitzung, wo die Arbeit steht. Es liegt an zwei Orten mit gleichem Inhalt: `docs/Uebergabe.md` im Repository (für Claude Code) und «Wandtafel Lernstudio – Übergabe» im claude.ai-Projekt «Learning Tool» (für Chats). Wer arbeitet, ersetzt es am Ende durch den neuen Stand.

## Arbeitsteilung (Entscheid Guy, 2.12.2026)

- **Weiterentwicklung:** in Chats im Projekt «Learning Tool».
- **Prüfungen:** in Claude Code – prüfen, alle Befunde mit Tests beheben, nachprüfen lassen, per PR auf `main` zusammenführen.
- **Veröffentlichen:** nur aus einem Chat im Projekt («Veröffentliche PR N»). Claude Code trägt nach dem Merge hier unter «Zu veröffentlichen» die PR-Nummer ein.
- Einzelheiten in `CLAUDE.md`, Abschnitt «Wo die Arbeit stattfindet».

## So beginnt eine Sitzung

- **Chat:** `add_repo` mit guykru/Wandtafel-Lernstudio (Zugriff «push»), klonen nach `/home/claude/wandtafel`, `npm install`, `CLAUDE.md` und dieses Dokument lesen. Meldet `register_repo_root` einen anderen Pfad, `CLAUDE.md` direkt lesen.
- **Claude Code:** `npm install`, `CLAUDE.md` und `docs/Uebergabe.md` lesen.

## Stand

- `main` nach PR 94 (Wahl der Claude-Stimme). Veröffentlicht ist Version `1796219312-d0dd` (PR 89); PR 92 und PR 94 sind noch nicht veröffentlicht.
- Tests: 1797 grün (zwei volle Läufe), Lint sauber, `src/app.js` 449 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5.

## Zu veröffentlichen

- **PR 92** (Prüfung 15) und **PR 94** (Wahl der Claude-Stimme), gemeinsam: alle geänderten Dateien in `src/` und `styles.css` seit `d1ff789` (`git diff --name-only d1ff789..<Merge von PR 94> -- src styles.css`). Danach im Projekt die Dokumente «Neuerungen 2», «Stand und Bedienung» und «Übergabe» aus `docs/` angleichen. Keine neuen Berechtigungen.

## Hinweise für Prüfungen

- Browser-Harness für Messungen (nicht im Repository): Python-Playwright mit `channel="chrome"`, lokaler Server aus dem Repository, `index.html` ausliefern, `window.claude` per Init-Script durch Attrappen für Datenbank, Claude und Stimme ersetzen, je Bild z. B. `getComputedStyle(ptr).transform` und `scrollLeft` aufzeichnen.
- Prüfung 15 hat Browser-Vollbild und «Ablauf abspielen» gemessen. Weiterhin nicht gemessen: Systemstimme, echte Touch-Geräte.
- Messskripte von Prüfung 15 (nicht im Repository): Menü «Mehr» über 600–1300 px, Ablauf-Punkt im Rahmen bei 390 px, keine Bewegung in der Pause bzw. in den ruhigen Modi.

## Offene Punkte für Guy

- **Pause und Ablauf am Schrittende (Prüfung 15):** Die Pause hält den wandernden Punkt am Schrittende nicht an (so seit Prüfung 8 gewollt), die Kreide schon. Soll auch der Ablauf anhalten?

- **Abschlusskarte:** Der Text heisst jetzt «… sind jetzt in der Wiederholung» statt «… kommen ab morgen wieder», weil neue Karten im Modus «Lernen» sofort fällig sind. Sollen neue Karten wirklich erst ab morgen kommen, wäre das eine Änderung des Verhaltens: Entscheid offen.
- **Schmale Fenster:** Der Rahmen der Tafel folgt neu der Kreide (statt sofort zum Ziel zu rollen). Im Browser gemessen, auf einem echten iPad oder Handy noch nicht angesehen.
- **Claude-Stimme probehören:** Welche der vier Stimmen (Weich, Luftig, Klar, Rund) Deutsch ohne englischen Akzent liest, entscheidet Guy nach dem Veröffentlichen in Einstellungen → «Stimme und Wiedergabe». Liest keine akzentfrei, wäre der verworfene Schalter «Deutsche Lektionen mit der eingebauten Stimme» der nächste Weg (Mockup: https://claude.ai/artifact/HKoRPNkbEDXpLoVvsZxe6K, Fassung 1).
- Branch `claude/stimme-wahl` auf GitHub ist ein versehentlicher Doppel des Branchs von PR 94 (gleiche Commits); Claude Code durfte ihn nicht löschen. Kann auf GitHub gelöscht werden.
- Weg 2: Entscheide noch offen.
- Mockup-Artefakte «Mockup Erklärtext» und «Mockup Recherche-Task in den Einstellungen» (https://claude.ai/artifact/Xfd4JSBP94dJMK63oYKrBz) bestehen noch.

## Nächstes Vorhaben

Keines festgelegt. Prüfung 15 (PR 92) und die Wahl der Claude-Stimme (PR 94) sind erledigt, beide noch zu veröffentlichen.
