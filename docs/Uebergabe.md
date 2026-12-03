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

- `main` nach PR 102 (Prüfung 16). Veröffentlicht ist Version `1796297492-3499` (PR 98); PR 102 ist noch nicht veröffentlicht.
- Tests: 1826 grün (zwei volle Läufe), Lint sauber, `src/app.js` 449 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5.
- GitHub: nur noch Branch `main` (alte Branches am 2.12.2026 von Guy gelöscht); «Automatically delete head branches» ist an, Branches zusammengeführter PRs verschwinden von selbst. Sitzungen dürfen keine Branches löschen (Proxy-Sperre).

## Zu veröffentlichen

- **PR 102** (Prüfung 16): alle geänderten Dateien in `src/` und `styles.css` seit dem Merge von PR 101 (`git diff --name-only 6d8263c..<Merge von PR 102> -- src styles.css`; neu ist `src/content-lang.js`). Danach im Projekt «Neuerungen 2», «Stand und Bedienung» und «Übergabe» aus `docs/` angleichen. Keine neuen Berechtigungen.
- Nichts offen. PR 98 am 3.12.2026 aus einem Chat veröffentlicht (Version `1796297492-3499`): `src/sources.js`, `src/i18n-en.js` sowie neu `vendor/pdfjs/pdf.min.js` und `vendor/pdfjs/pdf.worker.min.js` (vor dem Hochladen mit pdfjs-dist@3.11.174 aus npm verglichen: identisch). Projekt-Dokumente angeglichen.
- Noch offen: Guy liest in der echten Seite ein PDF ein; der Text muss ankommen. Aus dem Chat lässt sich die veröffentlichte Seite nicht bedienen.

## Hinweise für Prüfungen

- Browser-Harness für Messungen (nicht im Repository): Python-Playwright mit `channel="chrome"`, lokaler Server aus dem Repository, `index.html` ausliefern, `window.claude` per Init-Script durch Attrappen für Datenbank, Claude und Stimme ersetzen, je Bild z. B. `getComputedStyle(ptr).transform` und `scrollLeft` aufzeichnen.
- Prüfung 15 hat Browser-Vollbild und «Ablauf abspielen» gemessen, Prüfung 16 dazu 390 px mit 6-fach gedrosselter CPU und den Baum der Barrierefreiheit (CDP). Weiterhin nicht gemessen: Systemstimme, echte Touch-Geräte, echte Vorleseprogramme.
- Lehre aus Prüfung 16: Fokus-Korrekturen im echten Chrome nachmessen; jsdom setzt den Fokus auch in verborgenen Bereichen und übersetzt nicht.
- Messskripte von Prüfung 15 (nicht im Repository): Menü «Mehr» über 600–1300 px, Ablauf-Punkt im Rahmen bei 390 px, keine Bewegung in der Pause bzw. in den ruhigen Modi.

## Offene Punkte für Guy

- Diese Abschnitte («Hinweise für Prüfungen», «Offene Punkte für Guy») fielen am 3.12.2026 mit «Übergabe: PR 98 veröffentlicht» weg, wohl versehentlich; mit Prüfung 16 (PR 102) unverändert wiederhergestellt.

- **Pause und Ablauf am Schrittende (Prüfung 15):** Die Pause hält den wandernden Punkt am Schrittende nicht an (so seit Prüfung 8 gewollt), die Kreide schon. Soll auch der Ablauf anhalten?

- **Abschlusskarte:** Der Text heisst jetzt «… sind jetzt in der Wiederholung» statt «… kommen ab morgen wieder», weil neue Karten im Modus «Lernen» sofort fällig sind. Sollen neue Karten wirklich erst ab morgen kommen, wäre das eine Änderung des Verhaltens: Entscheid offen.
- **Schmale Fenster:** Der Rahmen der Tafel folgt neu der Kreide (statt sofort zum Ziel zu rollen). Im Browser gemessen, auf einem echten iPad oder Handy noch nicht angesehen.
- **Claude-Stimme probehören:** Welche der vier Stimmen (Weich, Luftig, Klar, Rund) Deutsch ohne englischen Akzent liest, entscheidet Guy nach dem Veröffentlichen in Einstellungen → «Stimme und Wiedergabe». Liest keine akzentfrei, wäre der verworfene Schalter «Deutsche Lektionen mit der eingebauten Stimme» der nächste Weg (Mockup: https://claude.ai/artifact/HKoRPNkbEDXpLoVvsZxe6K, Fassung 1).
- Weg 2: Entscheide noch offen.
- Mockup-Artefakte «Mockup Erklärtext» und «Mockup Recherche-Task in den Einstellungen» (https://claude.ai/artifact/Xfd4JSBP94dJMK63oYKrBz) bestehen noch.

## Erledigt: Prüfung 16 (PR 102, 3.12.2026)

Siehe «Neuerungen 2», Abschnitt «Prüfung 16». Vorschläge für sichtbare Neuerungen (nicht gebaut, Entscheid Guy):
- Karteikarten durchblättern: «Zurück»/«Weiter» an den Enden gedimmt und gesperrt.
- Wiederholen: nach «Gewusst» kurz zeigen und ansagen, wann die Karte wiederkommt.
- Fünf-Minuten-Runde: «Nochmals» wie beim Wiederholen (Karte kommt in derselben Runde wieder).
- «Neu erzeugen» / «Gründlich recherchieren»: in der Rückfrage die Sprache der Lektion wählbar machen (heute bleibt sie immer).
- Probehören: ein «Stopp» bzw. «spielt …»-Zustand; bei einer abgelehnten Stimme ihren Namen im Hinweis nennen.

## Danach: Recherche für Lektionen aus eigenen Unterlagen (Auftrag Guy an Claude Code, 3.12.2026)

Ausnahme zur Arbeitsteilung, von Guy am 3.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Mockup und Design sind in einem Chat entstanden und freigegeben.

- **Beginn:** erst nachdem Prüfung 16 auf `main` zusammengeführt ist (nie zwei Arbeiten gleichzeitig an der App).
- **Grundlage:** `docs/superpowers/specs/2026-12-03-recherche-unterlagen-design.md` (Design, verbindlich) und `docs/mockups/recherche-unterlagen/` (Mockup; gewählt ist **Variante B**, Datei `VarianteB.dc.html`; `Main.dc.html` zeigt Knopf und Dialog, `Wandtafel.dc.html` die Wandtafel). Die Festlegungen 1 bis 6 im Design gelten als übernommen.
- **Kurz:** Lektionen mit `sourceType: "document"` (ohne eigene Bilder) bekommen «Gründlich recherchieren». Ein Dialog zeigt die Suchbegriffe zur Bestätigung; ein neuer Auftragstyp `verify` nach dem Muster von `check` liefert ein Ergebnis im Warteschlangen-Eintrag, die App prüft es und legt es an die Lektion. Der Task ändert `lessons/{id}` nie. Kein Wort der Unterlage geht ins Web, nur die bestätigten Begriffe.
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan schreiben (`docs/superpowers/plans/`), Worktree, Tests zuerst, Darstellung im echten Chrome nachmessen (alle fünf Designs, 390 px, ruhige Modi ohne Bewegung), unabhängiger Prüfer (Subagent, Opus), Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-2.md` (neuer Abschnitt mit PR-Nummer), `docs/Stand-und-Bedienung.md` (Bedienung und die Grenze der Vertraulichkeit: Anweisung im Task-Text plus Begriffsprüfung in der App, keine technische Sperre), `EINRICHTUNG.md` (neuer Task-Text), englische Texte in `src/i18n-en.js`.
- **Nicht in Claude Code:** veröffentlichen und den geplanten Task ändern. Nach dem Merge hier unter «Zu veröffentlichen» eintragen: PR-Nummer, geänderte Dateien, und dass der Task `trig_01SsHqvTyHF6WwJgvdBoimss` den neuen Text aus `task/queue-prompt.md` braucht (Modell Opus 5.5 mitgeben). Guy melden: «Veröffentlichen: PR N».
- **Offene Fragen:** nicht selbst entscheiden, was das Design nicht regelt und sichtbar ist; hier unter «Offene Punkte für Guy» melden.
