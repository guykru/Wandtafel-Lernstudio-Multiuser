# Wandtafel Lernstudio – Übergabe

Stand: 3.12.2026, PR 98 (PDF-Import) zusammengeführt; Prüfung 16 läuft in einer eigenen Claude-Code-Sitzung. Dieses Dokument sagt der nächsten Sitzung, wo die Arbeit steht. Es liegt an zwei Orten mit gleichem Inhalt: `docs/Uebergabe.md` im Repository (für Claude Code) und «Wandtafel Lernstudio – Übergabe» im claude.ai-Projekt «Learning Tool» (für Chats). Wer arbeitet, ersetzt es am Ende durch den neuen Stand.

## Arbeitsteilung (Entscheid Guy, 2.12.2026)

- **Weiterentwicklung:** in Chats im Projekt «Learning Tool».
- **Prüfungen:** in Claude Code – prüfen, alle Befunde mit Tests beheben, nachprüfen lassen, per PR auf `main` zusammenführen.
- **Veröffentlichen:** nur aus einem Chat im Projekt («Veröffentliche PR N»). Claude Code trägt nach dem Merge hier unter «Zu veröffentlichen» die PR-Nummer ein.
- Einzelheiten in `CLAUDE.md`, Abschnitt «Wo die Arbeit stattfindet».

## So beginnt eine Sitzung

- **Chat:** `add_repo` mit guykru/Wandtafel-Lernstudio (Zugriff «push»), klonen nach `/home/claude/wandtafel`, `npm install`, `CLAUDE.md` und dieses Dokument lesen. Meldet `register_repo_root` einen anderen Pfad, `CLAUDE.md` direkt lesen.
- **Claude Code:** `npm install`, `CLAUDE.md` und `docs/Uebergabe.md` lesen.

## Stand

- `main` nach PR 98 (PDF-Import repariert, noch nicht veröffentlicht). Veröffentlicht ist Version `1796225644-51a7` (PR 94 und 95). Tests beim Veröffentlichen: 1797 grün, zwei volle Läufe.
- Tests: 1803 grün (zwei volle Läufe, PR 98), Lint sauber, `src/app.js` 449 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5.
- GitHub: nur noch Branch `main` (alte Branches am 2.12.2026 von Guy gelöscht); «Automatically delete head branches» ist an, Branches zusammengeführter PRs verschwinden von selbst. Sitzungen dürfen keine Branches löschen (Proxy-Sperre).

## Zu veröffentlichen

- **PR 98 (PDF-Import):** Hochladen mit `publish_files` (Modus patch), `as` = Pfad im Repository:
  - **neu:** `vendor/pdfjs/pdf.min.js` und `vendor/pdfjs/pdf.worker.min.js` (ohne sie bleibt der Fehler; `LICENSE` und `README.md` in `vendor/pdfjs/` müssen nicht mit)
  - geändert: `src/sources.js`, `src/i18n-en.js`
  - Danach in der echten Seite ein PDF einlesen: der Text muss ankommen (keine Meldung «Die PDF-Bibliothek konnte nicht geladen werden»).
- Vorher veröffentlicht: PR 94 und 95 (Version `1796225644-51a7`).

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
- Weg 2: Entscheide noch offen.
- Mockup-Artefakte «Mockup Erklärtext» und «Mockup Recherche-Task in den Einstellungen» (https://claude.ai/artifact/Xfd4JSBP94dJMK63oYKrBz) bestehen noch.

## Nächstes Vorhaben: Prüfung 16 (Auftrag Guy, 3.12.2026)

Die App nochmals unabhängig und vollständig testen, in Claude Code.

- **Umfang:** ganze App (`src/`, `styles.css`, `index.html`), nicht nur die letzten Änderungen. Schwerpunkte: die neue Wahl der Claude-Stimme samt Probehören und Ausweichen auf die eingebaute Stimme (PR 94), Sprache neuer Lektionen bei englischer Oberfläche, Lektionen mit Abzweigungen und Entwürfen (Prüfung 12), Abgleich zwischen Fenstern, Sicherung und Import, Karteikarten und Wiederholung, Recherche-Task-Einstellungen, Barrierefreiheit (Tastatur, Fokus, Vorleseprogramme), ruhige Modi ohne jede Bewegung.
- **Vorgehen:** unabhängige Prüfer (Subagenten, Opus) mit frischem Blick; Darstellung und Bewegung zusätzlich im echten Chrome messen (Harness siehe «Hinweise für Prüfungen»), auch bei 390 px und mit gedrosselter CPU.
- **Befunde:** jeden mit Test beheben (rot → grün), danach nachprüfen lassen. Offene Entscheide unter «Offene Punkte für Guy» nicht ändern, nur melden, falls neue Befunde sie betreffen. Sichtbare Neuerungen nicht bauen, sondern als Vorschlag melden.
- **Abschluss:** volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen; Merge per PR; `docs/Neuerungen-2.md` (Abschnitt Prüfung 16) und diese Übergabe nachführen; unter «Zu veröffentlichen» die PR-Nummer eintragen und Guy «Veröffentlichen: PR N» melden.
- **Hinweis:** In Cloud-Sitzungen kann der Klon verkürzt sein (`--depth`). Vor Aussagen der Art «Commits nicht auf main» mit `git fetch --unshallow` die volle Geschichte holen.
