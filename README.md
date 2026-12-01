# Wandtafel Lernstudio

Eine persönliche Lern-App, die Themen an einer animierten Wandtafel erklärt: Sie zeichnet ein Bild Schritt für Schritt, liest dazu vor und lässt dich ausprobieren, nachfragen und vertiefen. Gedacht als Entdeckungswerkzeug, nicht als Prüfungstrainer.

Die App läuft als Artifact innerhalb von Claude. Claude erzeugt die Lektionen, liest vor und speichert die Daten.

**Einrichten:** siehe [EINRICHTUNG.md](EINRICHTUNG.md).

## So sieht es aus

Bildschirmfotos mit Beispieldaten (1280 px breit, Design «Kreidetafel»). Alle Bilder liegen in [docs/screenshots](docs/screenshots).

| | |
|---|---|
| ![Wandtafel mit allen Lektionen als Netz](docs/screenshots/01-landkarte.png) **Wandtafel:** alle Lektionen als Netz, Fortschritt und Herkunft auf einen Blick. | ![Lektion an der Wandtafel](docs/screenshots/02-lektion.png) **Lektion:** die Tafel zeichnet im Takt der Erklärung, der aktuelle Satz steht am Kasten. |
| ![Frage wird zur Tafel](docs/screenshots/03-frage-an-der-tafel.png) **Frage wird zur Tafel:** Claude beantwortet eine Frage mit Zusatzschritten an der Tafel, als Abzweigung «1a» anhängbar. | ![Was wäre, wenn der Dateiserver ausfällt](docs/screenshots/04-was-waere-wenn.png) **Was wäre, wenn …:** ein Kasten fällt aus, die Tafel zeigt, was betroffen ist. |
| ![Zwei Dinge nebeneinander](docs/screenshots/05-vergleich.png) **Vergleichen:** zwei Lektionen oder Begriffe in drei Spalten, nur Unterschiede auf Knopfdruck. | ![Roter Faden zwischen zwei Lektionen](docs/screenshots/06-roter-faden.png) **Roter Faden:** der Weg zwischen zwei Lektionen, fehlende Zwischenstücke werden sichtbar. |
| ![Tafel aus dem Kopf aufbauen](docs/screenshots/07-tafel-aus-dem-kopf.png) **Tafel aus dem Kopf aufbauen:** die Kästen in der richtigen Reihenfolge setzen. | ![Erklär es mir](docs/screenshots/08-erklaer-es-mir.png) **Erklär es mir:** selbst erklären, die Tafel zeigt, was genannt und was ausgelassen wurde. |
| ![Störfall üben](docs/screenshots/09-stoerfall.png) **Störfall üben:** eine Lage aus der Praxis Schritt für Schritt eingrenzen. | ![Fünf-Minuten-Runde](docs/screenshots/10-fuenf-minuten-runde.png) **Fünf-Minuten-Runde:** fällige Karten, eine Tafel und ein Fall, gemischt aus mehreren Lektionen. |
| ![Menü «Mehr» als Kacheln](docs/screenshots/11-menue-mehr.png) **Menü «Mehr»:** Stimme und Tempo, Kacheln für Ansichten, Claude-Aufrufe getrennt. | |

## Was die App kann

**Lektionen**
- Thema eingeben, Länge wählen (5–8, 5–16 oder 10–16 Schritte), Lektion entsteht in Sekunden bis Minuten.
- Lektionen auch aus eigenen Screenshots, einer Website, eigenem Text oder einem PDF.
- «Gründlich recherchieren» lässt einen geplanten Task die Lektion mit aktuellen Quellen neu schreiben.
- Inhalte auf Deutsch (Schweizer Schreibweise) oder Englisch.

**An der Tafel**
- Tafelbild mit Kästen, Symbolen, Pfeilen und Ablauf-Animation; ein Bild kann über mehrere Schritte wachsen.
- Vorlesen mit der Claude-Stimme oder der eingebauten Stimme, Text zum Mitlesen, Zeiger auf das gerade Besprochene.
- Spul-Balken von Satz zu Satz, Schrittübersicht, Sprechtempo, Vollbild, Tastatur (Pfeile, Leertaste).
- Demos «Probier es aus»: Schalter umlegen und sehen, was passiert, oder ein vereinfachtes Einstellungsfenster durchklicken.
- Befehle (cmd, PowerShell, CLI) pro Schritt in einer eigenen Liste mit Kopier-Knopf.
- Bekannte aktuelle Probleme einer Technologie, mit «Troubleshooting-Weg erklären».

**Vertiefen**
- Kasten auf der Tafel oder Begriff im Text anklicken: kurz erklären, als Lektion vertiefen oder für später merken.
- Fragen per Tastatur oder Mikrofon; die Antwort kommt mit einer kleinen Skizze.
- Begriffe mit Erklärung, Tipps «Wie weiter?», Karteikarten.

**Wandtafel**
- Alle Lektionen als Netz, das mitwächst: Suche, Zoom, «Karte aufräumen», Merkliste, Warteschlange.

**Einstellungen**
- Zwei Versionen: «Klar strukturiert» (eindeutige, wörtliche Sprache, fester Aufbau, Vorschau, ruhige Darstellung; für Lernende im Autismus-Spektrum optimiert) und «Standard».
- Vier Designs: Kreidetafel, Schiefertafel, fleXunite, Dunkel.
- Vorwissen und Interessen für passende Vergleiche und Beispiele.
- Sicherung als Datei herunterladen und einlesen: Lektionen, eigene Bilder, Notizen, eigene Karten, Wandtafel, Fortschritt, offene Warteschlange, Tipps, Einstellungen.
- Antworten auf eigene Fragen als Notiz am Schritt speichern; Notizen stehen auch auf dem Spickzettel.
- Selbsttest am Ende der Lektion aus den vorhandenen Karteikarten (ohne Aufruf von Claude).
- Eigene Karteikarten schreiben, Karten ändern oder ausblenden; das bleibt bei einer neuen Fassung der Lektion erhalten.
- Rückblick auf die letzten 7 Tage auf der Wandtafel.
- Lektion mit Reitern unter der Tafel (Erklärung, Befehle, Ausprobieren, Fragen und Notizen, Selbsttest); die Bedienleiste bleibt beim Scrollen sichtbar.
- Lernhilfen nur im Modus «Lernen», einzeln abschaltbar: Fehlersuche üben (aus «In der Praxis»), gemischte Wiederholung über alle Lektionen, «Erklär es selbst» mit Rückmeldung von Claude, Liste schwieriger Karten.
- Ein neuer Auftrag («Gründlich recherchieren», «Nur Probleme und Praxis prüfen», Website oder PDF) startet den geplanten Task sofort, statt auf den nächsten Lauf zu warten.
- Suche im Inhalt aller Lektionen (Schritte, Befehle, Begriffe, Karten, Praxis, Notizen) über das Suchfeld der Wandtafel.
- Stimme: Bei Limit oder Ausfall der Claude-Stimme springt die eingebaute ein (abschaltbar); der Grund steht oben in der Lektion. Ein Tempowechsel startet die Lesung nicht neu.
- Teil-Aktualisierung: nur «Aktuelle Probleme» und «In der Praxis» neu recherchieren; Schritte, Bilder und Fortschritt bleiben.

## Voraussetzungen und Grenzen

- Läuft nur in Claude; jede Person braucht ein eigenes Claude-Konto mit bezahltem Plan und ihre eigene Kopie der App.
- Die Claude-Stimme und das Mikrofon gibt es im Hauptfenster von Claude Desktop und in Chrome, nicht im Fenster der installierten Mac-App. Dort spricht die eingebaute Stimme von macOS.
- Bilder aus Hersteller-Dokumentationen lassen sich nicht automatisch holen; eigene Screenshots funktionieren.
- Die Sicherung enthält eigene Bilder als Text in der Datei; mit vielen Bildern wird sie entsprechend gross.
- Die Bedienoberfläche gibt es auf Deutsch und Englisch (umschaltbar in den Einstellungen).
- Lektionen aus Claude-Wissen können veraltet sein. Die App kennzeichnet sie als «Schnellversion».

## Aufbau

Kein Build-Schritt: `index.html` lädt die ES-Module aus `src/` direkt.

| Datei | Aufgabe |
|---|---|
| `src/app.js` | Start, Zustand, Wechsel zwischen den Ansichten, Wandtafel, Verdrahtung aller Teile |
| `src/lesson-view.js`, `src/lesson-parts.js` | Ansicht «Lektion»; für sich stehende Teile (aktuelle Probleme, «In der Praxis», Spickzettel, Rückverweise) |
| `src/settings-view.js` | Ansicht «Einstellungen» |
| `src/listview.js`, `src/paths.js` | Lektionen als Liste; Lernpfade und Rückverweise |
| `src/practice-view.js`, `src/sheet.js` | Kasten «In der Praxis»; Spickzettel |
| `src/review.js` | Wiederholen nach Abstand (Fächer und Fälligkeit) |
| `src/schema.js` | Lektionsformat prüfen und bereinigen (`validateLesson`, `sceneOf`) |
| `src/generate.js` | Prompts und Erzeugung von Lektionen, Tipps und Bildschritten |
| `src/scene.js`, `src/icons.js` | Tafelbild zeichnen, Zeiger, Ablauf-Animation |
| `src/player.js` | Schritt-Ablauf: zeichnen, sprechen, spulen, Auto-Play |
| `src/voice.js` | Claude-Stimme, eingebaute Stimme, stumm |
| `src/demo.js` | Demos «Probier es aus» |
| `src/ask.js` | Fragen und Diktat |
| `src/map.js` | Wandtafel: Anordnung, Zeichnen, Verschieben |
| `src/store.js` | Datenbank: Lektionen, Netz, Fortschritt, Einstellungen, Warteschlange, Sicherung, Eigenes pro Lektion, Teil-Aktualisierung |
| `src/extras.js`, `src/notes-view.js`, `src/card-editor.js`, `src/cards-view.js` | Notizen und eigene Karteikarten (Sammlung `extras`) |
| `src/mc.js` | Multiple Choice: Auftrag an Claude, Prüfung der Antwort, Anzeige (Fragen liegen in `extras/{lessonId}.quiz`) |
| `src/selftest.js`, `src/week.js`, `src/backup.js` | Selbsttest, Wochenrückblick, Bilder in der Sicherung |
| `src/images.js`, `src/imageview.js`, `src/editor.js` | eigene Bilder, Bildschritte, Markierungen bearbeiten |
| `src/cards.js`, `src/quiz.js` | Karteikarten und «Zeig mir, wo» auf Screenshots |
| `src/queue.js`, `src/sources.js` | Warteschlange, Eingaben einordnen, PDF lesen |
| `src/i18n.js`, `src/i18n-en.js` | englische Bedienoberfläche: Übersetzer und Wörterliste |
| `task/build-prompt.js` | erzeugt den Text für den geplanten Task (`task/queue-prompt.md`) |
| `styles.css` | Darstellung und Designs |

Eine Lektion ist ein JSON-Dokument: Schritte mit einem Tafelbild auf einem Raster von 6 × 4 Feldern, gesprochenen Zeilen, optional Demo, Befehlen und Ablauf, dazu Begriffe, Karteikarten, Tipps und bekannte Probleme. Das Format steht in `src/generate.js` (`LESSON_FORMAT`, `LESSON_RULES`).

Sicherheitsregeln im Code: Werte von Claude oder aus der Datenbank werden nie als Markup eingesetzt (nur `textContent`), Links nur mit `https://`.

## Entwickeln

```
npm install
npm test
```

- Tests laufen mit Node 22 und jsdom (`node --test tests/*.test.js`).
- `npm run lint` prüft mit ESLint (kommt mit `npm install`) auf unbekannte Namen. Nach dem Verschieben von Code zwingend, weil die Tests nicht jeden Pfad ausführen.
- Regel: Eine neue Funktion kommt als eigene Datei mit eigenen Tests; `src/app.js` verdrahtet nur. Ansichten bekommen alles, was sie brauchen, als ein Paket (`ctx`); Werte, die sich ändern, als Abfrage- oder Setzfunktion, nie als Kopie. `tests/structure.test.js` hält die Grösse von `app.js` und `lesson-view.js` fest: Wird die Grenze erreicht, wird ausgelagert, nicht die Grenze erhöht.
- `tests/smoke/` enthält Durchläufe im Browser (Playwright mit Chrome), mit nachgestellten Claude-Fähigkeiten.
- Nach Änderungen an `src/generate.js` oder `task/build-prompt.js` den Task-Text neu erzeugen: `node task/build-prompt.js <slug> > task/queue-prompt.md`, dann den geplanten Task aktualisieren.

## Dokumente

- [EINRICHTUNG.md](EINRICHTUNG.md): eigene Kopie einrichten
- `docs/superpowers/specs/`: ursprüngliche Entwürfe (in Teilen überholt)
- `docs/abnahme.md`: Abnahme der ersten Fassung

## Stand

Automatisch getestet und von unabhängigen Reviews durchgesehen. Privates Projekt ohne Gewähr und ohne Support.
