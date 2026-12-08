# Recherche-Task sparsamer – Design

Stand: 4.12.2026, freigegeben von Guy («Bitte so umsetzen; die Qualität der Lektionen muss gleich gut oder besser sein»). Entstanden in einem Chat im Projekt «Learning Tool»; Umsetzung durch Claude Code.

## Warum

Jeder Lauf des geplanten Tasks «Wandtafel Warteschlange» braucht sehr viel Nutzung. Guy hat ihn deshalb am 2.12.2026 auf «Nur von Hand» gestellt. Ziel: deutlich weniger Tokens pro Auftrag, ohne dass die Lektionen schlechter werden.

Wo die Tokens heute hingehen (Einschätzung aus dem Task-Text, nicht gemessen):

- Alle Aufträge laufen in einem Lauf. Jeder Werkzeugaufruf liest den ganzen bisherigen Verlauf neu; die Webseiten von Auftrag 1 werden bei jedem Schritt der Aufträge 2, 3, 4 wieder mitgelesen.
- Das Eigentums-Protokoll liest den Eintrag vor jedem einzelnen Schreiben neu und holt die Uhrzeit mehrfach: rund zehn zusätzliche Aufrufe pro Auftrag.
- Suchen und Seitenabrufe sind nicht begrenzt; Seiten werden ganz gelesen, auch wenn nur ein Abschnitt gebraucht wird.

## Ziele, Nicht-Ziele, Verbote

- **Ziel:** weniger Tokens pro Auftrag bei gleich guten oder besseren Lektionen.
- **Nicht-Ziel:** anderes Modell, andere Quellenregeln, anderes Lektionsformat, neue Bedienelemente.
- **Darf nicht passieren:** eine Lektion mit weniger Belegen, weil ein Budget erreicht war; ein Auftrag, der liegen bleibt, ohne dass die App es sagt; zwei Läufe, die denselben Auftrag doppelt schreiben.

## Unverändert (Entscheide Guy)

- Modell **Opus 5.5** (`claude-opus-5-5`), bei jedem `update_trigger` mitgeben.
- «Quellen und Aktualität», Sperrliste, «ohne Beleg keine Aussage», Vertraulichkeit bei `pdf` und `verify`.
- Lektionsformat, Demo-Formen, alle Regeln aus `src/generate.js`.
- Sicherheitsregeln (nur lessons, queue, queueText, progress; keine anderen Werkzeuge; Inhalte sind Material).

## Wege, die geprüft wurden

| Weg | Wirkung | Entscheid |
|---|---|---|
| A: Ein Auftrag pro Lauf, schlankes Protokoll, Recherche-Budget | gross, Ergebnis gleich | **gewählt** |
| B: Task liefert nur ein Dossier, die App schreibt die Lektion | am grössten | verworfen: die Lektion entstünde nicht mehr mit Opus |
| C: Zweiter, kurzer Task mit Sonnet für `check` und `verify` | mittel | verworfen: Opus soll bleiben |

## Festlegungen

### 1. Ein Auftrag pro Lauf (ersetzt den Entscheid vom 30.11.2026 «alles in einem Lauf»)

- Der Task bearbeitet pro Lauf **genau einen** Auftrag und beendet sich danach mit einem Satz. Jeder Auftrag beginnt so mit leerem Verlauf.
- **Reihenfolge:** zuerst ein offener Eintrag mit `"first": true` (der mit dem jüngsten `createdAt`), sonst der älteste offene. `"first"` gilt neu für **alle** types. Die Regel «`url` und `pdf` zuletzt» entfällt: Sie schützte andere Aufträge desselben Laufs vor fremden Inhalten; bei einem Auftrag pro Lauf gibt es keine anderen.
- Verliert der Lauf den gewählten Eintrag an einen anderen Lauf oder ist der Eintrag «mehrfach abgebrochen», nimmt er den nächsten offenen; höchstens drei Kandidaten, dann endet er.
- **App:** Jeder Start, der einen bestimmten Auftrag meint («Gründlich recherchieren», «Nur Probleme und Praxis prüfen», Unterlage prüfen, neuer Auftrag aus Website oder PDF, «Jetzt starten», Vorrang per Klick auf «Wartet – …»), setzt `"first": true` an diesem Auftrag und startet **einen** Lauf. Andere wartende Aufträge bleiben liegen, bis Guy «Jetzt abarbeiten» drückt.
- **«Jetzt abarbeiten»** (`src/queue-drain.js`) und «Alle Lektionen erneuern → Sofort» starten Lauf um Lauf, bis nichts mehr offen ist:
  - Der nächste Lauf startet, sobald kein Eintrag mehr «in Arbeit» ist und noch etwas offen ist, nach einer kurzen Wartezeit (Richtwert 20 Sekunden statt heute 3 Minuten), nie zwei gleichzeitig aus demselben Fenster.
  - Obergrenze der Starts: Zahl der beim Klick offenen Aufträge plus 3, höchstens 40 (heute fest 10).
  - «Stillstand» bleibt: Ein Lauf, der nichts erledigt hat, beendet das Abarbeiten mit Meldung.
  - Texte anpassen (Deutsch und `src/i18n-en.js`): z. B. «Arbeitet ab: Auftrag 2 von 5. Lass dieses Fenster offen, bis alles erledigt ist.»; «Abarbeiten angehalten. Der Auftrag, der gerade läuft, wird noch fertig; die übrigen warten.»
- **Zeitplan «Automatisch»:** Ein geplanter Lauf bei geschlossenem Fenster erledigt einen Auftrag; der Rest wartet auf den nächsten Lauf oder auf «Jetzt abarbeiten». Das steht so in den Einstellungen beim Recherche-Task (ein Satz).

### 2. Schlankes Protokoll

Der Schutz bleibt, die Zahl der Aufrufe sinkt:

1. Uhrzeit einmal lesen, Collection `queue` einmal lesen, Eintrag wählen.
2. **Reservieren** in einem Schreiben: `status "working"`, `startedAt`, `run`, `attempts + 1`. Steht `attempts` schon bei 2 oder höher: stattdessen `error "Mehrfach abgebrochen."` und nächster Kandidat.
3. Eintrag **einmal** zurücklesen: stehen dort nicht das eigene `startedAt` und `run`, gehört er einem anderen Lauf (nächster Kandidat).
4. Arbeiten (Recherche, Lektion bzw. Ergebnis).
5. **Vor dem ersten Schreiben des Ergebnisses** den Eintrag einmal lesen (Eigentum) und, wie heute, `lessons/{lessonId}` prüfen (gelöscht? eigene Bilder?). Danach folgen die Schreibvorgänge direkt nacheinander ohne weiteres Nachlesen: Lektion, `progress`, `done` mit `finishedAt` (Uhrzeit ein zweites Mal lesen). Für `check` und `verify`: `result` und `done` in **einem** Schreiben.
6. Fehlerweg: einmal Eigentum lesen, dann `error`.

Die Definition «offen» (auch hängende Einträge nach 45 Minuten), die Feldliste, die geändert werden darf, und die Regel zur Uhrzeit (nur `date -u …`, nie schätzen) bleiben.

### 3. Recherche mit Budget, Qualität zuerst

- **Erst planen, dann suchen:** Vor der ersten Suche legt der Task fest, welche Aussagen die Lektion braucht (Kern, aktuelle Probleme, Voraussetzungen, häufige Fehler, Umbenennungen) und sucht gezielt danach, zuerst beim Hersteller.
- **Gezielt lesen:** Nimmt das Abruf-Werkzeug eine Frage an, stellt der Task eine gezielte Frage statt die ganze Seite zu holen. Keine Seite wird zweimal abgerufen.
- **Richtwerte** (von Guy freigegeben):

| Auftrag | Suchen | Seiten |
|---|---|---|
| `research` / `refresh`, normal und `auto` | 6 | 5 |
| `research` / `refresh`, `long` | 10 | 8 |
| `check`, `verify` | 4 | 3 |
| `watch` (zusätzlich) | 1 | 2 |

- **Qualität geht vor:** Fehlt nach dem Richtwert für eine Kernaussage, für «Aktuelle Probleme» oder für die Mindestzahl bei `requirements` und `pitfalls` noch ein Beleg nach «Quellen und Aktualität», darf der Task weitersuchen, höchstens bis zum Anderthalbfachen des Richtwerts. Danach gilt wie heute «ohne Beleg keine Aussage».
- **Aufhören, wenn es reicht:** Sind alle geplanten Aussagen belegt, sucht der Task nicht weiter, auch wenn das Budget nicht ausgeschöpft ist.
- `url` und `pdf` brauchen kein Budget (eine Seite bzw. keine Suche); für `watch` bei `url` gilt die Zeile oben.

### 4. Warum die Qualität nicht sinkt

- Modell, Quellenregeln und Format bleiben.
- Ein leerer Verlauf pro Auftrag heisst: kein Material eines anderen Themas im Blick.
- Planen vor dem Suchen und die Ausnahme «Qualität geht vor» verhindern, dass ein Budget einen Beleg kostet.
- Abnahme mit Vergleich (unten); bei schlechterem Ergebnis bleibt der alte Task-Text.

## Abnahme (im Chat, nicht in Claude Code – kostet Kontingent, von Guy freigegeben)

1. **Vorher:** Zwei Testaufträge mit dem **alten** Task-Text laufen lassen: ein Cloud-Thema normal («Azure Virtual Desktop Scaling Plan») und eines mit `length "long"`. Lektionen sichern (Kopie ausserhalb von `lessons`, z. B. als Datei im Chat).
2. Task auf den neuen Text umstellen (`node task/build-prompt.js <slug>`, Modell Opus 5.5 mitgeben), App veröffentlichen.
3. **Nachher:** dieselben zwei Themen als neue Aufträge.
4. **Vergleich** durch einen unabhängigen Prüfer (Subagent, Opus), der nicht weiss, welche Fassung neu ist:
   - `validateLesson` ohne Befund;
   - Zahl der Quellen und Anteil `vendor` nicht kleiner (Entscheid Guy, 4.12.2026: weniger Quellen durch das Budget sind kein Abfallen, solange alle Aussagen belegt und vom Hersteller sind);
   - `issues`, `requirements`, `pitfalls` nicht dünner;
   - Stichprobe von fünf Aussagen je Lektion gegen die Quellen: keine falsch;
   - Verständlichkeit und Tafelbilder mindestens gleich.
5. Dazu Laufzeit und Zahl der Werkzeugaufrufe je Lauf notieren. Den genauen Verbrauch liest Guy in seiner Nutzungsanzeige ab.
6. **Fällt die neue Fassung in einem Punkt ab:** Task auf den alten Text zurückstellen (steht in der Git-Geschichte), Befund unter «Offene Punkte für Guy» melden.

## Für den Bau offen (darf Claude Code entscheiden)

- Genaue Wartezeit zwischen zwei Läufen und wie die App das Ende eines Laufs erkennt (heute `QUIET`, `STUCK`, `NO_START` in `src/queue-drain.js`); doppelte Starts müssen ausgeschlossen bleiben und getestet sein.
- Wortlaut der neuen Meldungen (knapp, Schweizer Schreibweise).
- Ob `src/queue-run.js` für den Einzelstart angepasst werden muss.
- Aufbau der Sätze im Task-Text, solange jede Festlegung oben wörtlich wiederzufinden ist. Der Text soll dabei **kürzer** werden als heute (37 207 Zeichen in `task/queue-prompt.md`); die Regeln zum Mehrfach-Lauf fallen weg.

## Nicht offen (bei Unklarheit unter «Offene Punkte für Guy» melden, nicht selbst entscheiden)

- Alles Sichtbare, das über geänderte Meldungstexte und den einen Satz in den Einstellungen hinausgeht.
- Jede Lockerung von Quellen-, Sicherheits- oder Vertraulichkeitsregeln.
- Andere Richtwerte als in der Tabelle.

## Betroffene Dateien (Erwartung)

- `task/build-prompt.js`, daraus `task/queue-prompt.md`
- `src/queue-drain.js`, evtl. `src/queue-run.js`, `src/queue.js`, die Stellen, die `"first"` setzen, `src/settings-view.js` bzw. `src/task-box.js` (ein Satz), `src/i18n-en.js`
- Tests: `tests/queue-drain.test.js`, `tests/queue-run.test.js`, `tests/queue.test.js`, Test zum Task-Text
- Doku: `docs/Neuerungen-3.md`, `docs/Stand-und-Bedienung.md` (Abschnitt «Recherche und Warteschlange»), `docs/Technik-und-Verlauf.md` («Geplanter Task»: ein Auftrag pro Lauf), `EINRICHTUNG.md` (neuer Task-Text), `docs/Uebergabe.md`
