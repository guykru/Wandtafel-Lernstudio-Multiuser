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

- `main` nach PR 94 (Wahl der Claude-Stimme). Veröffentlicht ist Version `1796223287-65bc` (PR 92); PR 94 ist noch nicht veröffentlicht.
- Tests: 1797 grün (drei volle Läufe), Lint sauber, `src/app.js` 449 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5.

## Zu veröffentlichen

- **PR 94** (Wahl der Claude-Stimme): alle geänderten Dateien in `src/` und `styles.css` seit dem Merge von PR 92 (`git diff --name-only 99b8f49..<Merge von PR 94> -- src styles.css`). Danach im Projekt die Dokumente «Neuerungen 2», «Stand und Bedienung» und «Übergabe» aus `docs/` angleichen. Keine neuen Berechtigungen.

## Wackliger Test (beim Veröffentlichen von PR 92 gefunden) – behoben mit PR 94, nachgeprüft mit PR 95

- `tests/pruefung13.test.js`, «Schmale Fenster – der Rahmen folgt der Kreide und rollt nicht sofort zum Ziel». Zwei Ursachen, beide im Test, gemessen (Messpunkte am Rollstand):
  - **«actual 0»:** Erzähler und Kreide rechnen Fahrten in Uhrzeit (`whereNow` in `src/narrate-motion.js`). Der Test liess nach `word(3)` (Fahrt a → c) kaum Zeit verstreichen; für ihre Uhr stand die Kreide noch bei a. Ohne Millisekundenwechsel bis `word(4)` (zurück zu a) war der Weg genau 0, also Fahrzeit 0 ms, und der Rahmen zentrierte sofort. Mit Wechsel war der Weg winzig, Fahrzeit mindestens 400 ms: grün.
  - **«actual 8»:** Unter Last dauerten die vier abgewarteten Bilder länger als die Fahrt; dann zeigte der Folger planmässig das Ziel mit 12 px Rand (Kasten a bei 20 px).
- Die App rechnet richtig (eine Kreide, die bei a steht, braucht nach a keine Fahrt; die Kreide fährt per CSS ebenfalls nach Uhrzeit).
- Behebung: `createNarrator`, `createBoard` und `createMotion` haben eine Uhr `now` (Standard `Date.now`); der Test gibt eine steuerbare mit und stellt sie nach der Fahrt zu c weiter. Belege: ohne Weiterstellen 3 von 3 rot (`actual 0`), alter Test unter Last (`tests/tools/last.mjs`) 4 von 4 rot (`actual 8`), neuer 6 von 6 grün unter Last, volle Suite dreimal grün.
- Nachgeprüft in Claude Code (PR 95): unter Last 20 von 20 grün; im echten Chrome mit 6-fach gedrosselter CPU bleibt die Kreide bei 390 px immer im Rahmen. Das Last-Werkzeug misst seither mit `performance.now()` (hält ein Test `Date.now` über ein `await` an, hing es sonst). PR 95 ändert nichts in `src/`.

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

Keines festgelegt. Der wacklige Test und der Auftrag «Stimme ohne englischen Akzent» sind mit PR 94 erledigt (noch zu veröffentlichen).
