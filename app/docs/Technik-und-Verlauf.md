# Wandtafel Lernstudio – Technik und Verlauf

Stand: 8.12.2026 (Dateiübersicht nach der neunten Prüfung, PR 222, ergänzt; der übrige Text Stand 1.12.2026). Ergänzt «Wandtafel Lernstudio – Stand und Bedienung» (was die App kann) um Technik, Veröffentlichen, Fehlersuche und die Änderungen aus den Prüfungen. Kopie im Repository unter `docs/Technik-und-Verlauf.md`.

## Protokolle zur Fehlersuche

Unter Einstellungen → «Daten und Technik» → «Dieses Fenster»:

- «Stimme: n Einträge in dieser Sitzung»: Abbrüche der Claude-Stimme, lange Pausen («zu lange pausiert · geht nach «Wiedergabe» beim Satz weiter») und ein Zeitlimit ohne Pause («Zeitlimit der Stimme · geht beim Satz weiter»).
- **«Ansicht und Vollbild: n Einträge in dieser Sitzung»** (höchstens 30, übersteht ein Neuladen, solange der Tab offen bleibt; zwei Instanzen im selben Tab mischen ihre Einträge):

| Eintrag | Bedeutung |
|---|---|
| «von 0 nach 434 · Seitenhöhe … · Fokus … · Auslöser … · n ms nach: …» | Die Ansicht ist ohne Eingabe gesprungen. Der Auslöser nennt einen Aufruf aus der Seite (mit Datei und Zeile) oder «kein Aufruf aus der App (Browser oder Umgebung)» |
| «App geladen (neu geladen / erster Aufruf)» | Die Seite wurde geladen |
| «App geladen … – vermutlich zweites Fenster der App im selben Tab (oder Absturz direkt vor dem Neuladen)» | Beim Laden gab es ein frisches Lebenszeichen einer anderen Instanz |
| «Seite wird entladen» | Ordentliches Neuladen oder Schliessen |
| «Vorherige Seite endete ohne Abmeldung … letztes Lebenszeichen hh:mm:ss» | Absturz, oder der Browser hat die Seite beendet |
| «Vorherige Seite wurde vom Browser entladen (Speicher sparen) …» | Der Browser hat den Tab im Hintergrund entladen; kein Absturz |
| «Seite hat n s nicht reagiert» | Die App hing (Lücke von 4 Sekunden bis 2 Minuten) |
| «Pause oder Hänger von n min (meist Ruhezustand oder angehaltenes Fenster)» | Lücke über 2 Minuten |
| «Browser-Vollbild ein / aus», «… von aussen beendet» | Zustand des Browser-Vollbilds |
| ««App aktualisieren» gedrückt» | Der Knopf in den Einstellungen wurde benutzt |

- «Browser-Vollbild: verfügbar / nicht verfügbar».

## Wichtig beim Veröffentlichen

- Jede neu veröffentlichte Fassung lädt eine offene App neu. Das beendet ein laufendes Browser-Vollbild und eine laufende Wiedergabe. Am 29.11.2026 führten mehrere Veröffentlichungen kurz nacheinander dazu, dass Guy im Browser immer wieder aus dem Vollbild fiel; nach einer Pause blieb das Vollbild an.
- Darum: Änderungen bündeln statt mehrmals kurz hintereinander veröffentlichen. Sagt Guy «nicht veröffentlichen», sammeln und auf «weiter» warten.

## Aufbau des Codes

- `src/app.js` (rund 410 Zeilen, Limit 450): Start, Zustand, Kopfzeile, Hinweise, Tastatur, Wechsel zwischen den Ansichten. Abgleich der Lektionen in `src/sync.js`.
- `src/messages.js`: Beschriftungen und Meldungen zu Fehlern (`messageOf`, `formatDate`). `src/undo-delete.js`: Löschen einer Lektion mit «Rückgängig» (`has`, `start`, `cancel`, `cancelAll`).
- Bedienung (30.11.2026): `quick-open.js` (Suchfenster und `findLessons`), `suggest.js` (Vorschläge unter dem Suchfeld der Landkarte), `keys.js` (Tastenkürzel und ihre Liste), `intro.js` (Info-Kasten), `swipe.js` (Wischen). Tests: `tests/ui-parts.test.js`, `tests/ui-app.test.js`.
- Sofort starten: `live-create.js` (begleitet eine entstehende Lektion: speichern, öffnen, wachsen lassen, Abgleich übergehen), `generate.js` (`onDraft`, Anhang parallel), `player.js` (`more()`), `lesson-view.js` (`cur.grow`, `cur.settle`). Tests: `tests/sofort-generate.test.js`, `tests/sofort-app.test.js`.
- Kopfzeile: `logo.js` (Logo, Seitensymbol, Dock), `fullscreen.js` (Browser-Vollbild über einen Soll-Zustand).
- Landkarte: `map-view.js` (479 Zeilen, Limit 480), `paths-view.js` (Zeilen der Lernpfade), `map-create.js` (neue Lektion aus der Eingabe), `map-tips.js` (Tipps und Merkliste), `map.js` (Baum für Karte und Liste, Kreise), `listview.js`, `compact-head.js`, `source-chips.js`, `bulk-delete.js`, `due-box.js`, `search.js`, `week.js`.
- Lektion: `lesson-view.js` (Limit 480), `lesson-head.js` (Abzeichen im Kopf, «Inhalt»), `lesson-lower.js` (unterer Teil: Begriffe, «Wie weiter?», Rückverweise, Bild hinzufügen, Löschen), `lesson-grow.js` (wachsende Schrittleiste, `watchIdle` für den wartenden Neuaufbau), `lesson-parts.js`, `tabs.js`, `ask-view.js`, `notes-view.js`, `aids-view.js` (mit `trouble.js`, `explain.js`, `mc.js`), `selftest.js`, `player.js`, `scene.js` (Tafel zeichnen), `anim.js` (Animationen abspielen und still anwenden; `settle()` für den Endzustand).
- Erzählmodus (30.11.2026, Spezifikation `docs/superpowers/specs/2026-11-30-erzaehlmodus-design.md`): `word-sync.js` (Wörter, Zeichen → Wort, geschätzter Wort-Takt mit Pause, `findWord` für «Element beim Wort»), `voice.js` (`speak(..., { onWord })`: Wortgrenzen der eingebauten Stimme, sonst Schätzung), `narrate.js` (wirksamer Modus, Plan je Schritt, Wörter im Text, Verknüpfung, Element beim Wort, Zeiger), `narrate-board.js` (Nummern, Notiz im ruhigen Modus, Klick spricht den Satz nochmals), `narrate-motion.js` (Kamera, Pfeil im Satztakt, Kreidestück, fliegendes Wort). `narration-hint.js` (einmaliger Hinweis in der Lektion, Feld `narrationHint`). Nachprüfung in `tests/narrate-review.test.js`. `player.js` ruft den Erzähler auf; `anim.js` kennt für `flow` eine Dauer (`span`). Tests: `tests/word-sync.test.js`, `tests/narrate*.test.js` (Helfer `tests/narr-helpers.js`, Uhr `fakeTimer` in `tests/fakes.js`), `tests/erzaehlmodus-app.test.js`. Bewegung nur im CSS unter `prefers-reduced-motion: no-preference` und ohne `.calm`; `svg.board[data-narr="calm"]` und «Bewegung reduzieren» schalten jede Animation und jeden Übergang an der Tafel ab.
- Animationen im Datenmodell: Feld `anim` an einer Zeile, geprüft in `schema.js` (`cleanAnim`); `sceneOf(...).carried` liefert die Zeilen der geerbten Schritte (was sie zeigen und ihre Animation). Bewegung entscheidet allein das CSS (Klassen `no-anim-…` am Wurzelelement, gesetzt in `app.js`).
- Eigene Unterlage prüfen (3.12.2026, Spezifikation `docs/superpowers/specs/2026-12-03-recherche-unterlagen-design.md`): `verify.js` (Begriffsprüfung `termProblem`/`cleanTerms`, Ergebnis prüfen `cleanOutdated`, Vorschlag `suggestTerms`), `verify-view.js` (Dialog, Kopf «N Stellen veraltet», Kasten unter der Tafel, Markierung an Tafel und Text über die Player-Option `decorate`). Auftragstyp `verify` wie `check`: der Task schreibt `result` in den Warteschlangen-Eintrag, `store.applyChecks` legt `outdated`, `verifiedAt`, `verifyTerms` an die Lektion (`signature` unverändert, Fortschritt bleibt). `narrate.js` überspringt `[data-extra]`, `narrate-board.js` weicht `[data-avoid]` aus. Tests: `tests/verify*.test.js`.
- Erneuern sparsamer (4.12.2026, PR 126, Spezifikation `docs/superpowers/specs/2026-12-04-erneuern-sparsamer-design.md`): `renew-policy.js` (Schalter `IF_CHANGED`, `canSkipRewrite`, Fristen `RECENT_DAYS` 30/180, `lastChecked`, `isRecent`, `confirmText`). Ein `refresh` mit `ifChanged` endet beim Task entweder mit einer neuen Lektion oder mit `result.unchanged`; `store.applyChecks` übernimmt das wie `check` und setzt `confirmedAt` (nur für belegte, recherchierte Lektionen ohne eigene Bilder und nur mit einer in diesem Lauf gelesenen Hersteller- oder Wissenschaftsquelle, sonst Fehler). `pruneQueue`, Sicherung und Import behandeln so einen `refresh` wie einen Prüfauftrag. `sync.js` erkennt ein neues `confirmedAt` in der offenen Lektion und bietet «Trotzdem neu schreiben» an (`researchButton(...).offerRewrite`). `renew-all.js`: `standPlan` und `standSkipText` für «Auf Stand bringen». Seit PR 129 (4.12.2026): Task-Text mit Tor «Zuerst nur prüfen» und Lesart der Bedingungen; bei «geändert» legt der Task `result.unchanged: false` mit `changed` (Grund) ab, das `hasResult` nicht als Prüfergebnis zählt. Seit PR 135: `store.keepReason` (in `applyChecks` und `pruneQueue`) hängt den Grund bereinigt als `changedReason = { at, asOf, changed[≤5] }` an die neue Fassung (`schema.js`: `cleanReason`, `reasonOf`; gilt nur, solange `asOf` gleich bleibt); Anzeige `lesson-head.js` `changedBadge`. `startQueue` (app.js) startet während «Jetzt abarbeiten» keinen Lauf, sondern ruft `drain.join()` (ein Start mehr) und setzt `state.lastStart = "drain"`. `player.js`: Pause im Ablauf am Schrittende wartet an der nächsten Station (`flowGate`/`freeFlow`). `renew-policy.js`: `confirmLaterText`, `shownConfirmed`. `messages.js`: `probeText`.
- Verbrauchsanzeige (4.12.2026, PR 126): `usage.js` (`createUsage`, `meter` als Hülle um `sample`; jeder Aufruf trägt `usage: "<Funktion>"` in den Optionen, die Hülle entfernt das Feld; Speicher `wandtafel.usage` im Browser, nur Summen je Tag, Funktion und Stufe, 30 Tage, gemerkte Auftrags-IDs höchstens 500), `usage-view.js` (Tabelle). Verdrahtung in `app.js`: `meter(rawSample, usage)`, `usage.recordQueue` beim Start und bei jeder Änderung der Warteschlange.
- Kosten der Tasks (26.12.2026): `TASK_COST` in `usage.js`, Richtwert je Lauf, gemessen an je einem echten Lauf mit Opus 5.6 (Listenpreis, samt Zwischenspeicher und Abruf-Modell): Recherche 2.76 USD (25.12.), «Prüfen» 1.92 USD (24.12.), Gegenprüfung 2.46 USD (26.12., Nachprüfung von 6 Aussagen aus 3 Lektionen; eine erste ganze Prüfung ist nicht gemessen). Umgerechnet mit 0.865. Neu messen: `get_trigger` → `last_run.session_id` → `list_events` mit `kinds: ["result"]` → `total_cost_usd` und `modelUsage`. Aus der App geht das nicht: Seiten bekommen `list_events` nicht.
- Neu am 7. und 8.12.2026 (PR 199 bis PR 222):
  - `map-toolbar.js`: Werkzeugleiste der Wandtafel (Umschalter Tafel · Liste · Poster, Zoom als Gruppe, Menü «…»).
  - `player-bar.js`: Player-Leiste der Lektion (Schritt-Markierungen über dem Satzregler; Merken und Vollbild auf dem Handy im Menü ⋯).
  - `settings-layout.js`: Einstellungen mit Abschnitten links, Suchfeld, Umschaltern statt Auswahllisten, auf dem Handy Übersicht mit Unterseiten; die bisherigen Felder bleiben die Quelle der Werte.
  - `topbar.js`: Kopfzeile auf dem Handy (schmale Zeile, Reiter unten nur per CSS, Anleitung und Vollbild im Menü «…»); `closeOutside` schliesst beide Menüs «…» bei Tippen daneben und beim Ansichtswechsel.
  - `practice-tiles.js`: Reiter «Üben» als Kacheln in drei Gruppen mit Stand je Übung und «Empfohlen» (erste nie gemachte Kachel in sichtbarer Reihenfolge).
  - `card-columns.js`: Karten unter der Wandtafel ohne Lücken (Raster mit 2-px-Zeilen, ResizeObserver; `stop()` meldet ihn ab).
  - `days.js`: `calendarDays`, Kalendertage in Ortszeit für Rückblick und Sicherungs-Hinweis.
  - `messages.js`: enthält seit PR 222 auch die Texte der Stimme (`VOICE_NOTES`, `voiceText`); `app.js` hat dadurch 436 Zeilen (Limit 450).
- Fortschritt und Fassung (PR 222): Ein `progress`-Dokument trägt `ver`, die Kennung der Fassung, an der gelernt wurde (höchstens 120 Zeichen). Der Abgleich (`sync.js`) meldet die Kennungen über `store.trackVersions` und ruft `resetProgress(id, { version })`: zurückgesetzt wird nur Fortschritt einer anderen Fassung oder ohne Kennung. Ohne `version` («Neu erzeugen», «Alle erneuern») wird immer zurückgesetzt; dabei leert `resetProgress` auch die Kachel-Ergebnisse (`extras.tiles`).
- Warteschlange in einem Zug (PR 222): `store.queueBatch()` liefert `enqueue` und `done`; «Alle erneuern» liest damit Einstellungen und Warteschlange einmal statt je Lektion.
- Karteikarten: `cards-view.js`, `card-editor.js`, `mixed-view.js` (mit `mixed.js`), `hard.js`.
- Übergreifend: `extras.js`, `backup.js` (auch `saveBackup` für Einstellungen und «Alle Lektionen löschen»), `queue-run.js`, `sources.js` (Eingabe einordnen, PDF, nächster Lauf), `voice.js`, `voice-log.js`, `jump-log.js` (Sprünge, Neuladen, Hänger, Vollbild).
- Tests zu den Befunden der App-Prüfungen: `tests/pruefung.test.js`, `tests/pruefung4.test.js` (vierte Prüfung); Animationen: `tests/anim.test.js`.
- Design-Dokumente: `docs/superpowers/specs/` (zuletzt `2026-11-30-lektion-unten-design.md`).
- Regel: Eine neue Funktion kommt als eigene Datei mit eigenen Tests. Tests halten die Grösse der Hauptdateien fest.
- Nach Änderungen an den Format-Texten in `src/generate.js` oder an `task/build-prompt.js`: Task-Text neu erzeugen und den geplanten Task aktualisieren (zuletzt am 30.11.2026 für die Produktnamen gemacht).
- Eine neue Sammlung in der Datenbank braucht eine Regel in der Deklaration (siehe `EINRICHTUNG.md`).
- ESLint kommt seit 30.11.2026 mit `npm install` (`npm run lint`).
- Arbeitsweise: Superpowers-Skills (Tests zuerst, unabhängige Prüfung nach jedem Paket, Abschluss mit frischem Testlauf). Nach Korrekturen wird selbständig zusammengeführt und veröffentlicht, gebündelt (siehe «Wichtig beim Veröffentlichen»).
- Falle bei Klassennamen: `styles.css` ist eine einzige Datei. Vor einem neuen, kurzen Klassennamen danach suchen (am 30.11.2026 kollidierten `.quick` mit der Legende und `.bar` mit der Titelleiste der Demo-Fenster).
- Falle beim Bearbeiten: Viele Zeilen enthalten mehrere Anweisungen. Ein Kommentar am Zeilenende mitten in einer solchen Zeile schluckt den Rest der Zeile.
- Die beiden Dokumente: im Repository unter `docs/Stand-und-Bedienung.md` und `docs/Technik-und-Verlauf.md` pflegen und von dort ins Project schreiben (je Datei unter 25 000 Tokens halten, sonst lässt sie sich nicht in einem Stück einlesen).

## Prüfung 5 (30.11.2026)

Unabhängige Prüfung von Lektion, Landkarte, Einstellungen und Sicherheit; alle Befunde behoben:
- Bricht das Schreiben einer Lektion mittendrin ab, bleiben die fertigen Schritte und der schon laufende Anhang (Begriffe, Karten) erhalten; die Lektion gilt als unvollständig.
- Nach «Rückgängig» steht der Fokus wieder auf der Lektion. «?» öffnet die Anleitung direkt bei «Tastenkürzel». Escape beendet im Vollbild das Vollbild.
- «Gespeichert» und Fehler stehen in der klebenden Abschnittsleiste der Einstellungen.
- Sicherheit: Aufträge aus einer Sicherung laufen erst nach Freigabe. Eingelesene Einstellungen werden geprüft und gekürzt. Der pdf.js-Worker läuft nur mit passender Prüfsumme und ohne eval; pdf.js liegt seit PR 98 in `vendor/pdfjs/` (die CSP der Artefakt-Seite erlaubt fetch nur zur eigenen Herkunft). Der Task-Text grenzt fremde Inhalte ab und verbietet andere Werkzeuge.
- Bewusst offen: Wer eine geteilte Kopie sieht, kann Einstellungen und Warteschlange lesen (siehe EINRICHTUNG.md, «Grenzen»). Wer nur ansieht, kann «Jetzt abarbeiten» drücken (geringes Risiko). Google Fonts werden von Google geladen.
- «?» schaltet die Anleitung weiterhin um: bei offener Anleitung schliesst es sie (so festgelegt).
- Empfehlung an Guy: Dem geplanten Task die Connectors «Claude_Docs» und «Claude_Code_Remote» entfernen; er braucht sie nicht.

## Prüfung 6, Teil Daten (30.11.2026)

- Fortschritt: Schreiben nur der eigenen Felder mit `update`. Vertrag der echten db: `update` verlangt das Dokument (sonst `invalid_argument`) und führt verschachtelte Objekte rekursiv zusammen; wer einen Schlüssel entfernt (moveCardState), schreibt das ganze Dokument. Anlegen mit kurzer Sperre (`acquire`), ohne Sperre mit Nachlesen und Nachtragen. Die Attrappe `fakeDb` bildet das nach.
- Ehrliche Grenze (Prüfung 7): Nur mit `acquire` ist das gleichzeitige Schreiben aus zwei Fenstern sicher. Ohne `acquire` (eine ältere oder andere db) ist es nicht sicher: Nachlesen und Nachtragen fangen die meisten Überschneidungen ab, aber ein Schreiben, das erst nach dem eigenen Nachlesen eintrifft, kann ein Feld ersetzen. Die echte db des Artifacts hat `acquire`.
- Extras: nach dem Schreiben sofort und nochmals kurz, zufällig verzögert nachlesen; bei Abweichung die Änderung einmal auf den neuen Stand anwenden.
- Eigene Fassungen von Lektionskarten merken sich ihr Original (`from`). Alte Sicherungen und vorher bearbeitete Karten haben das Feld nicht: Dort zählt eine Karte mit geänderter Vorderseite weiterhin als «ausgeblendet» und kommt mit «wieder zeigen» als Original zurück (bewusst so belassen).
- Task-ID: gestartet wird nur eine ID, die dieses Gerät gemerkt hat (localStorage). Erste Nutzung merkt still; nach dem Leeren steht ein Marker «-», eine danach eingetragene fremde ID braucht «Bestätigen».

## Prüfung 7, Teil Daten (30.11.2026)

- Fortschritt: Lesen und Schreiben laufen unter der kurzen Sperre der db (`acquire`, 1 Sekunde, ohne Freigabe: sie läuft ab; dasselbe Fenster verlängert sofort, ein anderes wartet so lange). So ersetzt kein Fenster mehr die Liste «seen», die ein anderes eben ergänzt hat; ohne Sperre wird nach dem Schreiben nachgelesen und die Vereinigung nachgetragen. Bestehende Daten (seen als Array) bleiben gültig.
- Nachprüfung: Die Sperre wird während des Schreibens alle 300 ms verlängert; gilt sie vor dem Schreiben nicht mehr sicher (über 0,7 s seit der letzten Bestätigung), wird frisch gelesen und ohne Sperre mit Vereinigung geschrieben; nach jedem markSeen wird nachgelesen und ein fehlender Schritt nachgetragen. Hängt acquire, geht es nach rund 2,5 s ohne Sperre weiter (danach 30 s lang ohne Nachfrage). Das frische Lesen der Task-ID wartet höchstens 3 s und läuft in der Reihe der Speichervorgänge (readSettings). Beim Einlesen bleibt ein lokaler Warteschlangen-Eintrag gleicher ID; Positionen und Fortschritt je ID nur einmal, höchstens 2000.
- moveCardState schreibt das ganze Dokument nur unter der Sperre; ohne Sperre nur den neuen Schlüssel und den alten auf `null` (cleanCards übergeht ihn).
- Extras: die verzögerte zweite Prüfung verfällt, sobald im selben Fenster eine neuere Änderung derselben Lektion folgte (Zähler je Lektion); sie wendet die Änderung nur erneut an, wenn sie im Stand fehlt.
- Einlesen: Lektion aus der Datei ohne Fortschritt-Eintrag beginnt bei den gesehenen Schritten neu, der Kartenstand bleibt. Obergrenzen: 2000 Lektionen, 10000 Verbindungen, 2000 Extras. Erledigte Prüfaufträge mit noch nicht übernommenem Ergebnis gehen in die Sicherung und kommen beim Einlesen zurück.
- Warteschlange: kommt ein Auftrag, während der erste Start noch unterwegs ist, zählt die Sperrzeit ab dessen Ende (der zweite Lauf fällt nicht mehr aus). Vor jedem Start und beim Öffnen der Einstellungen wird die Task-ID frisch gelesen; «Bestätigen» zeigt bisherige und neue ID nebeneinander.
- Task-Text: Einträge vom type "url" und "pdf" (fremde Inhalte) kommen zuletzt (seit 4.12.2026 entfallen: ein Auftrag pro Lauf); "guide" und "guideVia" sind im Format als optional genannt.
- Sicherheit: Bild-Kennungen auch in ungeprüften Lektionen nur mit erlaubten Zeichen; PDF höchstens 50 MB und 500 Seiten.

## Optimierung (30.11.2026, Pakete A, B und C)

Zwei unabhängige Prüfungen (Leistung/Code, Bedienung/Lernwert) mit Vorschlägen; Guy hat alle drei Pakete gewählt, bei B jeweils Variante A (Mockups: https://claude.ai/artifact/DRKEdneGqTn6JGJ4Uberba).

**Bedienung**
- «Klar strukturiert»: Schritte laufen nicht mehr von selbst weiter, ausser man schaltet es in den Einstellungen selbst ein (Feld `autoChosen`). Nach jedem Schritt: «Schritt n fertig. Weiter mit → oder «Weiter».»
- Häkchen auf der Landkarte heisst nur noch «fertig» (alle Schritte gesehen); «recherchiert» zeigt der durchgezogene Rahmen. Legende mit «✓ fertig». Der Reiter heisst immer «Üben».
- Schmale Fenster (unter 600 px): «Inhalt» ist anfangs zu, damit die Tafel sichtbar ist.
- Kleiner Abstand unter der Werkzeugzeile der Landkarte. «Lektionen löschen» steht wie vorher unter der Karte (Wunsch von Guy).

**Lernen**
- Abschlusskarte nach dem letzten Schritt: Schritte als Liste, «Kurz prüfen» (öffnet «Üben»), «Nächstes Thema», Hinweis zu den Karten. Im Modus Entdecken einmal: «Sollen die Karten ab morgen wiederkommen?» (Ja / Nein / Nicht mehr fragen, Feld `learnOffer`).
- «Heute» (Kopf Kompakt): feste Reihenfolge ohne Nummern (Nummern auf Wunsch von Guy entfernt), zuerst fällige Karten (mit Anzahl Lektionen und Minuten), dann Weiterlernen; nur der erste offene Punkt ist gefüllt. «heute fällig» steht nicht mehr doppelt im Rückblick.
- Karteikarten: zuoberst «Heute fällig: n Karten aus m Lektionen» mit «Wiederholen» (gemischt nur mit eingeschalteter «Gemischter Wiederholung»). Beim Wiederholen: «Antwort zeigen», Tasten Leertaste / G / N, freiwilliges Feld «Deine Antwort» mit Vergleich (abweichende Wörter markiert).
- Aus den Befehlen einer Lektion entstehen bis zu 6 Karten («Welcher Befehl (PowerShell)? …»). Sie lassen sich im Karten-Editor ausblenden. Hinweis: Bestehende, angefangene Lektionen mit Befehlen bekommen damit sofort neue fällige Karten.
- «Erklär es selbst»: drei Leitfragen zur Auswahl (Zweck, Ausfall, Vergleich mit dem Vorwissen); die gewählte geht an Claude mit.
- Tafel auf breiten Fenstern höchstens rund 55 % der Fensterhöhe. Bei 900 px Höhe und offenem «Inhalt» beginnt der Erklärtext trotzdem knapp unter dem Rand.

**Technik**
- Start: Datenbank-Abfragen gleichzeitig, Warteschlange einmal gelesen. Begriffe und Tipps suchen zuerst in der Liste im Speicher, ohne Treffer in der Datenbank.
- Landkarte wird nur neu gezeichnet, wenn sich etwas für sie Relevantes ändert (`mapKey` in `src/sync.js`).
- Englisches Wörterbuch und Einstellungen laden erst bei Bedarf; scheitert das Wörterbuch, bleibt die Oberfläche deutsch.
- Abgleich der Lektionen in `src/sync.js`, Abschlusskarte in `src/lesson-end.js`, Befehlskarten in `src/command-cards.js`. app.js hat wieder Luft (rund 410 von 450 Zeilen).
- styles.css: überschriebene Deklarationen entfernt, Abschnitte nach Bausteinen benannt (nicht umsortiert, um die Reihenfolge der Regeln nicht zu ändern).
- Tests laufen parallel (`--test-concurrency=4`): rund 30 statt 75 Sekunden. Feste Pausen in den Tests bleiben ausser beim unsteten Test (Helfer `waitFor`).
- Bewusst gelassen: Diagnose-Mitschnitt läuft weiter; die Inhaltssuche auf der Karte wird bei reinen Textänderungen einer Lektion erst beim nächsten Neuzeichnen nachgeführt.

## Unterzeile in Kästen (30.11.2026)

Passt die Unterzeile eines Kastens nicht auf eine Zeile, steht sie auf zwei Zeilen (auch mit Symbol), sonst enger gesetzt, sonst mit «…» gekürzt. Früher fiel alles nach der ersten Zeile still weg («Update für» statt «Update für Windows Server»). Ändert eine Animation «Zustand» die Unterzeile, gilt weiter eine Zeile mit Messung und «…».

## Geplanter Task: Modell (30.11.2026)

- Der geplante Task «Wandtafel Warteschlange» läuft immer mit **Claude Opus 5.6** (`claude-opus-5-6`), Entscheid von Guy vom 22.12.2026 (vorher Opus 5.5). Bei jeder Änderung am Task (update_trigger) das Modell ausdrücklich mitgeben, sonst kann es umspringen.
- Seit 4.12.2026 (PR 123, Design `docs/superpowers/specs/2026-12-04-task-sparsamer-design.md`) bearbeitet der Task **einen Auftrag pro Lauf** (vorher seit 30.11.2026 alle in einem Lauf): Auswahl (zuerst `first`, sonst der älteste), Reservieren in einem Schreiben, einmal Zurücklesen, einmal Eigentum vor dem ersten Schreiben des Ergebnisses, Recherche mit Richtwerten und «Qualität geht vor». Die App startet beim Abarbeiten Lauf um Lauf (`src/queue-drain.js`: 20 s Ruhe, Obergrenze offen + 3, höchstens 40; Folgestart mit `fire({ force: true })` in `src/queue-run.js`).

## Prüfung 6 (30.11.2026)

Vier unabhängige Prüfer (Lektion und Wiedergabe, Landkarte und Verwaltung, Daten und Erzeugung, Sicherheit), danach je Paket eine Nachprüfung. Behoben:
- **Warteschlange und Sicherheit:** Task nimmt immer den ältesten offenen Eintrag (seit 1.12.2026 zuerst Aufträge mit Vorrang aus einer Lektion), überspringt fremde, legt keine Aufträge an, prüft vor dem Speichern. «Jetzt abarbeiten» wartet laufende Läufe ab, hängende Einträge blockieren nicht, Zeitlimit beim Start, höchstens 10 Versuche. Task-ID wird je Gerät gemerkt (erste Nutzung still; Änderung braucht Bestätigung; geleertes Feld bleibt geschützt).
- **Lektion:** Sperren nach Lektions-ID; eine veraltete Ansicht speichert nie über eine neuere Fassung; Fokus im Erklärtext bleibt beim Satzwechsel; Tempo bei «Am Stück»; keine doppelte Frage; Druckkopie wird aufgeräumt; Übersetzung im Bildschritt und auf Karten; Ablauf-Schalter; «Kurz erklären» englisch; Sprache von Ersatzzeilen.
- **Daten:** Fortschritt wird feldweise geschrieben (zwei Fenster überschreiben sich nicht mehr); `tests/fakes.js` bildet den echten Datenbank-Vertrag nach (update wirft `invalid_argument` bei fehlendem Dokument und führt verschachtelte Objekte rekursiv zusammen; `acquire` als kurze Sperre). Eingelesener Fortschritt bleibt; ausgeblendete Karten richtig gezählt (Feld `from` bei geänderter Lektionskarte); abgeschnittene Bild-Lektionen werden gerettet; Aufträge aus Sicherungen geprüft.
- **Bekannte Grenze:** Notizen/eigene Karten aus zwei Fenstern fast gleichzeitig: Ein Schreiben, das länger unterwegs ist als die Nachlese-Verzögerung (80–200 ms), kann verloren gehen.

## Prüfung 7 (30.11.2026)

Vier unabhängige Prüfer, danach je Paket eine Nachprüfung (zwei Pakete: Lektion; Daten/Verwaltung/Sicherheit). 1267 Tests. Neue Dateien: `lesson-regen.js` («Neu erzeugen»), `lesson-commands.js` (Befehls-Reiter, riskante Muster, Prüfhinweis), `lesson-links.js` (Hostnamen). Der Task-Text ist im geplanten Task aktualisiert (Modell Opus 5.5 mitgegeben). Offen bei Guy: Connectors «Claude_Docs» und «Claude_Code_Remote» beim Task entfernen (siehe «Stand und Bedienung», Offene Punkte).


## 30.11.2026: Rückmeldungen zum Erzählmodus (Branch `recherche-knopf`)

- `narrate-motion.js`: Kamera entfernt; `pointer(id, { arrow, rest })` zieht Pfeile nach (`draw`, per Zeitgeber, nur im Modus story) und tippt an (Klassen `tap`, `writing`, `tapped`; das Gleiten selbst macht das CSS, nie bei calm oder «Bewegung reduzieren»). Kreide liegt in `g.hand`.
- `narrate.js`: `planStep` liefert je Satz `mentions` (Wörter, die ein nicht in diesem Satz erscheinendes Element nennen); `mention()` zeigt nur in story und nur auf Sichtbares.
- `narrate-board.js`: Nummern (`narr-num`) entfernt.
- `player.js`: Option `listenThrough()`; Einstellung `listenThrough` (Standard true). Tests zum schrittweisen Verhalten starten über `startStepwise` (tests/helpers.js) mit `listenThrough: false`.
- `lesson-head.js`: Inhalt anfangs zu, neue Einstellung `tocShown` (das alte `tocOpen` wird nicht mehr gelesen).
- `lesson-view.js`: Knopf `research` in `.lesson-info` (Klasse `research-top`).

## Bewusst so gelassen (aus «Stand und Bedienung» verschoben)

- Lernzeit, «Tage in Folge» und Wochenpunkte im Rückblick: Daten fehlen (siehe «Landkarte: unterer Teil»).
- Aus der vierten Prüfung bewusst gelassen: Ein Ziehen auf der Karte geht verloren, wenn genau dann ein anderes Fenster etwas ändert. Drucken mit Cmd+P druckt die Ansicht im dunklen Design (zum Drucken gibt es den Spickzettel). Auf sehr schmalen Fenstern bricht die Kopfzeile ungleichmässig um. Der Fokus nach «Nochmals versuchen» in der Warteschlange fällt auf die Seite.
- Tastatur und «Rückgängig»: Der Hinweis hat 10 Sekunden und liegt in der Tab-Reihenfolge am Ende der Seite; ein eigenes Kürzel (Cmd+Z) gibt es nicht.
- Wird eine Lektion in einem Fenster gelöscht, während ein anderes gerade einen Schritt als gesehen speichert, bleibt ein winziger Fortschritts-Eintrag zurück. Er schadet nicht. Ein automatisches Aufräumen wäre riskant: Die App kann eine leere Lektionsliste nicht von einem Ladefehler unterscheiden und könnte echten Fortschritt löschen.
- Scheitert das Löschen mitten in einer Lektion, kann diese schon Fortschritt und Verbindungen verloren haben. Die Lektion bleibt absichtlich bis zuletzt sichtbar, damit ein zweiter Versuch sie fertig löschen kann.
- Während «Alle löschen» kann kurz eine veraltete Kartenzeichnung erscheinen; sie korrigiert sich beim nächsten Zeichnen.
- Scrollbalken-Ziehen ist im Sprung-Protokoll nicht erkennbar (der Browser meldet dafür kein Ereignis). Ein zweites Fenster der App bei lange verborgenem Tab kann als Absturz erscheinen.
- Ein Verweis in der Liste kann auf ein Enkelthema zeigen, das weiter unten ohnehin steht.
- Aus Runde 5 bewusst gelassen: «Öffnen» auf einer Tippkarte legt (wie «Als Lektion vertiefen») zusätzlich eine Verbindung an, kann also ein Hauptthema unter die aktuelle Lektion ziehen. «Karte aufräumen» füllt Zeilen zu vier Spalten; verwandte Themen am Zeilenende stehen darum manchmal auf zwei Zeilen. Der Fortschrittsbalken der Liste ist im Druck leer.

## Noch nicht in der echten App geprüft

Automatisch getestet (1445 Tests), von rund neunzig unabhängigen Reviews durchgesehen (darunter neun Prüfungen der ganzen App, zuletzt Prüfung 9 am 1.12.2026 in drei Bereichen plus Sicherheit), Ansichten im Browser angesehen. Der Prüfer konnte nicht prüfen: die echten Claude-Dienste (Stimme, Download, Bilder), Safari, Firefox, Touch-Geräte, einen echten Bildschirmleser, den Kontrastmodus und das Drucken. Offen in der echten App:

1. **Ein PDF hochladen** (Prüfsumme der PDF-Bibliothek, siehe oben).
2. Sicherung herunterladen: Nennt die Meldung die Bilder?
3. Spickzettel drucken und herunterladen.
4. «Gründlich recherchieren»: Startet der Task sofort, oder verlangt das Fenster eine Freigabe?
5. Ein Prüfauftrag («Nur Probleme und Praxis prüfen») durch den geplanten Task.
6. Tempowechsel während die Claude-Stimme spricht.
7. «Erklär es selbst» mit einer echten Antwort von Claude.
8. «Multiple Choice» mit echten Fragen von Claude: sinnvoll, falsche Antworten plausibel?
9. Liste nach Thema mit den echten Lektionen: Stimmen Hauptthemen und Verweise?
10. Karte und Bedienleiste auf dem Handy oder in einem schmalen Fenster.
11. Mehrere und alle Lektionen löschen mit echten Daten (bei «alle» die Sicherung zuerst herunterladen und wieder einlesen).
12. Pause mitten im Satz mit der Claude-Stimme, kurz und nach mehreren Minuten.
13. Symbolknöpfe im Kontrastmodus des Systems.
14. **Ausprobieren und Videos:** Findet der geplante Task bei «Gründlich recherchieren» ein passendes YouTube-Video, und öffnet der Link aus der App?
15. **Runde 5 (30.11.2026):** «Karte aufräumen» mit den echten Lektionen (stehen verwandte Themen zusammen?), Liste «Nach Thema» auf dem Mac, Stimme bei Sätzen mit vielen englischen Fachbegriffen.
16. **Animationen mit einer echten, neu erzeugten Lektion:** Setzt Claude sie sinnvoll und nicht zu oft? Passen Unterzeilen und Balken in die Kästen? «Vorher / Nachher» und «Rückmeldung beim Üben» wurden nur automatisch getestet.
17. **Bedienung vom 30.11.2026:** Wischen auf einem Touch-Gerät; Design «Hell» und «Automatisch» mit echten Lektionen (Lesbarkeit der Tafel); Schnellsuche mit vielen Lektionen; «Rückgängig» nach dem Löschen; Papierkorb auf der Karte per langem Drücken auf einem Touch-Gerät.
18. **Sofort starten mit dem echten Claude:** Öffnet die Lektion nach Schritt 1? Kommen die Schritte laufend? Passen Karteikarten und Begriffe zum Inhalt, obwohl sie nur aus dem Plan entstehen?
19. **Optimierung vom 30.11.2026:** Abschlusskarte am Ende einer echten Lektion; «Heute» und Karteikarten mit echten fälligen Karten (inkl. neuer Befehlskarten); «Klar strukturiert» bleibt nach jedem Schritt stehen; Leitfragen bei «Erklär es selbst».
20. **Erzählmodus vom 30.11.2026:** Wie genau trifft der geschätzte Wort-Takt die Claude-Stimme (erscheinen Kästen zu früh oder zu spät)? Liefert die eingebaute Stimme auf dem Mac Wortgrenzen? Flug, aktive Kreide und Kreidestrich in Chrome und in der Desktop-App; Notiz im ruhigen Modus auf vollen Tafeln und im Design «Hell».

## Prüfung 8 (1.12.2026)

Vier unabhängige Prüfer (Lektion und Wiedergabe; Erzählmodus und Tafel; Landkarte, Warteschlange, Daten; Sicherheit und Task), kein kritischer Befund ausser einem Tafelfehler im Erzählmodus. Behoben (Tests in `tests/pruefung8.test.js`):
- **Erzählmodus:** `quiet()` deckt nichts mehr auf (per Vorher/Nachher Verblasstes blieb nach Spulen, «Schritt zeigen» oder Stumm sichtbar); die Kreide verlässt ein verblasstes Element; Erwähnungen gelten auch, wenn die Stimme das Wort nicht einzeln meldet (je Erwähnung einmal); Pause hält Strich, Paket und Kreide an (`narr-paused`, `freeze`/`thaw` in `narrate-motion.js`, `narr.resume()` aus `player.play()`).
- **Lektion:** Abschlusskarte bleibt nach einem Neuaufbau am Lektionsende (`cur.endShown`); Stumm stoppt jede laufende Stimme; letzte hörbare Stimme über Lektionen hinweg (`state.lastVoice`); «am Stück» richtet sich nach der gewählten Stimme (`voice.wanted()`) und blättert nicht weiter, solange der Fokus in der Demo liegt (`busy`); Schrittzähler schmal sichtbar, solange «Inhalt» zu ist (`toc-closed`); Einstellungen sperren Auto-Play/Demo-Halt nur mit Stimme.
- **Warteschlange:** Klick auf «Gründlich recherchieren» gibt einem schon wartenden Auftrag Vorrang (`store.prioritize`); solange etwas «in Arbeit» ist, zeichnet eine Minuten-Uhr Landkarte und Lektionsknopf neu; «Nochmals versuchen» nur bei Fehler; Abarbeiten erkennt einen zurückgekehrten Eintrag an seiner Abwesenheit (`away`). Zusammengesetzte Meldungen werden englisch aus ihren Hälften übersetzt (`lookup` in `i18n.js`).
- **Sicherheit:** Obergrenzen in `validateLesson` (je Schritt 60 Elemente, 20 Sätze, 1500 Zeichen je Satz, id bis 64; 30 Begriffe, 60 Karten, 30 Quellen, Thema 200); «nicht belegt» ist nie «recherchiert»; Plan ohne Prototyp (`Object.create(null)`). Task-Text: Eigentum vor jedem Schreiben und für jeden type, Zeit jedes Mal neu, Uhrzeit nur mit genau einem Befehl, nach dem ersten Website-/PDF-Eintrag nur noch solche, unbelegte Fassung ersetzt nie eine belegte, Websuche-Ausfall ist ein Fehler.
- **Bewusst gelassen:** zweiter Auftrag während eines scheiternden ersten Starts meldet «eben gestartet» (ein Abwarten blockierte den zweiten Auftrag); neuer Auftrag neben einem alten Fehler-Eintrag derselben Lektion; zwei Pfeile in einem Satz (die Kreide zieht nur den ersten nach); Kreide ragt beim Antippen am Tafelrand wenige Pixel hinaus; Wechsel auf «Bewegung reduzieren» mitten im Schritt wirkt für die Kreide erst ab dem nächsten Schritt; Bedienleiste ist mit «Stumm» erst ab rund 520 px einreihig.
- **Nachprüfung:** Task-Text zur unbelegten Lektion neu geordnet (drei Ausnahmen mit Fehler); `listenThrough` nur bei vorübergehend aussetzender Stimme (`voice.blocked()`); `onHold` meldet den Halt wegen der Demo; `narr-paused` nur bei laufender Wiedergabe, Unterbrechung von aussen ruft `settle()`; neues Element geht einer nachgeholten Erwähnung vor; Kürzungen stehen in `problems`; die Minuten-Uhr endet, sobald nichts mehr als «in Arbeit» gilt.

## Prüfung 9 (1.12.2026)

Vier unabhängige Prüfer, kein kritischer Befund, 8 wichtige und rund 25 kleine; alles behoben (Tests in `tests/pruefung9.test.js`), danach eine Nachprüfung der Korrekturen.
- **Wiedergabe (`player.js`):** `narr.rest()` nur bei `playing && speaking` (nach `narr.end()` blieb `narr-paused` stehen); `replayLine` behält den zuerst gemerkten Stand (`held`); `more()` achtet `busy()`; `ended` nur, wenn beim Schrittende noch gespielt wurde. `voice.js`: `speakSilent` wartet nach einer Pause die Restzeit der Wortuhr ab (`halted`).
- **Tafel:** Klasse `no-anim` am Wurzelelement (Hauptschalter aus) schaltet an der Tafel jede `animation` und `transition` ab; `playFlow` und der Knopf «Ablauf abspielen» prüfen auch `data-narr="calm"`; `rowsOf` in `narrate-board.js` liefert Stücke `[Wort, von, bis]`.
- **Eingangsprüfung (`schema.js`):** Schritte werden vor dem Prüfen auf 64 begrenzt (eine Datei mit tausenden weiterzeichnenden Schritten kostete Minuten), das Kürzen auf 16 steht in `problems`; Weiterzeichnen nur bis 120 geerbte Elemente; `str` kappt jeden Text bei 4000 Zeichen, `cut`/`plain` für einzelne Felder (Beschriftungen 200, Quellentitel 150 ohne Steuerzeichen), Listen der Demos begrenzt. `isResearched(l)` für rohe Dokumente (Karte, Legende, Liste, `renew-all.js`); «researched» bei `sourceType "research"` nur mit https-Quelle.
- **Befehle (`lesson-commands.js`):** Pipe-Ziele mit Pfad, `env`, sudo samt Werten, `|&`, pwsh; Backticks; `/enc` und Halbgeviertstrich; herunterladen und danach starten; mshta, certutil, bitsadmin, regsvr32.
- **Daten:** `renew-all.js` füllt das Ergebnis beim Aufbau ohne `isConnected`-Prüfung; `settings-view.js` setzt `shown` nach einem gescheiterten Speichern zurück und zeigt `#play-note` statt die Schalter zu sperren; `store.resetProgress` liefert, ob es gesehene Schritte gab (dann zeichnet `sync.js` die Karte neu); `canBoost` und `store.prioritize` gehen vom wirksamen Status aus; `retryQueue` entfernt `attempts` und `run`; `importAll` kürzt `topic` auf 200.
- **Task-Text:** Felder `attempts` (ab 2 → Fehler «Mehrfach abgebrochen.») und `run` (Laufkennung; Eigentum = `startedAt` und `run`); unbekannter Status gilt als offen; Abruf-Werkzeug vor Subagent, dessen Auftrag ist festgelegt; Umleitung höchstens einmal; Adressen ohne Benutzerteil und ohne interne Namen; bei url/pdf wird eine bestehende Lektion mit eigenen Bildern nicht ersetzt. `build-prompt.js` setzt bei ungültigem slug den Platzhalter ein.
- **Tests:** `openL1` in `tests/aids-app.test.js` und `tests/extras-app.test.js` wartet auf die Lektion statt 30 ms (zwei Tests schwankten unter parallelem Lauf).
- **Bewusst gelassen:** falsche Geräteuhr (über 15 Minuten nach, über 45 vor) als bekannte Grenze dokumentiert.
- **Nachprüfung (8 Befunde, keiner kritisch, alle behoben):** Die neue Regel «herunterladen und danach starten» lief bei 4000 Zeichen kubisch (1,7 s je Befehl) und warnte bei Alltagsbefehlen: jetzt nur mit Zieldatei im selben Befehl (`SAVES`, `RUNS`), ohne Wiederholung über Zeilenumbrüche; `/E` zählt nicht mehr als `-enc` (mit Schrägstrich erst ab `/enc`). Pause: `opacity: 1` statt `animation: none` (sonst blendeten nach «Wiedergabe» alle Beschriftungen neu ein). `speakSilent` führt eine eigene Satzuhr (`lineClock`), damit die Restzeit auch ohne Erzählmodus gilt. `isResearched` kennt die Quellenregel. `no-anim` hält auch das fliegende Wort an. Task-Text: Zurücksetzen auf «open» senkt `attempts` wieder; «Mehrfach abgebrochen» braucht kein Eigentum. Adressen von Quellen und Videos höchstens 2000 Zeichen; Schalter mit überlanger id fallen weg.

## Mehr Quellen, Belege pro Aussage (4.12.2026, PR 140)

- **Task-Text** (`task/build-prompt.js` → `task/queue-prompt.md`): «Belegliste zuerst» ersetzt «Erst planen», neue Richtwerte, Frage je Abruf, `"supports"` je Quelle, Cloud-Verschärfung. `tests/data/quellenregeln-vor-pr-mehr-quellen.txt` hält die Quellenregeln und den Absatz zur Änderungsprüfung wörtlich fest (Test: jede Zeile steht unverändert im Task-Text).
- **`src/schema.js`:** `cleanSupports(raw, n)` (nur Array; ganze Zahlen 1…n und "issues", "requirements", "pitfalls"; erste 40 Einträge; sortiert; leere Liste bleibt), `moveSupports(sources, map)` (Umnummerierung wie `moveOutdated`), `proves(s, lesson)` (Beleg, nicht gesperrt; `check: true` nur bei `sourceType` "document"), `coverage(lesson)` → `{ n, m, open }` oder `null` ohne zählendes "supports". `validateLesson` prüft "supports" erst nach den Schritten.
- **`src/store.js`:** `applyChecks` bereinigt "supports" vor dem Zusammenlegen, vereinigt sie bei schon bekannten Adressen (check nur Wörter), entfernt bei «verify» die Schrittnummern früherer Prüfquellen. `saveEdit(…, { supports })` rechnet die Belege des frisch gelesenen Stands um.
- **Anzeige:** `src/lesson-links.js` (`sourcesPart` mit `steps`, `sourceType`, `label`), `src/verify-view.js` (`#unchecked`, Klasse `unchecked-list`), `styles.css` (`.src-cover`, `.src-bar`, `.src-supports`; `.src-old` in Warnfarbe, gemischt mit der Kreidefarbe für Kontrast ≥ 4.5:1).

