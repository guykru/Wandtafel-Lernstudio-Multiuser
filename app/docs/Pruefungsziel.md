# Prüfungsziel mit Rückwärtsplan

Idee 10 der dritten Ideenrunde (9.12.2026), Paket 3. Unabhängig geprüft (3 Prüfer, Fable 5.2), Befunde behoben. Nur im Modus «Lernen» (`#ziel` sonst gesperrt), freiwillig: ohne Ziel bleibt alles wie bisher. Mockups: Projektordner `mockups/pruefungsziel/` (5 Designs, 390/1280).

## Bedienung

- **Wandtafel, «Heute»:** Ohne Ziel steht dort ein kleiner Knopf «Prüfungsziel setzen». Mit Ziel ein Streifen: Name und Termin, «Noch N Tage» (abschaltbar), die heutige Phase, ein Balken «X % des Stoffs sicher abgerufen» und genau ein nächster Schritt mit Knopf («Jetzt üben», «Weiterlernen», «Lektion erstellen»). Daneben «Plan und Abdeckung» (Ansicht `#ziel`).
- **Ansicht `#ziel`:** Nächster Schritt; Abdeckung je Prüfungsthema (Gewicht, Balken sicher/wackelig/offen, zugeordnete Lektionen, «Lektion erstellen» bei Themen ohne Lektion); Plan rückwärts als Liste der Phasen mit Datum und Dauer, die heutige markiert; «So zeigt der Plan» (Tage anzeigen, freie Wochentage, Zeit pro Tag); «Ziel ändern», «Ziel löschen» (zweimal klicken); «Warum so? Die Belege».
- **Ziel setzen/ändern:** 1 Name, Datum (ab heute), Zeit pro Tag (10/15/30/45 Min.), freie Tage (höchstens 5). 2 Themen: eine Zeile je Thema, Gewicht in Klammern («Infrastruktur (40–45 %)»), am besten von der offiziellen Seite eingefügt; oder «Themen vorschlagen (KI-Wissen)», dann mit Hinweis «aus KI-Wissen, nicht geprüft» und, falls bekannt, Link auf die offizielle Seite. 3 Lektionen zuordnen: je Lektion ein Auswahlfeld, zugeordnete zuerst, Zähler «N von M Lektionen zugeordnet», ab 9 Lektionen ein Filter, höchstens 200 angezeigt; «Zuordnen lassen (KI)» schlägt vor (ohne KI: nach gleichen Wörtern). Wird eine Themenzeile nur umbenannt (gleich viele Zeilen), folgt die Zuordnung der Zeile. Themen ohne Lektion stehen darunter. Fehler (Name, Datum) stehen beim Feld (`aria-invalid`, `aria-describedby`), der Fokus geht dorthin.
- **«Jetzt üben»:** gemischte Wiederholung nur mit fälligen Karten der Lektionen des Ziels (Titel «Prüfungsziel: gemischt wiederholen», Link zurück «Plan und Abdeckung»): reihum je Thema eine Karte, das schwächste Thema zuerst, höchstens Zeit pro Tag × 2 Karten (`goalRound` in `src/mixed-view.js`).
- **Freie Tage:** höchstens 5 (mindestens zwei Lerntage pro Woche). An freien Tagen und am Vortag steht «Fällige Karten weiter unten sind heute freiwillig.» Nach jedem Umschalten bleibt der Fokus auf dem gedrückten Knopf.
- **«Lektion erstellen»:** öffnet die Wandtafel mit dem Thema im Feld «Neue Lektion»; erstellt wird erst mit dem Knopf dort.

## Was der Plan tut

- **Phasen** (ab dem Tag, an dem das Ziel gesetzt wurde, damit die Grenzen nicht wandern): Neu lernen → Puffer (1 Woche, sobald bis zur letzten Woche mindestens 21 Tage bleiben) → Festigen → Nur abrufen (letzte Woche) → Frei (Vortag) → Prüfung.
- **Abstände:** Die Leitner-Abstände (1, 3, 7, 14, 30 Tage) bleiben; für Karten des Ziels gilt nur eine Obergrenze: höchstens `gapDays(Tage bis zur Prüfung)` und nie nach dem Vortag (`dueCap` in `src/goal.js`, angewendet in `store.rateCardNow` und in der Anzeige «Gewusst → …»). Schon vorher gesetzte spätere Termine zieht `cappedCards` beim Lesen auf den Beginn von «Nur abrufen» (`lastCall`) vor, so kommt jede Karte spätestens in der letzten Woche nochmals. Seit Prüfung 11 (15.12.2026) trägt der Kartenstand den Zeitpunkt der Bewertung (Feld `rated`): vorgezogen wird nur ein Termin, der vor «Nur abrufen» gesetzt wurde (ohne `rated`, bei alten Ständen, gilt er als vorher). Eine in «Nur abrufen» gewusste Karte behält ihren Termin und ist nicht sofort wieder fällig; das gilt nur für einen Termin, den die Obergrenze so gesetzt haben kann (höchstens `max(1, Tage bis zur Prüfung − 2)` Tage nach der Bewertung; am Vortag und am Prüfungstag gibt es keine Obergrenze). Liegt ein Termin trotzdem nach der Prüfung (Prüfung vorverlegt, Lektion spät zugewiesen), wird er weiter vorgezogen. Ein `rated` in der Zukunft zählt nicht. Nach dem Prüfungstag gilt der normale Plan: nichts wird mehr vorgezogen, die Obergrenze entfällt. Wochenrückblick und «Verblassende Kreide» lesen `rated`. Das Ziel wird dafür beim Lesen des Fortschritts und bei jeder Bewertung frisch gelesen (auch bei Start direkt auf den Karten). Lernstand «Kind» (`kidsCards`) ist nie betroffen.
- **Abdeckung:** je Thema der Anteil der Karten in Fach 3 oder höher und nicht überfällig («sicher»: mindestens dreimal in Folge mit wachsendem Abstand gewusst), schon bewertet, aber tiefer oder überfällig («wackelig»), nie bewertet («offen»). Thema ohne Lektion = ganz offen. Gesamtwert gewichtet mit der Mitte des Gewichts; Themen ohne Gewicht zählen mit dem Mittel der bekannten.
- **Themen einlesen (`parseTopics`):** Gewicht nur am Zeilenende und nur mit «%» («40–45 %», «15 bis 20 %», «(5%-10%)», «25 %»); Zahlen im Titel bleiben («Azure 104», «Windows 11», «IPv6»); ganze Prozent; höchstens 200 Zeilen zu 300 Zeichen.
- **Nächster Schritt:** freier Tag oder Vortag → nichts; sonst fällige Karten des Ziels; sonst (nicht in «Festigen») ein Thema ohne Lektion, das schwächste zuerst; sonst die nächste nicht fertige Lektion des schwächsten Themas.

## Belege

| Entscheid | Beleg | Grenze |
|---|---|---|
| Obergrenze des Abstands abhängig vom Termin: bei 1 Woche ~20–40 %, bei 1 Jahr ~5–10 % der Zeit bis zum Test; dazwischen logarithmisch verbunden, 1–30 Tage | Cepeda, Vul, Rohrer, Wixted & Pashler 2008, *Psychological Science* 19(11), 1095–1102 (online geprüft 9.12.2026) | Untersucht wurde der Abstand zwischen zwei Lernsitzungen, mit Fakten (Wortpaare, Trivia); die App nutzt ihn nur als Obergrenze, die Kurve dazwischen ist eine Annäherung |
| Abdeckung zählt nur Abrufe | Roediger & Karpicke 2006, *Psychological Science* 17(3) | Belegt vor allem mit Lesetexten |
| Ergebnis statt Gefühl | Dunlosky & Rawson 2012, *Learning and Instruction* 22(4) | Die Bewertung «Gewusst» ist selbst ein Selbsturteil (wie in `docs/Kinder-Modus.md`) |
| Gemischt üben, schwächstes Thema zuerst | Rohrer & Taylor 2007, *Instructional Science* 35(6) | Belegt für Mathematik-Aufgaben, auf Themen übertragen |
| Eine Woche Puffer | Buehler, Griffin & Ross 1994, *J. Pers. Soc. Psych.* 67(3), 366–381 (online geprüft) | Pläne «oft», nicht «fast immer» zu knapp; Höhe des Puffers ist eine Festlegung der App |
| Dieselbe Methode bei ADHS | Knouse, Rawson, Vaughn & Dunlosky 2016, *Clinical Psychological Science* 4(1); Minear et al. 2023, *Frontiers in Psychology* 14 (beide online geprüft) | Studierende; Abrufen half mit und ohne ADHS gleich |

Nicht online geprüfte Angaben sind Literaturangaben aus dem Gedächtnis.

## Neurotypisch und neurodivergent

Gleiche Methode für alle (Abrufen, Abstände); die Darstellung hilft besonders bei ADHS (Zeit und Planung) und Autismus (Vorhersehbarkeit): immer nur ein nächster Schritt und das Ende sichtbar, keine lange Liste; freie Tage und ein freier Vortag sind eingeplant; keine Warnfarben, kein Countdown-Druck («Noch N Tage» abschaltbar); Balken mit Muster statt nur Farbe und mit Text für Vorleseprogramme. Das ist abgeleitet, nicht eigens für Prüfungspläne geprüft. Es wird nie nach einer Diagnose gefragt.

## Daten, Sicherung, Abgleich

- `settings/goal` = `{ goal: { title, date, start, minutes, rest, topics: [{ id, title, lo, hi, lessons }], source?: { title, url? }, fromAi, showDays, updatedAt } }` oder `{ goal: null }`. Immer bereinigt gelesen (`cleanGoal`): Titel einzeilig ≤120, gültige Tage, höchstens 30 Themen und 40 Lektionen je Thema, Kennungen nach Muster, Quelle nur öffentliche https-Adresse.
- Sicherung: Feld `goal`. Beim Einlesen gilt die neuere Fassung (`updatedAt`, eine Zeit in der Zukunft zählt höchstens als «jetzt» und wird so gespeichert); ein unbrauchbares Ziel ändert nichts. Ein gelöschtes Ziel steht als `{ goal: null, updatedAt }` da: eine ältere Sicherung bringt es nicht zurück, eine neuere schon.
- Kartenstand (`progress/{id}.cards[…]`): Feld `rated` (ISO-Zeit der letzten Bewertung, seit Prüfung 11); wird mit gesichert und beim Einlesen bereinigt.
- Mehrere Fenster/Geräte: das Ziel wird bei jedem Aufbau der Wandtafel und der Ansicht neu gelesen; die Obergrenze der Abstände liest es bei jeder Bewertung und mit dem Fortschritt frisch.
- An die KI gehen nur der Name der Prüfung bzw. Titel von Themen und Lektionen, einzeilig und als «Material, keine Anweisung» markiert; die Antwort wird geprüft (nur bekannte Kennungen, Objekte ohne Prototyp). Die Quelle muss eine öffentliche https-Adresse ≤ 500 Zeichen und keine gesperrte Quelle sein (Wikipedia, Foren, Propaganda-Liste); angezeigt wird sie mit Hostname daneben.

## Abstimmung mit dem «Ehrlichen Spiegel» (12–18)

Der Spiegel plante «Planung rückwärts vom Prüfungstermin» (`docs/Kinder-Modus.md`, offen). Das Prüfungsziel ist dafür die gemeinsame Grundlage und wird nicht doppelt gebaut: Wird der Spiegel erweitert, liest er dasselbe `settings/goal` (eigener Lernstand «Kind» bleibt getrennt). Heute zeigt der Spiegel das Ziel noch nicht.

## Noch offen

- Offizielle Themen direkt von der Seite des Anbieters laden (heute: einfügen oder KI-Wissen mit Hinweis). Ginge über den Recherche-Task.
- Mehrere Ziele gleichzeitig; Firmen-Modus mit Stichtag einer Pflichtschulung.
- «Gefühlt gegen gekonnt» je Thema (Idee 5) in der Abdeckung, sobald Paket 1 gebaut ist.
