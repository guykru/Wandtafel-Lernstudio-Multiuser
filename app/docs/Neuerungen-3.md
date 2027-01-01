# Wandtafel Lernstudio – Neuerungen 3

Stand: 16.12.2026 (zuletzt: Vorschläge zur Optimierung, PR 268, veröffentlicht als Version 1797415070-faa7; davor Prüfung 11, PR 266, veröffentlicht als Version 1797332018-6eb2).

## Schrift auf dem Handy mindestens 12 px (PR 322, 26.12.2026)

- Befund C-2 der vierzehnten Prüfung, Entscheid Guy («Mit Bildern zeigen»). Bis 600 px Breite wirkte die Schrift im Lektionsbild in Hell, Dunkel, Schiefertafel und fleXunite nur 8 bis 11 px gross, auf der Tafel 11,3 px.
- Ursache: Das SVG wird auf 640 von 960 Einheiten verkleinert. Die Grössen der Kreidetafel lassen sich nicht übernehmen, weil die serifenlose Schrift breiter ist und aus den Kästen ragte.
- Neu ist in diesen vier Designs das Lektionsbild 832 statt 640 px und die Tafel 768 statt 720 px breit (`styles.css`, letzter Abschnitt). Die Umbrüche in den Kästen bleiben gleich. Dafür ist weniger auf einmal zu sehen; seitlich schieben und Nachrücken zum besprochenen Element wie bisher.
- Gemessen im Chromium bei 320 und 390 px: kleinste Schrift im Lektionsbild 12,1 px, auf der Tafel 12,0 px, nichts ragt aus einem Kasten.
- Nicht geändert: Kreidetafel (die kompakte dreizeilige Unterzeile wirkt dort 9,3 px), kleine Tafeln in Übungen und Antworten, kleine Schilder unter den Lektionen der Tafel, Fenster von 601 bis 900 px.
- Zusammengeführt und veröffentlicht am 26.12.2026, Version 1798303128-d575.
- Tests: `tests/schrift-handy.test.js`. Nachmessen und Bilder: `node tests/smoke/schrift_messen.cjs [Bildordner]`.

## Recherche-Task mit Opus 5.6 (PR 293, 24.12.2026; ersetzt PR 279)

- Der Task «Wandtafel Warteschlange» läuft neu mit Opus 5.6 statt Opus 5.5 (Entscheid Guy). Der Task selbst ist seit dem 22.12.2026 umgestellt.
- `src/task-schedule.js` schickt beim Umschalten des Zeitplans neu `claude-opus-5-6` mit. Bis zur Veröffentlichung setzt die laufende App den Task beim Umschalten auf Opus 5.5 zurück.
- `CLAUDE.md`: Regel zu unabhängigen Prüfungen angepasst (3 Prüfer auf Fable 5.2, Start nur durch Guy; seit 24.12.2026 ohne Ausweichmodell).

## Vierte Ideenrunde: sieben neue Lernfunktionen (PR 270, 16.12.2026)

Zusammengeführt als PR 271 (enthält PR 270 und die Behebung der Prüfung) und veröffentlicht am 16.12.2026, Version 1797423818-2838. Ideen-Seite und Mockup von Guy freigegeben («So bauen», 16.12.2026); Bilder der Umsetzung in den Projektdateien `mockups/ideen-4/umgesetzt/`. Gebaut mit Opus 5.5. Belege im Kopf von `src/ideen4.js`.

- **1 Karten anders fragen** (Butler et al. 2017): Beim Wiederholen zeigt eine Karte ab dem zweiten Durchgang manchmal eine andere Fassung der Frage (Hinweis «anders gefragt · Fassung k von n», Knopf «Ursprüngliche Frage zeigen»). Die Fassungen schreibt die KI einmal je Kartensatz im Hintergrund (Standard-Stufe, Verbrauch «Anders gefragt»). Eigene Karten nur mit «Anders fragen erlauben» im Karten-Editor. Lernhilfe «Karten anders fragen», Standard ein, aber nie bei «Klar strukturiert» (Standard-Darstellung) und nie im Kinder-Modus.
- **2 Einprägehilfe** (Minear et al. 2023; ADHS): Bei neuen Karten fragt die Antwortseite «Wie merkst du dir das?» (drei Wege: Mit Bekanntem verknüpfen, Eigenes Beispiel, Bild im Kopf), höchstens drei je Runde, ohne KI. Gespeicherte Merkhilfen stehen später auf der Antwortseite (Ändern, Löschen). «Nie fragen» schaltet die Lernhilfe aus.
- **3 Meine Fehler** (Metcalfe 2017): Falsche Antworten aus Multiple Choice, Verwechsler-Training und «Nochmals» bei Karteikarten landen in einem Fehlerheft (höchstens 50, einmal richtig = weg). Auf der Wandtafel in der Zeile «Heute» und als Kachel «Meine Fehler» im Reiter «Üben»; «Nochmals versuchen» mit zwei Antworten zur Wahl, «Zum Schritt».
- **4 Vorwissens-Check** (Kalyuga 2007, Expertise-Umkehr): Einstellung «Vor einer neuen Lektion kurz prüfen, was ich schon weiss», Standard aus. Drei Fragen vor dem ersten Abspielen (gespeicherte Multiple-Choice-Fragen, sonst ein Aufruf der schnellen Stufe, Verbrauch «Vorwissen»). Bekannte Schritte bekommen «kennst du schon», ihre Karten kommen in Fach 1, die Lektion beginnt beim ersten unbekannten Schritt («Doch alles ansehen» bleibt).
- **6 Wochenblick für Eltern** (Kraft & Rogers 2015): In «Für Eltern» (Pico) und auf der entsperrten Elternseite: Tage und Fragen dieser Woche, «Neu sicher», eine Gesprächsfrage aus dieser Woche mit «Antwort zum Nachlesen». Ohne KI; nicht für 12–18.
- **7 Karten einlesen und ausgeben**: Im Karten-Editor Liste einfügen oder Datei (.txt, .csv) wählen; Trennzeichen (Tabulator wie Anki, Semikolon, Komma) wird erkannt, Vorschau mit übersprungenen Zeilen (keine Antwort, gibt es schon). Höchstens 500 Zeilen, nur Text; HTML aus Anki wird Text. Grenze für eigene Karten (40) gilt. Ausgeben: «Karten als Liste kopieren», «Als Datei speichern» (Tabulator-Liste).
- **8 Stufen vergleichen**: Einstellungen → Daten und Technik → Verbrauch → «Stufen vergleichen». Blindvergleich «schnell» gegen «Standard» an Merkbild, Multiple Choice, Störfall und Lernpfad, je 10 Paare (rund 80 Aufrufe, Verbrauch «Stufenvergleich»). Gespeichert wird nur die Zählung auf dem Gerät. Vorschlag «schnelle Stufe», wenn «Standard besser» höchstens jedes fünfte Mal; umgestellt wird nichts (erst nach Guys Ja in einem eigenen PR). Lektionen für Kinder kommen nicht in den Vergleich.
- Abweichungen vom Mockup: Verwechsler hat keinen KI-Aufruf und fehlt deshalb im Vergleich; das Fehlerheft sammelt Multiple Choice, Verwechsler und Karteikarten (nicht «Tafel wird leerer» und Störfall); nach dem Vorwissens-Check werden spätere bekannte Schritte beim Abspielen nicht übersprungen, nur markiert.
- Datenformat: neues Unterobjekt `learn4` in `extras/<id>` (geprüft in `cleanLearn4`, beim Abgleich zusammengeführt mit `mergeLearn4`); neue Einstellungen `aidVariants`, `aidMemo`, `aidErrors` (ein), `priorCheck` (aus).
- Kinder: Die neuen KI-Aufträge (andere Fassungen, Vorwissens-Fragen) tragen bei Lektionen für Kinder die feste Alters- und Inhaltsregel.
- Dateien: neu `src/ideen4.js`, `src/ideen4-view.js`, `src/tier-compare.js`, `src/tier-compare-view.js`; geändert u. a. `cards.js`, `cards-view.js`, `card-editor.js`, `mixed-view.js`, `aids-view.js`, `lernideen-view.js`, `learn-boxes.js`, `lesson-view.js`, `pico-view.js`, `kids-lock-view.js`, `settings-view.js`, `usage-view.js`, `extras.js`, `store.js`, `i18n-en.js`, `styles.css`.
- Tests: `tests/ideen-4.test.js`, `tests/ideen-4-app.test.js`, `tests/stufenvergleich.test.js`, ergänzt `kinder-modus`, `eltern-sperre`, `sicherheit` (Kartenliste einlesen), `pruefung-11-b-kinder-auftraege`.

### Unabhängige Prüfung von PR 270 (16.12.2026, Fable 5.2, drei Prüfer)

Drei Prüfer (Daten und Abgleich; Sicherheit, Kinder, Belege; Bedienung im Browser) fanden 38 Befunde (1 hoch, 12 mittel, 25 niedrig, einige doppelt). Behoben in PR 271 (enthält PR 270 und ersetzt ihn), Tests `tests/pruefung-12-pr270.test.js` und `tests/pruefung-12-pr270-app.test.js`.

**Sichtbar anders**

- **Stufen vergleichen:** Bei 390 px war die Ergebnistabelle abgeschnitten (Vorschlag nicht lesbar, hoch). Sie bricht jetzt um; im Browser in allen fünf Designs nachgemessen. «Gezählt.» steht nicht mehr, wenn die Zählung nicht gespeichert werden konnte. Der Fokus springt nicht mehr aus einem anderen Feld auf «A ist besser». Die drei neuen Verbrauchsnamen («Anders gefragt», «Vorwissen», «Stufenvergleich») haben eigene Zeilen statt «Andere».
- **Einprägehilfe:** Der gewählte Weg ist sichtbar (Rand, fett). Der getippte Text bleibt beim Umdrehen der Karte. Eine alte Fehlermeldung verschwindet nach dem Speichern.
- **Meine Fehler:** «Richtig. Der Eintrag ist weg.» nur, wenn gespeichert wurde. Nach dem letzten Eintrag geht der Fokus nicht verloren; im Reiter «Üben» steht dann der Leertext. Ein Karten-Fehler verschwindet erst, wenn die Bewertung «Gewusst» wirklich gespeichert ist.
- **Vorwissens-Check:** Die Fragen kosten je geöffneter Lektion nur einen Aufruf, gegebene Antworten bleiben. Scheitert die KI: «Lektion beginnen» (kein neuer Versuch beim nächsten Öffnen). Karten, die nur der Check ins Fach 1 gesetzt hat, werden erst nach einer echten Wiederholung «anders gefragt».
- **Wochenblick:** «Diese Woche» zählt ab Montag (vorher gleitende 7 Tage); die Gesprächsfrage bleibt die ganze Woche dieselbe. Bei gemeinsamem Lernstand steht ein Hinweis statt der Zahlen der Erwachsenen. Der Satz «Erzählen festigt, Abfragen von Neuem eher nicht» ist gestrichen (kein Beleg).
- **Karten einlesen und ausgeben:** Zeilenumbruch in Anführungszeichen bleibt eine Karte; «x<5 und y>3» und «Get-Item <Pfad>» bleiben stehen (nur bekannte HTML-Tags fallen weg); Karten, die mit # oder " beginnen, überstehen Ausgeben und Einlesen. Leere Datei, Nicht-Text-Datei und zu grosse Liste werden gemeldet. Ausgegebene Felder beginnen nie mit einem Formelzeichen.
- **Karte bearbeiten:** Merkhilfe, «Anders fragen erlauben» und Fehler-Eintrag ziehen mit der neuen Vorderseite mit; alte Fassungen fallen weg; Löschen räumt auf.

**Sicherheit und Daten**

- Karten einlesen lief bei einer präparierten Zeile quadratisch (5 s bei 100 000 Zeichen): jetzt ein linearer Durchgang, Grenze 1 MB auch beim Einfügen.
- Die Material-Markierung liess sich im Auftrag nachbauen (`><<<>>`): die neuen Aufträge, das Merkbild und «Erklär die Tafel» entfernen jetzt wiederholt (`unmark`).
- Fassungen über 250 Zeichen oder mit gesperrt geschriebener Antwort fallen weg. Unsichtbare und Richtungszeichen fallen aus Karten, Fassungen, Fragen und Fehlern. Fehler-Quelle nur als eigener Schlüssel; Listen werden vor der Prüfung gekürzt. Beim Zusammenführen bleibt das Eigene auch über der Grenze.

**Belege (zweimal an Verlagsseiten geprüft, nur Zusammenfassungen gelesen)**

| Idee | Quelle | Trägt die Umsetzung | Neurodivergent |
|---|---|---|---|
| 1 Anders fragen | Butler et al. 2017 | teilweise: «anderes Beispiel», nicht blosses Umformulieren | nicht untersucht; aus bei «Klar strukturiert» ist Vorsicht der App |
| 2 Einprägehilfe | Minear et al. 2023 | Anregung, nicht getestet | ADHS (16 Personen ohne Medikament, vorläufig) |
| 3 Meine Fehler | Metcalfe 2017 | teilweise: braucht Rückmeldung mit Begründung | Quelle gilt ausdrücklich nur für neurotypische Lernende |
| 4 Vorwissens-Check | Kalyuga 2007 | Prinzip ja; eine Frage je Schritt als Diagnose nicht | nicht untersucht |
| 6 Wochenblick | Kraft & Rogers 2015 | schwach: Lehrpersonen schrieben Eltern von Jugendlichen | nicht untersucht |

Zu Autismus und Legasthenie fand sich für keine der fünf Funktionen eine eigene Arbeit. Der Kopf von `src/ideen4.js` sagt das jetzt so.

**Offen gelassen (bewusst)**

- Ob eine Fassung wirklich nach derselben Antwort fragt, prüft nur die KI selbst; der Hinweis «anders gefragt» und «Ursprüngliche Frage zeigen» bleiben die Sicherung.
- Eine ältere Sicherung bringt gelöschte Fehler und Merkhilfen zurück (wie bei den übrigen Extras).
- Eine richtig geratene Frage im Vorwissens-Check (Chance ein Drittel) setzt die Karten des Schritts ins Fach 1.
- «kennst du schon» steht in der Liste «Inhalt», die standardmässig zugeklappt ist.
- Jede Änderung am Kartensatz bestellt die Fassungen neu (ein Aufruf).

**Nicht geprüft:** echte Plattform (Datenbank, KI, zwei Fenster gleichzeitig), echte Vorleseprogramme, «Kopieren» und «Als Datei speichern» im Erfolgsfall im Browser, Stufenvergleich mit Merkbild, Störfall und Lernpfad im Browser, Volltexte der fünf Arbeiten, Multiuser-Repo.

## Vorschläge zur Optimierung (PR 268, 16.12.2026)

Zehn Vorschläge aus der Prüfung vom 16.12.2026 (Seite «Vorschläge zur Optimierung»), alle auf Guys Wunsch umgesetzt. Punkte 1–3, 7–10 mit Sonnet 5.5, Punkt 5 mit Opus 5.5.

**Sichtbar anders**

- **Abstand im Lesetext** (Einstellungen → Aussehen, unter «Textgrösse»): Normal, Weit, Sehr weit. Mehr Buchstaben-, Wort- und Zeilenabstand in Erklärtext, Begriffen, Info-Kasten und Karteikarten; Tafel und Knöpfe bleiben. Keine Spezialschrift. Belege: Zorzi et al. 2012 (PNAS 109: rund 0.18em mehr Buchstabenabstand half Kindern mit Legasthenie, Kindern ohne Legasthenie nicht; Erwachsene nicht untersucht); Wery & Diliberto 2017 (Annals of Dyslexia 67, die Schrift OpenDyslexic brachte keinen Vorteil). «Sehr weit» entspricht den Werten aus WCAG 1.4.12 (Buchstaben 0.12em, Wörter 0.16em, Zeilen 1.5); das sind Mindestwerte, die eine Seite aushalten muss, keine Obergrenze und kein Wirkbeleg. Angebot ohne Wirkversprechen. Im Modus «Kinder» gilt auf Picos Tafel weiter dessen eigene Lesehilfe; die Einstellung wirkt dort nicht.
- **Vier Stufen beim Wiederholen** (Einstellungen → Lernen → Lernhilfen, Standard aus; nie im Modus «Kinder»): «Nochmals», «Schwer» (gleiches Fach, gleicher Abstand, zählt nicht als Fehler), «Gewusst», «Leicht» (zwei Fächer weiter). Tasten N, S, G, L (auch in der Tastenhilfe). Vier Knöpfe in einer Reihe oder zwei mal zwei, nie drei und einer. Der Termin unter den Knöpfen heisst «Gewusst: wieder am …»; nach «Schwer» und «Leicht» steht «Schwer.» bzw. «Leicht.» statt «Gewusst.».
- **«Nochmals» für lange gekonnte Karten:** Karten aus Fach 3 fallen auf Fach 1, aus Fach 4 und 5 auf Fach 2 (bisher immer auf 0); Fach 0–2 wie bisher auf 0. Wird eine solche Karte am selben Tag wieder gewusst, bleibt sie im Rückfall-Fach (aus Fach 3: Fach 1, 1 Tag; aus Fach 4 und 5: Fach 2, 3 Tage), nicht Fach 3: sie zählt erst nach einem echten Abstand wieder als «sicher». Bewusste Vereinfachung, nicht eigens belegt. Gilt auch mit zwei Knöpfen, nicht für den Lernstand «Kind» (dort wie bisher zurück auf Fach 0, nur zwei Stufen).
- **Verbrauch dieser App:** neue Spalte «Ø Tokens je Aufruf» und Feld «Preis je 1 Mio. Tokens in Franken» (Annahme, nur auf diesem Gerät). Mit Preis: «Geschätzte Kosten in diesem Zeitraum» und «Ø je Aufruf «Lektion»» in CHF (eine neue Lektion kann mehrere Aufrufe brauchen). Das Feld nimmt 12.5 oder 12,5 (eine ungültige Eingabe meldet sich und lässt den gemerkten Preis stehen); die Kostenzeile wird angesagt. Der Recherche-Task ist nicht eingerechnet.
- **Zeitlimit für jeden KI-Aufruf:** Kommt eine Antwort nach 10 Minuten nicht, erscheint überall «Die KI hat zu lange nicht geantwortet. Versuch es nochmals.» (bisher nur bei Frage, «Anders erklären» und Hineinzoomen; sonst blieb «wird geschrieben …» stehen). Schreibt die KI laufend (neue Lektion), gilt die Frist ab dem letzten Text. Beim Übersetzen einer Lektion steht nach dem Zeitlimit die Übersetzungs-Meldung («konnte nicht übersetzt werden»).

**Technik**

- `claude-busy.js` `limitSample` umhüllt `sample` einmal (app.js); die Fehlerumwandlung der Funktionen gibt `ai_timeout` weiter, `MESSAGES.ai_timeout`; Übersetzen versucht nach einem Zeitlimit nicht nochmals.
- `review.js`: `GRADES`, `gradeOf`, `LAPSE`; `rate()` nimmt true/false oder eine Stufe. Datenformat `{ box 0–5, due, misses, rated }` unverändert (Sicherung, Abgleich, Prüfungsziel, Wochenrückblick, Fading). `store.rateCardNow` wertet «again» als Text richtig.
- Einstellungen `textSpacing` (normal, wide, xwide; `data-spacing` am Dokument) und `cardGrades4` (false).
- Schnellsuche lädt `i18n-en.js` (243 KB) erst beim ersten Öffnen (`loadEnglishNames`), nicht mehr bei jedem Start.
- `tests/zeilenlaenge.test.js`: Zeilen über 160 Zeichen dürfen je Datei nicht mehr werden (Basis `tests/zeilenlaenge-basis.json`); CLAUDE.md nachgeführt, Testbefehl mit `timeout 300` (Suite rund 140 s).
- `scripts/uebertrag-multiuser.mjs`: Übertrag ins Multiuser-Repo als Dreiwegevergleich (Basis = Hauptrepo beim letzten Übertrag); Plattform-Anpassungen bleiben, Widersprüche meldet es als «Handarbeit». Probelauf am 16.12.2026: 26 kopiert, 2 zusammengeführt (i18n-en.js, styles.css), 1 Handarbeit (store.js, lange Zeile `DEFAULT_SETTINGS`).
- Neu in `docs/`: `Nutzertest-Plan.md` (Vorschlag 4), `Pilot-Messung.md` (Vorschlag 6, nur Konzept, nichts gebaut).
- Tests: 3475 grün, Lint sauber. Darstellung in Chromium nachgemessen (Kreidetafel und Hell, 1280 und 390): nichts steht über, keine Knopfschrift abgeschnitten.

**Unabhängige Prüfung (Fable 5.2, 3 Prüfer, 16.12.2026), behoben mit Tests (`tests/pruefung-268-*.test.js`)**

- Kein hoher Befund. Mittel: am selben Tag neu gelernte Karte sprang zurück auf Fach 3 (A-1); Text zu WCAG 1.4.12 als «Obergrenze» falsch (A-2); ein später Strom nach dem Zeitlimit überschrieb die fertige Lektion mit einem Entwurf (B-1, jetzt `ask()` in generate.js und `live-create` nach `finish` taub); Übertrag-Skript (B-7: Umlaute, fehlende Dateien, Binärdateien, Links aus `app/` hinaus, `--seit` als Option, Start aus Pfad mit Leerzeichen).
- Weiter: Lernstand «Kind» nimmt keine Stufen an (A-4); `gradesFor` in pico.js für Karten und gemischte Runde (A-5); Unbekanntes gilt als «Nochmals» (A-8); Zeitlimit als Ruhezeit bei Strom (B-2); Zähler aussen, Zeitlimit innen: `meter(limitSample(rawSample))` (B-3); Schnellsuche behält die Auswahl beim Nachzeichnen (B-6); Zeilensperre zählt auch Zeichen langer Zeilen und schreibt die Basis nur nach unten (B-8); «Fr..» (C-3); Preisfeld (C-6); veraltete Kommentare in week.js, fade.js, goal.js, hard.js (A-7).
- Nachprüfung (Fable 5.2): 0 hoch, 0 mittel, 5 niedrig, behoben: Doku zum Wiederlernen, ungültiger Preis löscht den gemerkten nicht mehr (Meldung), Skript beschreibt keinen Datei-Link, Zeilensperre nimmt neue Dateien nie mit langen Zeilen in die Basis, Kommentar in review.js. Tests: 3507 grün, Lint sauber.

## Prüfung 11 (PR 266, 15.12.2026)

Elfte unabhängige Prüfung in Claude Code: drei Prüfer (A Daten und Recherche, B Sicherheit und Kinder-Modus, C Bedienung und Darstellung im echten Browser), danach eine Nachprüfung der Behebungen (N). Stand vor der Prüfung: `3fc1f11`. Alle Befunde sind mit Test behoben (`tests/pruefung-11-*.test.js`, `tests/sicherheit.test.js`). Task-Text unverändert, der Recherche-Task muss nicht neu gesetzt werden. Keine neuen Berechtigungen.

**Sichtbar anders**

- Lektion für Kinder: kein Link «Videos auf YouTube suchen»; aus eigener Unterlage kein Knopf «Gründlich recherchieren».
- «Auf Stand bringen» überspringt Lektionen für Kinder («N für Kinder») und nennt am Schluss, wie viele Lektionen ausgelassen wurden und warum.
- Neue Meldungen: «Die Lektion konnte nicht geladen werden. Versuch es nochmals.», «Die Bewertung wurde nicht gespeichert. Die Karte bleibt fällig.» (Wiederholen, gemischte Wiederholung, Selbsttest), «Die KI hat zu lange nicht geantwortet. Versuch es nochmals.» (nach 10 Minuten).
- Lange Wörter ohne Trennstelle brechen um, statt die Seite breiter zu machen; im Design «fleXunite» bricht darum die Überschrift «Voraussetzungen und Abhängigkeiten» in der schmalen Linkspalte im Wort.
- Prüfungsziel: eine in der letzten Woche gewusste Karte ist nicht mehr sofort wieder fällig; nach dem Prüfungstag gilt der normale Plan.
- Englisch: «Aus dem Gedächtnis zeichnen» ist übersetzt, der App-Name bleibt «Wandtafel Lernstudio»; Meldungen zur Freigabe sagen «im Hauptfenster» statt «Claude».

**A – Daten, Prüfungsziel, Recherche**

- **A-1, A-11 (hoch):** In «Nur abrufen» und nach der Prüfung blieb jede Karte des Ziels dauernd fällig und stieg mehrmals am Tag ein Fach. Der Kartenstand trägt neu den Zeitpunkt der Bewertung (`rated`). `cappedCards` zieht nur Termine vor, die vor «Nur abrufen» gesetzt wurden; nach dem Prüfungstag wird nichts mehr vorgezogen. Wochenrückblick und «Verblassende Kreide» lesen `rated`, statt den Zeitpunkt aus dem vollen Fach-Abstand zurückzurechnen.
- **A-2:** Lektion für Kinder aus eigener Unterlage bietet «Gründlich recherchieren» nicht mehr an (der Auftrag wurde immer abgelehnt).
- **A-3:** «Auf Stand bringen» nimmt Lektionen für Kinder nicht mehr mit (nur einzeln aus der Lektion, mit Rückfrage und gesicherter Fassung). Ein Fehler, der nur eine Lektion betrifft (z. B. Streitthema), beendet die Serie nicht.
- **A-4:** Eine Sicherung mit unbrauchbarem Prüfungsziel hält das Einlesen nicht mehr auf.
- **A-5:** `research`/`refresh` für Lektionen aus Website oder eigener Unterlage (und `check` für Unterlagen) lehnt die App zentral ab: beim Anlegen, bei «Nochmals versuchen» und beim Einlesen einer Sicherung.
- **A-6:** Eine neue Fassung einer Lektion lässt den Merker «Lernstand des Kindes gelöscht» stehen.
- **A-7:** Ein `refresh` mit Ergebnis «geändert» wird aufgeräumt, bevor sein Eintrag gelöscht wird.
- **A-8 (auch B-7):** Der Yandex-Übersetzer in der Pfadform (`…/proxy_u/<Sprachen>/https/<Seite>`) gilt als Kopie der getragenen Seite; weitere Kopien von Wikipedia, Reddit und Stack Overflow sind gesperrt.
- **A-9:** Nebenadressen desselben Herstellers (visualstudio.com und aka.ms, android.com, fedoraproject.org) und die SRG-Sender zählen je als ein Herausgeber.
- **A-10:** Eingelesene Aufträge tragen kein Feld mit dem Wert `undefined` mehr.

**B – Sicherheit und Kinder-Modus**

- **B-1:** Eine präparierte Lektion fror die App beim Öffnen oder Einlesen 20 bis 60 Sekunden ein. Die Namenserkennung arbeitet mit einem Bit-Verzeichnis je Satz statt Wort für Wort (64 volle Schritte: rund 1 Sekunde, Ergebnis unverändert; Laufzeit-Sperrtest).
- **B-2:** Spielwiese, Multiple Choice, Störfall, «Was wäre, wenn», Rückmeldung (Text und Tafel), Vergleich und Merkbild tragen für eine Lektion für Kinder die feste Alters- und Inhaltsregel (`kidsRule` in `src/pico.js`). Ein Sperrtest erfasst jeden Prompt-Bauer und jeden KI-Aufruf in `src/`.
- **B-3:** Lektionen für Kinder zeigen «Videos auf YouTube suchen» nicht mehr.
- **B-4:** Eltern-Sperre mit der Freigabe «Pico darf auch die übrigen Lektionen verwenden»: freigegebene Lektionen öffnen sich jetzt; ohne Freigabe bleiben sie gesperrt.
- **B-6:** Die gesperrte Lektion zeigt den Hinweis «Erzählmodus einschalten / Ruhig bleiben» nicht mehr (die Knöpfe hatten keine Wirkung).

**C – Bedienung und Darstellung**

- **C-1:** Lange Wörter brechen um (`overflow-wrap`); im Chrome gemessen: 270 Ansichten in 5 Designs bei 390 und 1280 px, keine breiter als der Bildschirm.
- **C-2:** Wiederholen, gemischte Wiederholung und Selbsttest melden, wenn die Bewertung nicht gespeichert wurde; die Karte zählt nicht als gewusst, der Fokus bleibt.
- **C-3:** Scheitert das Lesen einer Lektion, steht eine Meldung; Ansicht und Fokus bleiben.
- **C-4:** Frage, Tafel-Antwort, «Anders erklären» und Hineinzoomen haben ein Zeitlimit von 10 Minuten; danach ist die Lektion für die KI wieder frei, die Frage bleibt im Feld.
- **C-5:** Kontrast: markierter Suchtreffer mindestens 4,62 (vorher 2,91), geöffneter «i»-Knopf 5,39 (Dunkel) und 5,98 (Hell).
- **C-6, C-7, C-8:** Englische Reste übersetzt, App-Name bleibt, anbieter-neutrale Meldungen (Sperrtest über `src/`, Wörterbuch und `index.html`; Ausnahme: der Connector-Name).

**N – Nachprüfung der Behebungen**

- **N-1:** Wird die Prüfung vorverlegt oder eine Lektion spät zugewiesen, zieht der Plan einen Termin nach der Prüfung weiterhin vor. Die Ausnahme «in Nur abrufen bewertet» gilt nur für einen Termin, den die Obergrenze so gesetzt haben kann.
- **N-2:** Eine getragene Adresse mit Schlusspunkt, Port oder Benutzerteil (`en.wikipedia.org.`, `…:443`, `user@…`) wird in allen Kopien gleich gelesen: Übersetzer in der Pfadform, AMP-Cache, Google-Cache, archive.ph, Lesedienste, Umleitungen. Sperre und Herausgeber stimmen in jeder Schreibweise (vorher zählten Wikipedia über den AMP-Cache mit Schlusspunkt und über den Google-Cache mit Port als Beleg).
- **N-3:** Folgen zwei Bewertungen derselben Karte kurz nacheinander und nur die erste wird nicht gespeichert, bleibt die zweite gültig: keine Meldung, der Stand wird frisch gelesen. Gemeldet wird nur, wenn die letzte Bewertung verloren ging (`ratingLog` in `src/review.js`).
- **N-4:** «Die Bewertung wurde nicht gespeichert.» bleibt bis zum Ende der Runde stehen und ersetzt dort «Für heute ist alles wiederholt.».
- **N-5:** «Die Lektion konnte nicht geladen werden.» ist auch unter der Eltern-Sperre und im Vollbild sichtbar (im Chrome nachgemessen).
- **N-6:** Das Lesen einer ganzen Lektion bekommt 30 Sekunden statt 10 (langsame Verbindung, grosse Lektion); alle anderen Lesezugriffe bleiben bei 10.
- **N-7:** «Weg zeigen» trägt im Modus «Kinder» dieselbe Alters- und Inhaltsregel; der Auftrag der Erwachsenen ist zeichengleich.
- **N-8 (Entscheid Claude, sicherere Variante):** Im Modus «Kinder» tragen die Hilfen in der Lektion und im Karteikasten immer die Regel der eingestellten Altersgruppe und kein Profil der Erwachsenen, auch in einer freigegebenen Lektion der Erwachsenen. «Neu erzeugen», Recherche und Bild-Schritt behalten die Zielgruppe der Lektion. Ein Begriff, der dort als neue Unterlektion entsteht, wird eine Lektion für Kinder.
- **N-9:** Die Schlussmeldung von «Auf Stand bringen» und «In die Warteschlange» nennt die Zahl der ausgelassenen Lektionen und jeden Grund einmal («2 Lektionen ausgelassen: …», Englisch “2 lessons left out:”).

**Offen gelassen**

- Die übrigen KI-Aufrufe haben kein Zeitlimit (nur die vier aus C-4).
- Der Task-Text sperrt `research`/`refresh` nur für `document`, nicht für `website`; die App lehnt beide zentral ab (A-5).

**Nicht geprüft:** veröffentlichte App auf der echten Plattform, echter Lauf des Recherche-Tasks, Vorlesen und Diktat, echte Geräte, Safari und Firefox, Einlesen von PDF und Website, Plattform `wandtafel-lernstudio-multiuser`.

## «Eigene Unterlage · recherchiert am …» (14.12.2026, PR 265)

Guy (Karte): Seit PR 262 wird eine eigene Unterlage frei recherchiert wie eine normale Lektion. Darum heisst das Abzeichen jetzt «Eigene Unterlage · recherchiert am …» statt «geprüft am …» (Englisch “Own document · researched on …”). Die Ansage auf der Karte («– eigene Unterlage – recherchiert, N veraltet») ist angeglichen. Unverändert bleibt «Stand … · geprüft am …, unverändert» bei normalen Lektionen (Änderungsprüfung). Tests: verify-app, verify-en.

## «Braucht keinen Beleg» bei eigenen Unterlagen (14.12.2026, PR 264)

Guy fragte, warum nach der freien Prüfung noch 3 Schritte «nicht geprüft» waren (Gesamtbild, Pilot/Schulung/Rollout der Firma, Zusammenfassung). Solche Schritte haben keine Sachaussage, die eine Quelle belegen könnte. Entscheid Guy: als «braucht keinen Beleg» zeigen statt «nicht geprüft».

- **Task-Text «verify»:** Ein prüfbarer Schritt ohne Sachaussage (Überblick, Zusammenfassung, eigene Entscheide oder Pläne der Firma) kommt in `result.noClaim` (Indizes ab 1); im Zweifel nicht. Rund 240 Bytes mehr (64 375 mit slug).
- **Daten:** Die Lektion trägt `noClaim` (nur prüfbare Schritte ohne veraltete Stelle, `cleanNoClaim` in `verify.js`); es wandert beim Bearbeiten mit seinem Schritt (`moveSteps`, `saveEdit`), läuft im Abgleich mit (`sync.js`, `app.js`) und wird bei jeder Prüfung ersetzt.
- **Zählung:** `coverage` zählt diese Schritte bei einer Unterlage nicht mit (auch nicht in «N von M Schritten belegt») und gibt sie als `free` zurück; belegt eine Quelle sie doch, zählen sie normal.
- **Anzeige:** Im Kopf z. B. «Keine veraltete Stelle gefunden · 2 Schritte brauchen keinen Beleg»; aufgeklappt einzeln «Schritt 1 (Titel): braucht keinen Beleg» mit Sprung. Englisch übersetzt.
- Tests: `tests/kein-beleg-noetig.test.js`. Nicht geprüft: echter Task-Lauf, Browser, Multiuser. Wirksam erst nach dem Veröffentlichen, neuem Task-Text und «Aktualisieren».

## Unterlage prüfen ohne Kasten (14.12.2026, PR 263)

Guy: Der Kasten «Unterlage mit Recherche prüfen» braucht es nach PR 262 nicht mehr.

- «Gründlich recherchieren» bzw. «Aktualisieren» bei einer eigenen Unterlage legt den Auftrag «verify» direkt an und startet ihn, wie bei einer normalen Lektion (`research-progress.js`). Gespeicherte Suchbegriffe (`verifyTerms`) gehen als Zusatz mit, sonst eine leere Liste. Kein KI-Aufruf mehr für Begriffsvorschläge.
- «Nochmals versuchen» nach einer gescheiterten Prüfung startet denselben Auftrag neu (wie bei anderen Aufträgen), statt den Kasten zu öffnen.
- `verifyDialog` aus `verify-view.js` entfernt; die Anzeige der veralteten Stellen bleibt. Task-Text unverändert; die Regel «nie Namen, Adressen, Kennwörter, ganze Sätze» gilt weiter.
- **Nicht geprüft:** echter Task-Lauf, Darstellung im Browser, Multiuser-Plattform.

## Eigene Unterlagen frei recherchieren (14.12.2026, PR 262)

Guy fragte, warum bei der Lektion «Claude bei der flexUnite AG einführen» nur 8 von 15 Schritten belegt und 7 «nicht geprüft» waren. Ursache: «verify» durfte nur mit den bestätigten Suchbegriffen suchen (2 Seiten je Begriff, höchstens 12 Seiten und 8 Suchen); Schritte ohne passenden Begriff wurden nie recherchiert. Entscheid Guy per Karte: «Wie normale Lektionen, ohne Schalter» (Umbau mit Opus 5.5).

- **Task-Text «verify»:** sucht wie «research» mit Fachbegriffen aus topic, Titel und Schritten (Hersteller- und Produktnamen, Versionen) und den Einträgen von "terms"; nie Namen von Personen, Kunden oder dem eigenen Arbeitgeber, Server- oder Rechnernamen, Adressen, Kennwörter, persönliche Angaben oder ganze Sätze. Belegliste je prüfbarem Schritt, zwei unabhängige Quellen als Ziel. Budget wie «research» normal: 14 Suchen, 16 Seiten. Die Vertraulichkeitsregel «nur terms» und der Fehler «Keine Suchbegriffe.» fallen weg. Der Task-Text ist rund 1,2 KB kürzer (64 115 Bytes ohne slug).
- **Dialog:** «Das geht ins Web: Fachbegriffe» mit Erklärung; Suchbegriffe sind freiwillig, die Prüfung startet auch ohne.
- **Anzeige:** Unter «N Schritte nicht geprüft» steht, dass keine Quelle diese Schritte belegt und dass sie deshalb nicht falsch sind.
- **Nach dem Veröffentlichen:** Task-Text neu setzen (Opus 5.5) und zeichengleich prüfen. Bestehende Unterlagen zeigen die neue Abdeckung erst nach «Aktualisieren».
- **Nicht geprüft:** echter Task-Lauf, Darstellung im Browser, Multiuser-Plattform.

## Logikprüfung der Recherche (13.12.2026, PR 260)

Guy liess die Logik der ganzen Recherche prüfen (Skill code-review, Stufe max, Opus 5.5, Stand PR 258) und wählte per Karte «Alle beheben». Tests: `tests/recherche-logik.test.js`.

- **«Auf Stand bringen» recherchiert einfach gestützte Lektionen neu** (`renew-all.js`, `standPlan`): Seit PR 258 fielen sie als «ohne Hersteller- oder Wissenschaftsquelle» heraus und wurden gar nicht bearbeitet. Jetzt kommen sie in die Liste und gehen als «Aktualisieren» ohne Änderungsprüfung hinaus; der Kasten sagt «Davon N neu recherchiert, weil Schritte nur eine Quelle haben (braucht mehr KI-Kontingent).». «Ohne Hersteller- oder Wissenschaftsquelle» heisst nur noch: alle Schritte belegt, aber keine solche Quelle (`weakSteps` in `renew-policy.js`).
- **Kein endloser Fehler bei «Nur prüfen»** (`store.js`): `enqueue` und «Nochmals versuchen» lassen `ifChanged` weg, wenn die Lektion nicht ganz belegt ist (`fitIfChanged`); so endet ein alter Auftrag (vor PR 258, aus einer Sicherung, Quelle inzwischen gesperrt) nicht bei jedem Versuch als «unbrauchbar». Kommt trotzdem «unverändert» an, steht der zutreffende Grund da: «Die Lektion hat Schritte mit nur einer oder keiner Quelle. «Nochmals versuchen» recherchiert sie neu.»
- **Ganze Lektion mit eigenen Abschnitten** (`research-progress.js`): Ein Abschnitt mit nur einer Quelle schaltet die Änderungsprüfung ab; die Recherche sucht eine zweite Quelle.
- **Urteil zur Frage** (`section-research.js`, `answerCheckOf`): Tragen Quellen «supports», zählen nur die für Schritt 1 (die Antwort); vorher konnte «Bestätigt»/«Korrigiert» samt «Korrektur übernehmen» neben der Ampel «nicht belegt» stehen. Nur eine ältere Unterlektion ganz ohne «supports» zählt alle Quellen. Die Unterlektion wird vorher bereinigt (Notiz höchstens 400 Zeichen, ohne Steuerzeichen; Sperren von jetzt).
- **Dieselbe Studie zählt einmal** (`source-trust.js`, `doiOf`): «/» am Ende, Anhänge (`/full`, `/pdf`, `/suppl_file/…`), «.full» und bei bioRxiv/medRxiv die Version (`v1`) gehören nicht zur DOI.
- **Fragen in einem Abschnitt übernehmen «umstritten» der Lektion** (`store.js`, `lessonOf`): Ein Abschnittsauftrag liest die Lektion aus `fromLesson`; «Politik immer streng» geht mit, auch wenn die Wortliste das Thema nicht kennt.
- **Eigene Sperre wird nicht gespeichert** (`store.js`, `applyChecks`): Nach einer Prüfung steht kein `blocked: true` aus «Nie verwenden» in der Lektion; die Sperre gilt beim Anzeigen und bleibt umkehrbar (wie beim Einlesen).
- **Kleinigkeiten:** Ein Abschnitt mit genau einer Quelle sagt «hat erst eine Quelle» statt «keine Quellen». Nach «Übernehmen» der Quellenlisten bleibt die Meldung «nochmals geändert» sichtbar und behält den Fokus. Derselbe Blogspot-Blog unter einer Länderendung (`.ch`, `.de`) zählt als ein Herausgeber.
- **Nicht geprüft:** echter Task-Lauf, Darstellung im Browser, Multiuser-Plattform. Der Task-Text ist unverändert.

## Quellen-Regel ausgebaut: fünf Entscheide (13.12.2026, PR 258)

Guy hat die fünf offenen Punkte der Prüfung (PR 254) am 13.12.2026 per Klick-Karte entschieden:

- **Budget des Tasks:** «research» und «refresh» normal und «auto»: 14 Suchen, 16 Seiten (vorher 8 und 10), damit zwei Herausgeber je Schritt erreichbar sind. «long» steigt im gleichen Verhältnis (1,5-fach) von 12/15 auf 21/24, sonst läge es unter dem Normalwert. «check» und «verify» bleiben. Kostet mehr Kontingent je Lauf.
- **«Auf Stand bringen»:** `canSkipRewrite` ist falsch, sobald ein Schritt nur einfach gestützt («unsicher») oder nicht belegt ist; dann wird neu recherchiert (zweite Quelle suchen) statt nur geprüft. Ältere Lektionen ohne «supports» haben keine Ampel und bleiben beim Prüfen; Lektionen mit lauter «belegt» werden weiter nur geprüft.
- **Ein Herausgeber:** Schwestertitel desselben Verlags (Tamedia, CH Media, Ringier; feste Liste in `HOUSES`, `source-trust.js`) und Ämter derselben Verwaltung (`admin.ch` und `europa.eu` zählten schon als einer; neu auch `*.gov.uk` und `*.gv.at`). US-Behörden (`nist.gov`, `cdc.gov`) bleiben getrennte Herausgeber.
- **Eigene Unterlagen:** unverändert bei der Zwei-Quellen-Regel.
- **«umstritten»:** Ist die Lektion `contested`, steht neben «N Quellen» ein kleiner Hinweis «umstritten» (auch zugeklappt), mit Erklärung im Tooltip; alle Designs (Farbe `--warn`), Deutsch und Englisch («contested»).
- **Task-Text:** neues Budget; nach dem Veröffentlichen den Task neu setzen und zeichengleich prüfen.

## Unabhängige Prüfung der strengen Quellen-Regel (12.12.2026, PR 254)

Veröffentlicht am 12.12.2026: Version 1797063728-52ce (9 Dateien), Task-Text am Recherche-Task neu gesetzt.

Drei unabhängige Prüfer (Fable 5.2: Kernlogik, Durchgängigkeit in der App, Task-Text) haben PR 252 geprüft. Die Grundregel hielt (eine Quelle allein ist nie «belegt», die Ampel rechnet bei jeder Anzeige neu). Behoben, je mit Test (`tests/quellen-streng-pruefung.test.js`, `tests/sicherheit.test.js`):

- **Agentur im Feld `origin`:** Übliche Schreibweisen und mehrere Agenturen verbinden jetzt («Reuters/dpa», «dpa, AFP», «AP News», «Nachrichtenagentur Reuters», «via Reuters», «SDA/Keystone», «A.P.»); neu auch awp. Vorher zählte «dpa» neben «dpa/AFP» als zwei Quellen.
- **`origin` kann die Zählung nie erhöhen:** Der Titel («(dpa)») zählt immer mit; vorher schaltete ein beliebiges `origin` («eigener Bericht») die Titel-Erkennung ab.
- **Agentur im Titel nur in Agenturform** (in Klammern, vor einem Doppelpunkt am Anfang, nach einem Trennzeichen am Ende, ausgeschriebener Name) und nie bei Hersteller, Wissenschaft oder Fachblog. Vorher verschmolzen zwei Hersteller mit «DPA» (Data Processing Addendum), «(AP)» (Access Point) oder «AFP» im Titel zu einer Quelle; mehrdeutige Kürzel (APA, ATS) gelten bei Wissenschaft und Hersteller nicht als Agentur.
- **Studien:** Schlüssel ist die Arbeit (DOI, PubMed-Nummer, arXiv-Nummer), nicht «doi.org». Zwei Berichte über zwei verschiedene Studien bleiben zwei Quellen (vorher eine); der Bericht über eine Studie und die Studie selbst sind eine (vorher zwei, vom Test festgeschrieben). Zwei Arbeiten auf PubMed, doi.org oder arXiv sind zwei Quellen.
- **Pressemitteilung:** Eine Adresse irgendwo im Text von `origin` verbindet mit dem Herausgeber; allgemeine Wörter («Pressemitteilung», «Studie», «eigene Recherche», «keine») verbinden nichts.
- **Herausgeber:** Unteradressen von Sammeldiensten sind verschiedene Herausgeber (a.github.io, b.github.io; Medium, Substack, Blogspot …); Länder-Endungen wie «go.jp», «gouv.fr», «nhs.uk» zählen richtig; Zweitadressen desselben Hauses sind ein Herausgeber (bbc.co.uk/bbc.com, youtu.be/youtube.com, azure.com/microsoft.com, cloud.com/citrix.com). Gesperrte Quellen zählt `independentCount` selbst nicht.
- **Politik-Erkennung:** Deutlich mehr Begriffe (Parteien, Personen, Wahl-Formen wie «Wahlergebnis» oder «Landtagswahl», Schweizer Begriffe wie «AHV», «Volksinitiative», «Rahmenabkommen», Länder, Englisch, Französisch, Italienisch), auch mit zerlegten Umlauten, «ae/ue» und unsichtbaren Zeichen. Gewöhnliche IT-Begriffe zählen nicht mehr («SharePoint Migration», «Merge-Konflikt», «Azure Government», «leader election», «Vice President»).
- **Auftrag zu einer bestehenden Lektion:** `contested` auch aus Titel und Thema der Lektion, aus ihrer früheren Einstufung und aus den Suchbegriffen von «verify» (`src/store.js`).
- **Eigener Abschnitt:** Marke «belegt» erst mit zwei unabhängigen Quellen; mit einer steht «unsicher» (gestrichelter Rand, Hinweis «nur eine Quelle»). Vorher «belegt» ab einer Quelle (`branchLevel` in `src/schema.js`).
- **Urteil zur Frage:** Gezählt werden die Quellen der Antwort (Schritt 1), nicht alle Quellen der Unterlektion. Auch «Teilweise bestätigt» trägt mit nur einer Quelle den Zusatz «(nur eine Quelle)» und bietet keine Korrektur zum Übernehmen an.
- **Quellenliste:** Unter einer Quelle steht «stützt Schritt 2» statt «belegt Schritt 2» (belegt ist ein Schritt erst mit zwei Quellen).
- **Task-Text:** Zwei unabhängige Quellen sind Ziel für jede tragende Aussage (vorher nur für «die wichtigsten»; «genügt die eine» gestrichen: die Aussage bleibt, gilt aber nicht als belegt); «Aufhören, wenn es reicht» meint zwei Quellen; Urteil «confirmed»/«corrected» nur mit zwei Quellen für den ersten Schritt (Widerspruch im Text behoben); `origin` genau (nur Kürzel, mehrere mit Schrägstrich, Studie als DOI-Adresse, kein «eigene Recherche»); `contested` aus dem Eintrag und aus der bestehenden Lektion bleibt in der Lektion.
- **Nachprüfung der Fixes** (ein weiterer unabhängiger Prüfer, 14 Nachbefunde, keiner hoch; behoben): Agentur im Titel eines Presseberichts auch im Fliesstext («Laut dpa …», «[dpa]», «Quelle: dpa»), mehrdeutige Kürzel im Titel nur bei Presse in Klammern; Namen wie «Thomson Reuters Foundation» oder «Cisco SDA Design Guide» sind keine Agentur; Dateinamen, Abkürzungen und E-Mail-Adressen im `origin` sind kein Herausgeber; ein neu geschriebener Abschnitt mit einer Quelle zeigt kein altes Urteil; «ne.ch» bleibt ein Herausgeber; DOI-Endung verbindet nur als eindeutiges ganzes Stück; arXiv- und PubMed-Kurzformen; Politik-Liste ohne weitere IT-Fehltreffer («Quorum Vote», «Lockdown Mode», «NATO-Alphabet») und ohne Rückschritte («Abstimmung im Kanton», «Parteienfinanzierung»). Bekannte Grenzen: Die Wortliste bleibt eine Liste (trifft nicht jedes Politik-Thema; die Recherche-KI stuft zusätzlich selbst ein); PubMed-Nummer und DOI derselben Arbeit lassen sich ohne Nachschlagen nicht verbinden; kyrillische Doppelgänger-Buchstaben im `origin` werden nicht erkannt.
- **Begründung ehrlicher:** Unabhängige Bestätigung ist als Grundsatz belegt (Verification Handbook, Kap. 2, datajournalism.com; NPR Ethics Handbook, «Accuracy»). Die feste Zahl «zwei» ist eine verbreitete Redaktionskonvention und Guys Entscheid; mit zulässigen Quellen liess sie sich nicht wörtlich belegen. Boumans 2018, Lewis 2008 und Sumner 2014 wurden nachgeschlagen und stützen die Aussagen (Sumner: Zusammenhang, nicht Ursache).
- **Offen (Entscheid Guy):** Budget des Tasks (8 Suchen/10 Seiten reichen selten für zwei Herausgeber je Schritt); «Auf Stand bringen» prüft eine nur einfach gestützte Lektion weiter nur, statt eine zweite Quelle zu suchen (`canSkipRewrite`); «N von M Schritten belegt» bei eigenen Unterlagen nach «Prüfen» ab einer Quelle; Wortlaut «Belegte Unterlektion»; Schwestertitel mit gemeinsamer Redaktion (Tamedia, CH Media) und Ämter unter admin.ch bzw. europa.eu als ein Herausgeber; `contested` hat in der App keine sichtbare Wirkung.
- **Nicht geprüft:** echter Lauf des Recherche-Tasks mit dem neuen Text, Darstellung im Browser (die Marke «unsicher» ist nur im Test-DOM geprüft), Plattform `wandtafel-lernstudio-multiuser`.

## Strenge Quellen-Regel (11.12.2026, PR 252)

Entscheid Guy: «Politik immer streng, Agenturen erkennen» und «jede einzelne Quelle zählt als eine Quelle».

- **Ampel:** «belegt» erst mit zwei unabhängigen Quellen, ohne Ausnahme. Vorher genügte eine Hersteller- oder Wissenschaftsquelle, wenn das Thema nicht umstritten war (`src/source-trust.js`, `stepLevels`).
- **Agenturmeldungen, Pressemitteilungen, Studien:** Jede Quelle kann ein Feld `origin` tragen (Agentur oder Adresse der Pressemitteilung bzw. Studie). Quellen mit gleichem Herausgeber oder gleichem Ursprung zählen zusammen als eine, auch über Ketten (`independentCount`); der Ursprung kann nur verbinden, nie trennen. 16 Agenturen werden auch an der eigenen Adresse (z. B. reuters.com, keystone-sda.ch) und an eindeutigen Kürzeln im Titel erkannt («(Reuters)», «Keystone-SDA», «(sda)»).
- **Politik immer streng:** Die App erkennt Politik und Zeitgeschehen am Thema oder an der Frage (`contestedTopic`) und gibt dem Auftrag `contested: true` mit. Der Task behandelt das Thema dann immer als umstritten: Aussagen mit nur einer unabhängigen Quelle und Aussagen einer Regierung, Partei, Behörde oder Konfliktpartei über sich oder ihre Gegner stehen als «nach Angaben von …».
- **Urteil zur Frage:** «Bestätigt» und «Korrigiert» nur mit zwei unabhängigen Quellen der Unterlektion; mit einer heisst es «Teilweise bestätigt (nur eine Quelle)» bzw. «Nicht geklärt (nur eine Quelle)», ohne «Korrektur übernehmen» (`src/section-research.js`).
- **Eigene Abschnitte** brauchen keine eigene Ampel: Ihre Unterlektion hat schon eine.
- **Task-Text** geändert (`task/build-prompt.js`): Ausnahme für die Primärquelle entfernt, Agenturmeldungen erkennen und `origin` eintragen, `contested` aus dem Eintrag gilt immer, Satz zum Urteil.
- **Belege:** Boumans, Trilling, Vliegenthart, Boomgaarden 2018, «The Agency Makes the (Online) News World Go Round», International Journal of Communication 12 (Agenturtexte prägen Online-News); Lewis, Williams, Franklin 2008, «A Compromised Fourth Estate?», Journalism Studies 9 (PR- und Agenturmaterial in britischen Zeitungen); Sumner u. a. 2014, BMJ 349:g7015 (Übertreibungen aus Pressemitteilungen finden sich in den Berichten wieder).

Tests: `tests/quellen-streng.test.js` (10), ein UI-Test in `tests/fragen-gruendlich.test.js`; ältere Tests auf die neue Regel umgestellt. 3297 grün. Am 12.12.2026 zusammengeführt und veröffentlicht (Version 1797060932-0ae4, 6 Dateien); der Recherche-Task hat den neuen Text (Opus 5.5).

## Eltern-Sperre: drei Entscheide nach der Prüfung (9.12.2026, PR 236)

Entscheide Guy zu den drei offenen Punkten der Prüfung (PR 234):

- **Start wieder gesperrt:** Ist die Eltern-Sperre eingerichtet, beginnt jeder Start der App im Kinder-Modus und gesperrt, auch wenn zuletzt «Zur App für Erwachsene» gewählt war (`src/app.js`). «Für Eltern» sagt es unter den Knöpfen.
- **Übrige Lektionen:** Antworten des Kindes in freigegebenen übrigen Lektionen werden nicht in den Lernstand «Kind» kopiert; ein Satz bei «Pico darf auch die übrigen Lektionen verwenden» sagt es.
- **Lernstand umschalten:** Ein Satz unter «Lernstand des Kindes» sagt, dass das Umschalten die beiden Stände nicht zusammenführt.

Tests: `tests/eltern-sperre-entscheide.test.js` (4). Am 9.12.2026 zusammengeführt und veröffentlicht (Version 1796810712-517d, 4 Dateien, Task-Text unverändert): `src/app.js`, `src/kids-lock-view.js`, `src/settings-view.js`, `src/i18n-en.js`.

## Prüfung der Eltern-Sperre (9.12.2026, PR 234)

Am 9.12.2026 zusammengeführt und veröffentlicht (Version 1796809806-460a, 9 Dateien, Task-Text unverändert). Bewusst offen und Entscheide für Guy: Bericht `pruefungen/pruefung-2026-12-09-eltern-sperre.md` in den Projektdateien.

Unabhängige Prüfung von PR 233 mit drei Prüfern (Sicherheit und Umgehung; Datenformat, Sicherung, Abgleich; Bedienung in 5 Designs, Handy und Desktop). 32 Befunde (1 hoch, 10 mittel, 21 klein). Nachprüfung durch einen vierten Prüfer: 10 Nachbefunde (2 mittel, 8 klein), alle behoben (Abschnitt «Nachprüfung» unten). Tests: `tests/eltern-sperre-pruefung-a.test.js` und `tests/eltern-sperre-pruefung-b.test.js`.

**Hoch: Ruhe-Regel**
- PR 233 hatte in `styles.css` zehn fremde Regeln `transition: none` geleert (Schalter der Demo bei «Bewegung reduzieren» und Erzählweise «ruhig», Zeitregler, «Vorher/Nachher» aus, Verbrauchsanzeige). Alle stehen wieder wie vor PR 233; ein Test verbietet leere Regelblöcke und hält die Regeln fest.

**Sicherheit**
- Ein Fehlversuch wird gezählt und gespeichert, bevor die PIN geprüft wird; lässt sich nicht speichern oder lesen, wird nicht geprüft. Offline, Neuladen oder zwei Fenster ergeben keine zusätzlichen Versuche mehr.
- Start ohne lesbare Einstellungen: Galt auf dem Gerät zuletzt die Sperre (Merker in `localStorage`, `src/lock-flag.js`), startet die App nicht mit Standardwerten, sondern zeigt «Die Einstellungen konnten nicht geladen werden.» mit «Noch einmal versuchen».
- Gesperrt löst ein Doppelklick auf einen Kasten keinen KI-Aufruf mehr aus (Filter und Wächter in `src/zoom-in.js`).
- Die Kopfzeile ist gleich beim Start gesperrt, nicht erst nach dem Laden der Lektionen. «Wo bin ich?» und die Entwurfsleiste sind gesperrt verborgen, Begriffe im Text stehen als Text da.
- PIN-Felder sind Textfelder mit verdeckter Anzeige (`autocomplete="off"`, Ignorier-Attribute der Passwort-Manager), nehmen nur Ziffern und kürzen nichts still; Einfügen geht nur mit genau 4 Ziffern. Ohne Verschlüsselung des Browsers zählt eine Eingabe nicht als Fehlversuch.
- Speichern der PIN und Ausschalten der Sperre melden einen Fehler, wenn das Schreiben scheitert.

**Sicherung und Lernstand «Kind»** (`src/store.js`)
- Eine Sicherung von vor dem getrennten Lernstand bringt Picos Stand zurück: Für Lektionen für Kinder ohne eigenen Kinder-Stand wird `cards` nach `kidsCards` kopiert.
- `kidsMoved` kommt nie aus der Datei. Ein gelöschter Lernstand des Kindes bleibt nach dem Einlesen gelöscht.
- Bei gesetzter Sperre schaltet eine Datei weder «Eigener Lernstand» aus noch «Pico darf auch die übrigen Lektionen verwenden» ein.
- Ohne Datenbank-Sperre wird `kidsCards` beim Nachlesen wie `cards` behandelt (ein Schreibvorgang weniger).

**Bedienung**
- Rückfrage «Lernstand löschen» hat einen Namen für Vorleseprogramme und schliesst mit Escape. Erfolgsmeldungen in «Für Eltern» werden angesagt.
- Die Restzeit der Pause läuft nach (höchstens einmal pro Minute, ohne Ansage) und steht ab zwei Stunden in Stunden und Minuten («2 h 1 min»). «Zurück» des Browsers auf einer Seite der Sperre führt zu Pico statt aus der App. In den Einstellungen steht die Fehlermeldung direkt unter dem PIN-Feld; Escape wirkt wie «Abbrechen».
- Nach dem automatischen Wiedersperren steht ein Hinweis; Scrollen und Berühren zählen als Eingabe.
- Das Tastenfeld springt bei einer Meldung nicht mehr; gesperrte Tasten in der Pause sind deutlich erkennbar; bei geringer Höhe sind die Tasten kleiner.

**Nachprüfung (10 Nachbefunde, alle behoben)**
- Sicherung: Ein gelöschter Lernstand des Kindes bleibt auch in einer frischen Datenbank gelöscht. Der leere Merker `kidsCards: {}` kommt auch aus der Datei; trägt die Datei `kidsMoved: true`, bekommen Lektionen für Kinder ohne Kinder-Stand den Merker. Eine Datei mit gemeinsamem Lernstand (`kidsOwn: false`) legt keine Kopie an.
- Felder der Sperre werden mit `store.patchSettingsSure` gespeichert: Das Versprechen wartet auf das wirkliche Ende des Schreibens (die Reihe wird wie sonst nach 5 s frei). Ein langsames Schreiben zählt so keinen Versuch ohne Prüfung, und eine «nicht gespeicherte» PIN gilt nicht später doch. Solange es dauert, steht «Wird geprüft …» bzw. «Wird gespeichert …» da, der Knopf ist als beschäftigt markiert, «Zurück zu Pico» geht weiter.
- Scheitert das Zurücksetzen des Zählers nach der richtigen PIN, wird es einmal wiederholt und sonst bei einer späteren Eingabe des entsperrten Fensters nachgeholt.
- Seite «Die Einstellungen konnten nicht geladen werden.»: eigener Text, wenn die Datenbank ganz fehlt; der Merker trägt die Sprache (`de`/`en`), die Seite steht damit auch englisch da.
- Escape in «PIN ändern» und «Neue PIN setzen» wirkt wie «Abbrechen». «Zurück zu Pico» geht den eigenen Verlaufseintrag zurück (kein «Zurück» ohne Wirkung mehr).
- Kennt der Browser die verdeckte Anzeige nicht (`-webkit-text-security`), ist das PIN-Feld ein Passwortfeld mit `autocomplete="new-password"`.
- Tests: Merker beim Speichern, Wächter in `zoom()` allein, «Kopfzeile gesperrt vor dem Laden der Lektionen» als Verhalten.

**Bewusst offen (Entscheid Guy):** Mit «Pico darf auch die übrigen Lektionen verwenden» wird bei der einmaligen Übernahme nichts kopiert; Umschalten «Eigener/Gemeinsamer Lernstand» führt nichts zusammen; «Zur App für Erwachsene» bleibt bis zur nächsten Wahl von «Kinder» bestehen.

## Eltern-Sperre und getrennter Lernstand «Kind» (9.12.2026, PR 233)

- Am 9.12.2026 zusammengeführt und veröffentlicht (Version 1796806200-1dc8, 8 Dateien, Task-Text unverändert).

Auftrag Guy nach dem Mockup: 4-stellige PIN; PIN vergessen = angezeigten Satz nach 30 Sekunden fehlerfrei abtippen; keine Sperre für 12–18; ein Lernstand «Kind».

- **Eltern-Sperre:** Einstellungen → Lernen → «Weitere Modi» → «Kinder-Modus mit PIN sperren» (Standard aus, nur 6–8 und 9–12). Gesperrt zeigt die Kopfzeile nur Logo, «Pico» und «Für Eltern»; jede Adresse führt zu Pico, Lektionen für Kinder öffnen sich ohne Wege hinaus und ohne Aufrufe der KI. Durchgesetzt in `route()`, `openLesson()` und einem Klick- und Tastenfilter, nicht nur im CSS.
- **PIN-Abfrage** in der Seite (vier Punkte, Ziffern als Knöpfe und über die Tastatur). Nach 5 falschen Versuchen 1 Minute Pause, jede weitere Serie verdoppelt; übersteht das Neuladen.
- **PIN vergessen:** 30 Sekunden warten, Satz abtippen (Einfügen gesperrt), neue PIN. Der Lernstand bleibt.
- **«Für Eltern»** entsperrt: Lernstand je Thema, «Kinder-Lektion erstellen», «Zur App für Erwachsene», «PIN ändern», «Einstellungen», «Lernstand des Kindes löschen», «Zurück zu Pico». Nach 5 Minuten ohne Eingabe wieder gesperrt.
- **Lernstand «Kind»:** Einstellung «Eigener Lernstand (empfohlen)» (Standard) oder «Gemeinsam mit meinen Karteikarten». Picos Antworten schreiben in `kidsCards` im Fortschritt der Lektion; die Karteikarten der Erwachsenen lesen ihn nie. Bestehende Kartenstände der Lektionen für Kinder werden einmal kopiert.
- **Sicherung:** Salz, Prüfwert und Zähler stehen in keiner Sicherung und kommen aus keiner; der Lernstand «Kind» geht mit.
- **Ehrliche Grenze** statt «kein abgeschlossener Bereich», sobald die Sperre gilt: «Die Sperre gilt nur in dieser App …».
- Neu: `src/kids-lock.js`, `src/kids-lock-view.js`, `tests/eltern-sperre.test.js`, `tests/smoke/sperre_messen.cjs`. `src/app.js` bleibt bei 446 Zeilen. Einzelheiten und Grenzen: `docs/Kinder-Modus.md`, `docs/Sicherheit.md`.
- Im Browser gemessen (5 Designs × 390 und 1280 px, sechs Zustände): kein Überlauf, Kontrast mindestens 4.95:1, Ziele mindestens 44 px, keine Übergänge, Konsole sauber.


## Kinder-Modus «Pico» (8.12.2026, Prototyp, Branch `claude/kinder-modus-pico`)

Auftrag Guy: Kinder-Modus nach dem Konzept «Pico vergisst – du erinnerst ihn» bauen; in den Einstellungen aktivieren, dann Schalter neben «Entdecken»/«Lernen»; Altersgruppen 6–8, 9–12 und 12–18; Lernmethoden wissenschaftlich belegen; neurotypisch und neurodivergent unterscheiden. Einzelheiten und Belege: `docs/Kinder-Modus.md`.

- Einstellungen → Lernen → «Weitere Modi»: Kinder-Modus, Altersgruppe, Anpassungen «Kurze Schritte», «Lesehilfe», «Ruhig und vorhersehbar».
- Schalter «Kinder» in der Kopfzeile (`src/modes.js`, offen für weitere Modi wie «Firma»), Ansicht `#kinder` (`src/pico-view.js`, `src/pico.js`, `src/pico-figure.js`).
- 6–8: drei grosse Antworten mit Vorlesen. 9–12: erklären und vergleichen, Pico rät falsch (seit der zehnten Prüfung nur bei der 2. und 5. Frage der Runde, siehe Abschnitt am Ende). 12–18: «Ehrlicher Spiegel» (Sicherheit schätzen, gefühlt gegen gekonnt).
- Gleiche Wiederholung nach Abstand wie die Karteikarten; keine Punkte, Ranglisten oder Streaks.
- Neue Lektionen im Modus «Kinder» in einfacher Sprache nach Alter.
- Tests: `tests/kinder-modus.test.js`. Bilder: `tests/smoke/pico_bilder.py`.

## Neunte unabhängige Prüfung (8.12.2026, PR 222)

Am 8.12.2026 zusammengeführt und zusammen mit PR 221 veröffentlicht (Version `1796739365-e7da`). Task-Text unverändert. Übernommen ins Repository `wandtafel-lernstudio-multiuser` (dort PR 6).

Auftrag Guy: die ganze App unabhängig mit Fable 5.2 prüfen, optimieren, Fehler beheben; Sichtbares zuerst zeigen. Sieben Prüfer (Fable 5.2), 63 Befunde (2 hoch, 14 mittel, 47 klein); Nachprüfung durch zwei Prüfer (Opus 5.5), 9 Nachbefunde, 8 behoben. Bericht: Projektdatei `pruefungen/pruefung-2026-12-08-neunte.md`.

**Quellen und Propaganda-Schutz**
- Gesperrte Seiten mit Bindestrich im Namen (auch aus «Nie verwenden») gingen über Google Übersetzer (`…translate.goog`), AMP-Cache und EZproxy als Beleg durch (hoch). Behoben.
- Google-AMP ohne `/s/` trug Wikipedia durch. Dieselbe Seite direkt und über eine Umleitung (Google, Bing, DuckDuckGo, Facebook, 12ft, Yandex-Übersetzer) zählt nicht mehr doppelt. Gesperrte Seiten hinter einer Bing-Umleitung zeigen den richtigen Grund und sind kein Link mehr.
- Suchbegriffe mit «::» (`AWS::S3::Bucket`, `std::chrono`) gelten nicht mehr als IP-Adresse.
- «Immer vertrauen» nimmt Sammeldienste (`web.app`, `azurewebsites.net`, `pages.dev`, `blogspot.*` und rund 40 weitere) nie als Ganzes an; sie stehen unter «Gilt nicht …». Eine eigene Unteradresse bleibt möglich.

**Sicherheit (Entscheid Claude)**
- Befehlswarnung: 26 weitere Formen von «herunterladen und starten» (Optionen vor der Datei, `-File`, `Start-Process`, `cmd /c start`, Pipe an `/usr/bin/sudo bash`, Startdateien wie `~/.bashrc` als Ziel von `>>`, `-o`, `tee`); keine neuen Fehlalarme.
- Begriffsprüfung «Unterlage prüfen»: umschriebene Domänen (`kunde(dot)ch`, `kunde .ch`), GUID, SID, MAC-Adresse, IBAN, `DC=`/`CN=`/`OU=` gehen nicht ins Web.
- Lektion in Teilen: Text der ersten Antwort steht im Folge-Auftrag einzeilig, gekürzt und als Material gekennzeichnet.
- Ein kaputtes Lektions-Dokument legt Poster, «Weg zeigen» und «Vergleichen» nicht mehr lahm. Merkliste aus der Datenbank: eine Zeile, höchstens 200 Zeichen.
- Website-Auftrag ohne Titel: Thema ist die Adresse ohne Abfrage- und Fragmentteil. Task-Text unverändert.

**Daten und Abgleich**
- Ein Gerät im Hintergrund mit alter Fassung löschte beim Aufwachen den Fortschritt der neuen Fassung. Der Fortschritt trägt jetzt die Kennung der Fassung (`ver`); der Abgleich setzt nur Fortschritt einer anderen Fassung oder ohne Kennung zurück.
- Kaputtes Fortschritts-Dokument, präparierte Sicherung, Besuchsdatum in der Zukunft: abgefangen.
- «Deutsch/Englisch behalten»: zwei Geräte überschreiben sich die Liste nicht mehr.
- «Alle erneuern» liest Einstellungen und Warteschlange einmal statt je Lektion (`store.queueBatch`).

**Lektion, Stimme, Wandtafel**
- Regler-Spielwiese nimmt beim Tippen oder Üben nicht mehr Reiter und Fokus weg. «Was wäre, wenn» und Karteikarten lesen nach «Zurücksetzen», «Schliessen» oder Reiterwechsel nicht weiter.
- «Zeig mir, wo»: bei «Animationen aus» sagt der Text nicht mehr «blinkt»; neue Aufgabe wird angesagt.
- Reiter: Alt+Pfeil wird durchgelassen; der Fokus bleibt nie auf einem abgewählten Reiter. Klick-Demos und Fragebogen behalten den Fokus.
- Menüs «…» schliessen bei Tippen daneben und beim Ansichtswechsel; ein Escape schliesst nur eine Sache. Zahl fälliger Karten am Reiter bleibt aktuell. Rückfrage «Tafel aufräumen» verschwindet beim Öffnen des Posters; der Poster-Knopf trägt `aria-pressed`.

**Darstellung (im Chromium gemessen)**
- Einstellungen: «Hell» war zwischen 761 und 830 px abgeschnitten. Tastaturfokus verschwand hinter der Player-Leiste. Fokusring von «Aktualisieren» auf dem Handy unsichtbar, Ring in der Einstellungs-Übersicht abgeschnitten.
- Player-Leiste 320–390 px: «Stumm» überdeckte «Weiter». Behoben; bis 339 px sind die Knöpfe 40 × 44 px, mit «Hören» steht die rechte Gruppe bis 420 px in einer zweiten Zeile.

**Sichtbar neu (Guys Ja vom 8.12.2026)**
1. Handys bis 380 px: Werkzeugleiste der Wandtafel rückt zusammen bzw. bricht in zwei Zeilen um.
2. «Zeig mir, wo»: dunkle Aussenlinie an Ziel und falscher Stelle.
3. Tippziele 44 px bei Touch (Umschalter der Einstellungen, Spulregler, Kästchenzeilen, «Vorlesen», «Entfernen», «…»).
4. Lesbarkeit ≥ 4,5:1 (kommende Sätze, Platzhalter und Quellen-Abzeichen in «Papier», Hinweis «letzter Schritt»).
5. «Empfohlen» steht bei der ersten neuen Kachel in sichtbarer Reihenfolge.
6. Nach einer neuen Fassung zeigen die Kacheln wieder «neu».
7. In «Entdecken» wird der Selbsttest nicht empfohlen.
8. Rückblick und «letzte Sicherung» zählen Kalendertage (`src/days.js`).
9. Der Kopf der Lektion zählt Schritte ohne Abzweigungen.
10. Poster öffnen beendet den Löschmodus.
11. Tipps-Karte ohne Tipps und ohne KI-Zugriff ist verborgen.

**Englisch, Aufräumen:** Muster «Erklärt: N von M Beziehungen», typografische Anführungszeichen, 15 verwaiste Einträge entfernt. `src/app.js` 436 Zeilen (Texte der Stimme in `messages.js`); ResizeObserver der Karten wird abgemeldet.

**Bewusst offen:** Kacheln nach Erneuern durch den Task ohne offenes Fenster; Tab-Reihenfolge der Reiter unten auf dem Handy und der Quellen; `kunde.pub`, `firma/hmuster`, IP hexadezimal; Altregeln in `styles.css`; feste Pausen in älteren Tests.

Tests: `tests/n9-*.test.js` (13 Dateien), Sperrtests in `tests/sicherheit.test.js`. Suite 2975 grün, Lint sauber.

## «Das könntest du als Nächstes lernen» über die ganze Breite (8.12.2026, PR 221)

Guy (8.12.2026): Die Tipps-Karte stand rechts, links blieb eine grosse Lücke; sie soll die ganze Breite nutzen, bündig mit den Karten darüber.

- `.map-cards > #tips` reicht über beide Spalten; das Masonry-Raster legt sie unter die längere Spalte. Links und rechts bündig mit den Karten darüber.
- Ab 761 px stehen die Tipps darin in zwei Spalten; die Karte ist dadurch etwa halb so hoch. Auf dem Handy unverändert eine Spalte.
- Mockup und Bilder: Projekt-Ordner `mockups/als-naechstes-lernen/`.

Tests: `tests/fuss-karten.test.js`. In Chrome bei 1280 und 390 px in allen fünf Designs nachgemessen (Kante links und rechts = Raster).

## «Zeig mir, wo» – gesuchte Stelle blinkt deutlich (7.12.2026, PR 220)

Guy (7.12.2026): «Es blinkt nicht». Nach einer falschen Antwort bekamen alle Stellen denselben Rahmen; das Ziel hatte nur einen schwachen Schein, der bei «Ruhig: Satz am Kasten» ganz aus war.

- Nach der Antwort ist nur die gesuchte Stelle dick umrandet, gefüllt, mit hellem Ring und blinkt (`revealSpot` in `src/imageview.js`, CSS `.shot.reveal`). Die falsch gewählte Stelle ist gestrichelt, alle anderen ohne Rahmen und Nummer.
- «Ruhige Darstellung» und «Bewegung reduzieren»: Markierung fest, Text «Die gesuchte Stelle ist markiert.»

Tests: `tests/quiz.test.js`. Darstellung in Chrome in allen fünf Designs geprüft.

## Karten unter der Wandtafel ohne Lücken (7.12.2026, PR 219)

Guy (7.12.2026): «besser positionieren», «Da hat es noch viel platz». Unter «Letzte 7 Tage» blieb eine grosse Lücke, und «Lernpfade» begann 14 px tiefer als die Karte rechts.

- Die Karten (Lernpfade, Letzte 7 Tage, Meine Momente, Für später gemerkt, Tipps) stehen als Masonry: jede Karte rückt in die Spalte, die zuerst frei wird, ohne Lücke darüber. Umsetzung `src/card-columns.js`: Raster mit 2-px-Zeilen, jede Karte belegt so viele Zeilen, wie sie samt Abstand hoch ist; ein ResizeObserver rechnet bei jeder Grössenänderung nach. DOM- und Tab-Reihenfolge bleiben gleich.
- Alle Karten oben bündig (`#paths` und `#moments` ohne eigenen Rand im Raster).
- Auf dem Handy (bis 760 px) unverändert eine Spalte. Ohne ResizeObserver bleibt das bisherige Raster.

Tests: `tests/fuss-karten.test.js`. Darstellung in Chrome bei 1280 und 390 px in allen fünf Designs geprüft.

## README und Bilder nach PR 216 und 217 (7.12.2026, PR 218)

- Alle Bilder in `docs/bilder/` neu erzeugt; neues Bild `wandtafel-unten.png` (Karten unter der Wandtafel).
- README beschreibt den neuen Lektionskopf (Thema · Lektion k von n, Angaben-Zeile, Reiter Inhalt · Quellen · In der Praxis), «Üben» als Kacheln in drei Gruppen, die Quellen als Zeilen mit Marken und die untere Leiste auf dem Handy.
- Bilder-Skript: Szene `wandtafel_unten`; Szene `quellen` an die neue Quellenliste angepasst.

## Übungsergebnisse in den Kacheln «Üben» (7.12.2026, PR 217)

Entscheid Guy (7.12.2026): «Ja mitbauen», der Stand je Übung aus dem Mockup «weitere Teile» 3.

- Jede Übung speichert ihr letztes Ergebnis bei der Lektion (Sammlung `extras`, Feld `tiles`): mit Punkten bei Selbsttest (nur Modus Lernen), Multiple Choice, «Tafel aus dem Kopf» und «Tafel erklären», sonst nur «gemacht» (Erklär es selbst, Fehlersuche, Störfall).
- Die Kachel zeigt rechts unten «3 von 4 · gestern» (grün), «gemacht · heute» oder «neu». Ab zwei Wochen steht das Datum.
- «Empfohlen»: die erste sichtbare Übung, die noch nie gemacht wurde; sind alle gemacht, die am längsten nicht mehr gemachte (ab 3 Tagen).
- Sicherung und Abgleich: die Ergebnisse gehen mit; beim Einlesen gilt je Übung das jüngere Ergebnis.

Prüfer-Befunde behoben: Selbsttest im Modus Entdecken speichert nichts; der Reiter «Üben» liest den Stand frisch (anderes Gerät); Zeitpunkte in der Zukunft oder vor 2020 fallen beim Einlesen weg; «Empfohlen» rechnet in Kalendertagen wie der Text.

Tests: `tests/uebungs-ergebnisse.test.js`, `tests/sicherheit.test.js` (Einlesen nur bekannter Übungen und Zahlen). Darstellung in Chrome bei 1280 und 390 px in allen fünf Designs geprüft.

## Fünf weitere Teile im modernen Stil (7.12.2026, PR 216)

Entscheid Guy (7.12.2026): «Alle 5 Punkte umsetzen» (Mockups `mockups/weitere-teile/` in den Projektdateien), in allen fünf Designs.

1. **Kopfzeile auf dem Handy (bis 600 px):** schmale Zeile mit «Lernstudio», Entdecken/Lernen und Menü «…» (Anleitung, Ganzer Bildschirm). Die Reiter Wandtafel, Ausprobieren, Karteikarten, Einstellungen stehen als Leiste am unteren Rand, Karteikarten mit Zahl der fälligen Karten. Player-Leiste und «Rückgängig» rücken darüber.
2. **Kopf der Lektion:** links «Thema · Lektion k von n» (nur bei mehreren Lektionen) und Titel, rechts «Wo bin ich?» und «Gründlich recherchieren». Darunter eine ruhige Angaben-Zeile (Stand, Schritte, Gründe, Abzeichen) und eine Reiterzeile Inhalt · Quellen · In der Praxis. Im Vollbild fehlt die Angaben-Zeile.
3. **Reiter «Üben» als Kacheln** in drei Gruppen (Wissen prüfen, An der Tafel, Praxis) mit Beschreibung, Dauer und ob Claude gerufen wird. Ein Klick öffnet die Übung in voller Breite, «Alle Übungen» führt zurück (Fokus auf die Kachel). Auf dem Handy eine Liste.
4. **Quellen als Zeilen:** Name, Etiketten (Art, «deine Vertrauensliste»), Datum; je Schritt ein farbiger Strich für die Abdeckung. Ausgeschlossene Quellen als eigener Block. Auf dem Handy einspaltig.
5. **Unter der Wandtafel:** Legende, «Aufräumen» und «Lektionen löschen» in einer Zeile; Lernpfade, Letzte 7 Tage, Für später gemerkt (Chips mit ×, Hinweis) und Tipps als Karten im Raster (schmal eine Spalte), «Neue Tipps» als Symbol.

Tests: `tests/weitere-teile.test.js`; angepasst an den neuen Kopf: check, lesson-head, kopf-abzeichen, app, ui-app, pruefung10b/c, verify-app, verify-en. Darstellung in Chrome bei 1280 und 390 px in Kreide, Schiefer, fleXunite, Dunkel und Hell geprüft.

Prüfer-Befunde behoben: Fokus nach einem Eintrag im Menü «…» auf «…»; im Vollbild liegt die Wiedergabe-Leiste am Rand; Rückgängig-Meldungen über der Wiedergabe-Leiste; Tastaturfokus scrollt über die Reiterleiste; Recherche-Knopf auf dem Handy zeigt bei Auftrag oder Fehler wieder den Text; Zahl am Reiter «Karteikarten» zieht nach jeder Bewertung nach; bei 320 px kein seitlicher Überlauf; Klappen-Darstellung nur in Browsern mit `::details-content` (ältere Safari: Inhalt bleibt in der Klappe). Bewusst so: Bei offener Klappe «Quellen» springt Tab zuerst in deren Inhalt, dann zum nächsten Reiter.

## README und Bilder nach PR 212 bis 214 (7.12.2026, PR 215)

Alle README-Bilder neu erzeugt (Player-Leiste, Karteikarten, Einstellungen), neues Bild `karteikarten-lernen.png` (Modus Lernen). Einstellungen jetzt als Bild der Fensterhöhe statt der ganzen Seite. Texte zu Karteikarten und Einstellungen angepasst. Kein Code der App geändert.

## Einstellungen im Stil von Werkzeugleiste und Lesespalte (7.12.2026, PR 214)

Wunsch Guy: Einstellungen im gleichen modernen Stil. Mockup (Projektdatei `mockups/karteikarten-einstellungen/einstellungen-vorschlag.png`, nicht im Repository), Guy wählte «Beide, ohne Wischen».

- Abschnitte links mit Suchfeld (`src/settings-layout.js`); der Abschnitt, in dem man liest, ist hervorgehoben. Eine Spalte: Aussehen, Lernen, Neue Lektionen, Stimme und Wiedergabe, Recherche-Task, Quellen, Daten und Technik.
- Gruppen als Karten, Zeilen «Name links, Wert rechts», Schalter statt Häkchen (nur CSS), Umschalter für Textgrösse und Sprechtempo und Farbmuster für das Design (`segmentFor`: die Auswahllisten bleiben verborgen die Quelle der Werte), Modus, Version und Erzählmodus als Pillen (nur CSS).
- Suche: springt zur ersten passenden Zeile, klappt Eingeklapptes auf, Enter zum nächsten Treffer.
- Handy (bis 600 px): Übersicht der Abschnitte; ein Tipp öffnet einen Abschnitt, «‹ Einstellungen» führt zurück. Suchfeld und Statuszeile bleiben sichtbar.
- Prüfer (Opus): 7 Befunde behoben (Hervorhebung wirkte nie, Suche fand die Umschalter-Zeilen nicht, Suchfeld verschwand auf dem Handy, Statuszeile verborgen, Fokus beim Wechsel auf schmal, Beschreibungen der Optionen für Vorleseprogramme, Abmelden abgehängter Umschalter). Tests: `tests/einstellungen-modern.test.js`.


## Karteikarten im Stil der Player-Leiste (7.12.2026, PR 213)

Wunsch Guy: Karteikarten im gleichen modernen Stil wie Werkzeugleiste, Player-Leiste und Lesespalte. Mockup (Projektdatei `mockups/karteikarten-einstellungen/karteikarten-vorschlag.png`, nicht im Repository), Guy wählte «Beide, ohne Wischen».

- Reiter «Fällig · Alle Karten · Schwierig · Zeig mir, wo» (`src/tabs.js`) mit Zahlen statt Klappen untereinander; leere Reiter verschwinden, bei nur einem Reiter auch die Leiste. Die Überschrift bleibt für Vorleseprogramme «Karteikarten: Titel».
- Fortschritts-Striche je Karte (bei vielen Karten enger), Karte mit Etikett «Frage» / «Antwort», Vorlesen als Symbol in der Ecke, eigene Antwort in der Fusszeile der Karte.
- «Nochmals» und «Gewusst» als grosse Knöpfe mit Tasten N / G; unter «Gewusst» steht vor dem Bewerten der nächste Termin (`whenKnown`, auch in der gemischten Wiederholung).
- Entdecken: ‹ Umdrehen › in der Mitte. «Karten bearbeiten» und «Neue Karte» in der Fusszeile; «Zurück zur Lektion» entfällt.
- Wechsel zu «Entdecken» während einer Wiederholung leert den Reiter «Schwierig» (Ereignis `aids-off` statt Entfernen des Elements).
- Prüfer (Opus): 6 Befunde behoben (Antwortfeld blieb nach Aufdecken ohne Antwort weg, Überlauf der Striche, Übersetzung «Zeig mir, wo», Lektionstitel `translate="no"`, Tastenkürzel nicht im Namen der Knöpfe, Tasten mit Fokus auf dem Bereich). Tests: `tests/karteikarten-modern.test.js`.

## Player-Leiste bleibt auf der Tafel (7.12.2026, PR 212)

Rückmeldung Guy: Bei langen Schrittnamen ragten Regler, «Satz n / N» und die Schritt-Striche rechts über den Rahmen. Ursache: `1fr` heisst `minmax(auto, 1fr)`; die Namen (`nowrap`) machten die Spalte so breit wie alle Namen zusammen. Jetzt `minmax(0, 1fr)` in der Leiste und im Regler-Block, `min-width: 0` an den Strichen, Regler ohne Browser-Rand. Im Browser nachgemessen: 5 Designs × 1280/1024/820/390 px, kein Überstand. Test in `tests/player-leiste.test.js`.

## Design-Bild nach PR 210 (7.12.2026, PR 211)

Das Bild der fünf Designs im README nach PR 210 (Schiefertafel und fleXunite im Stil «Klar») neu erzeugt, Satz zu den Designs angepasst. Kein Code der App geändert.

## Option «Klassisch: Satz für Satz» (7.12.2026)

Wunsch Guy: Die dritte Darstellung unter Einstellungen → Stimme und Wiedergabe → «Schrift, Stimme und Tafel» heisst jetzt «Klassisch: Satz für Satz» statt «Wie bisher (pro Satz)» (Englisch «Classic: sentence by sentence»). Nur der Text ist neu; gespeichert bleibt der Wert `classic`, die Wahl bleibt also erhalten.

## Bilder mit mittigen Symbolen (7.12.2026, PR 208)

Die 7 Bilder im README, auf denen die Werkzeugleiste der Wandtafel zu sehen ist, nach PR 207 neu erzeugt (`tests/smoke/readme_bilder.py`). Kein Code der App geändert.

## README und Bilder nachgeführt (7.12.2026, PR 206)

Wunsch Guy: README und Bilder an die Neuerungen vom 7.12.2026 anpassen. Alle 23 Bilder in `docs/bilder/` neu erzeugt (Werkzeugleiste mit Umschalter Tafel · Liste · Poster, Player-Leiste, Erklärung als Lesespalte, Einstellung «Neue Lektion zu einem Thema»); das Bild der Lektion zeigt jetzt auch Reiter und Lesespalte. Texte im README zu Werkzeugleiste, Liste, Poster, Player-Leiste, Menü ⋯, Reitern und Handy angepasst; der Zeitregler (PR 202 entfernt) ist raus. Kein Code der App geändert.

## Erklärungsbereich als ruhige Lesespalte (7.12.2026, PR 203)

Wunsch Guy: den Bereich unter der Player-Leiste schöner, effizienter und moderner. Mockup mit drei Varianten (`mockups/erklaerung/`), Guy wählte A «Ruhige Lesespalte». Reiter als Schalter (Segmente) in Kreidetafel, Schiefer und fleXunite (Klar hell/dunkel hatte das schon); gesperrte Reiter blasser und hinten (`order`, Pfeiltasten überspringen sie wie bisher). `tabs.dot(id, n)` nimmt eine Zahl: «Fragen und Notizen» zeigt die Zahl der Notizen als Zähler (`data-count`), `true` (eingetroffene Antwort) lässt einen Zähler stehen. «Als Nächstes» ist jetzt ein Knopf in `.tabrow` neben den Reitern (vorher Text im Reiter «Erklärung»): Klick = nächster Schritt, im letzten Schritt `aria-disabled` (bleibt fokussierbar). Gesprochener Text: Satznummern (CSS-Zähler), aktueller Satz mit Akzent-Balken und leichtem Hintergrund, kommende Sätze ruhiger, Lesebreite 46rem. Handy: Reiter rollen seitlich, «Als Nächstes» als ganze Zeile. Im Chrome geprüft (Kreide 1280/390, Klar hell/dunkel 1280, keine Seitenrolle). Tests: `tests/erklaerung-lesespalte.test.js`.

## Achte unabhängige Prüfung (7.12.2026, PR 204)

Stand vorher: `main` nach PR 198. Veröffentlicht am 7.12.2026 (Version `1796646952-691c`); der Task hat den neuen Text.

Auftrag Guy: die ganze App mit Fable 5.2 prüfen, alle Probleme beheben, veröffentlichen. Sieben unabhängige Prüfer mit Fable 5.2 (Daten und Sicherung; Recherche und Quellen; Sicherheit; Lektion und Stimme; Wandtafel, Ansichten und Suche; Erzeugen und Doku; Messung im Chrome mit 5 Designs, 1280 und 390 px, Touch, ruhige Modi). Mitten in den Fixes war das Fable-Kontingent aufgebraucht; auf Guys Anweisung mit Opus 5.5 weitergemacht (Fixes fertig, Nachprüfung, Nachbefunde). 46 Befunde: keiner hoch, 15 mittel, 31 klein, dazu Guys Befund «nullnull». Nachprüfung (Opus 5.5): 4 Nachbefunde, alle behoben.

**Guys Befund**
- **«nullnull» in «Wo bin ich?»:** Hatte ein Schritt keinen Vorgänger oder Nachfolger, schrieb die Karte zweimal den Text «null» vor «Ganzes Thema als Poster». Behoben; derselbe Fehler steckte in der Regler-Spielwiese ohne «Merke»-Satz.

**Suche, Wandtafel, Liste (PR 197/198)**
- Suche und Tafel bleiben beim Wechsel Liste ↔ Tafel im Gleichschritt (vorher zeigte die Tafel alte oder keine Treffer).
- Ein Treffer in einem zugeklappten Thema klappt das Thema auf (gezählt war er schon, sichtbar nicht). Verweis-Zeilen werden mitgedämpft bzw. hervorgehoben.
- Der Fokus bleibt auf dem Treffer, wenn der Abgleich die Inhaltstreffer neu baut.
- Bei 390 px springen die Ansicht-Knöpfe beim Tippen nicht mehr (vorher 48–52 px); unter dem Suchfeld steht dafür immer eine Zeile für die Trefferzahl.
- «Als Liste» / «Als Tafel» in «Dunkel» und «Hell» jetzt pixelgleich (vorher 1 px). Die Vorschlagsliste der Suche ragt bei 320–390 px nicht mehr links hinaus.
- Gedämpfte Zeilen der Listensuche lesbar: Kontrast 6,0–10,5:1 (vorher 2,0–3,1).

**Darstellung (im Chrome gemessen)**
- Fokusring von «Entdecken»/«Lernen» und «7 Tage»/«30 Tage» war auf drei Seiten abgeschnitten, der von «Aktualisieren» bei 390 px unsichtbar (1,0:1): jetzt vollständig sichtbar.
- Überfahren in «Dunkel»/«Hell»: Themenpfeil, «Ganzes Thema als Poster», Menü «Mehr» jetzt ≥ 5,7:1 (vorher 4,0–4,2).
- Touch: Auf-/Zuklappen und «Lektion löschen» in der Liste 44 × 44 px (vorher 26 × 28 und 34 × 34); weitere kleine Ziele angehoben.

**Lektion, Stimme, Abgleich**
- Der Abgleich nimmt keine laufende Arbeit mehr weg: eine laufende Frage («Kurz erklären», Sprachbefehl), eine offene, unbeantwortete Erklärung bei «Erklär es selbst» / «Tafel erklären», ein eigenes Diktat oder der Zeichenmodus. Die neue Fassung erscheint danach.
- Eigenes Speichern (Markierungen, Bildschritt, «Neu erzeugen», «Alle erneuern») wird nicht mehr als fremde neue Fassung erkannt (Fortschritt blieb sonst kurz weg, falsche Meldung).
- «stopp» und das Mikrofon halten auch die vorgelesene Auflösung von «Was wäre, wenn» und den Rückblick an. Das Diktat bringt gelöschten Text nicht zurück. Das Mikrofon lässt sich sofort wieder einschalten. Der Zähler «gesehen» zählt keine Abzweigungen mehr.
- «Neu erzeugen» bestätigt: der Fokus bleibt auf dem Knopf.

**Daten und Sicherung**
- «Immer vertrauen»: Ändert ein Gerät das Feld ohne «Übernehmen», verschwinden die Einträge eines anderen Geräts nicht mehr (Folge von PR 194).
- Eine eigene Änderung an einer übersetzten Lektion behält den aufbewahrten Wortlaut für «zurück».
- Lektionen mit mehr als 16 gespeicherten Schritten gelten nach allen Schritten als fertig (eine Zählung für Liste, Wandtafel, Wochenrückblick, Lernpfad und «Weg zeigen»).
- Sicherung einlesen: über 50 Aufträge werden genannt statt still weggelassen; die Erinnerung «letzte Sicherung» setzt nur zurück, wenn die Datei alle Lektionen enthielt; Bilder übersprungener Lektionen werden wieder gelöscht.
- Übersetzen: Momente, eigene Striche und Übungsergebnisse bleiben beim Schritt. Das Ergebnis von «Alle übersetzen» ist auf Englisch ganz englisch.
- Ein Prüfdatum vor dem Auftrag wird durch heute ersetzt.

**Quellen und Propaganda-Schutz**
- AMP-Kopien in der Pfadform (`cdn.ampproject.org/c/s/…`) zählen als Kopie der getragenen Seite (vorher Umgehung jeder Sperrliste und zweiter Beleg).
- Eine eigene Sperre wie `news.com` sperrt `news.com.au` und dessen Kopien nicht mehr; Kopien einer eigenen Sperre zeigen «kein Beleg: deine Sperrliste».
- «Immer vertrauen» nennt Wikipedia, Reddit, Stack Overflow, Quora und Kurzlinks unter «Gilt nicht …». Kurzlinks auch mit Unteradresse; neu v.gd, t.ly, shorturl.at, rebrand.ly, j.mp.

**Sicherheit (Entscheid Claude)**
- «Weg zeigen»: Verbindungen aus der Datenbank nur zwischen bekannten Lektionen und einzeilig im Claude-Auftrag (vorher Einschleusen von Text möglich).
- Befehlswarnung erkennt 25 weitere übliche Schreibweisen von «herunterladen und starten» (z. B. `| INSTALL_EXEC=… sh -`, `| env bash`, `bash < a.sh`, `-OutF a.ps1; .\a.ps1`, `irm … | icm`); keine neuen Fehlalarme bei üblichen Befehlen; höchstens 49 ms bei 4000 Zeichen.
- Präparierte Titel mit verschachtelten Markierungen froren Poster, «Wo bin ich?» und «Weg zeigen» ein (bis 46 s): jetzt unter 10 ms.
- Begriffsprüfung bei «Unterlage prüfen» lehnt Rechner- und Domänennamen mit jeder Endung ab (`kunde.dev`, `SRV-FS01.Muster.tech`, `192.168.1.x` …); Dateinamen wie `README.md`, `install.sh`, `web.config` bleiben erlaubt.
- Task-Text: Eine Adresse mit «?» oder «#» geht nie als Suchanfrage an die Websuche (Freigabelinks mit geheimem Teil).

**Erzeugen**
- Lektion in Teilen: ein Folge-Teil mit wiederholtem Anfang verdoppelt keine Schritte mehr, auch mit abweichenden Titeln; doppelte Schritte fallen weg, die Lektion heisst dann «unvollständig». Weniger Schritte als der eigene Plan: der Rest wird nachgeholt.

**Task-Text (neu, mit veröffentlicht):** Gespeicherte Quellen, die die Websuche nicht findet, gelten als «nicht geprüft» statt «nicht erreichbar» (vorher erzwangen sie «geändert» und eine ganz neue Lektion); eine Ländervariante gilt als gefunden. Adressen mit «?»/«#» nur direkt abrufen.

**Doku:** EINRICHTUNG.md nennt `vendor/` (ohne lädt kein PDF) und den Knopf «Gründlich recherchieren» in der Kopfzeile. Hinweis «Schnell / Gründlich» nennt beide Fälle der Schnellversion. Vermerke zu PR 196–198 und Stand-Zeilen nachgeführt. `docs/Sicherheit.md` nachgeführt.

**Nicht behoben (bewusst):** wie siebte Prüfung (Kanäle gesperrter Sender auf t.me/x.com/youtube.com, Bilder aus Sicherung nicht neu gezeichnet, Dauer von `localStorage` im Artefakt ungeprüft). Begriffsprüfung: `Server.Firma` (zwei grosse Teile ohne Ziffer) und kleingeschriebene Namen mit `.md`, `.sh`, `.py`, `.go`, `.rs`, `.tf` gehen durch (häufiger Dateinamen als Domains). Namen wie `127.0.0.1.nip.io` sind per Muster nicht erkennbar.

**Nicht geprüft:** echtes Mikrofon, echte Claude-Antworten, echter Task-Lauf, echte Datenbank, Safari/iPad, Vorleseprogramm.

Tests: `tests/p8-*.test.js` (19 Dateien) und Sperrtests in `tests/sicherheit.test.js`. Suite 2804 grün (zweimal, nach Einarbeiten von PR 200–202), Lint sauber, `src/app.js` 449, `src/lesson-view.js` 469 Zeilen.

## Ablauf-Regler in der Player-Leiste (7.12.2026, PR 202)

Rückmeldung Guy: Der eigene Zeitregler unter der Tafel («Ablauf mit 3 Stationen: zieh den Regler oder nimm ◀ ▶») braucht es nicht, er doppelt die Player-Leiste. Er ist weg; damit die Funktion bleibt (vor allem in der ruhigen Darstellung, wo «Ablauf abspielen» fehlt), läuft der Satzregler bei Schritten mit Ablauf nach den Sätzen durch die Stationen weiter: Status «Ablauf n / N», `aria-valuetext` «Station n von N: …», die Wiedergabe hält an, der Punkt steht ohne Bewegung an der Station. `src/flow-scrub.js` liefert nur noch `flowStations` (Anzahl, «geh zu Station n») und `stationText`. Tests in `tests/ideen-paket-3.test.js` und `tests/p6-b-pruefung.test.js` angepasst.

## Play-Knopf mittig, eigener Regler (7.12.2026, PR 201)

Rückmeldung Guy zu PR 200: Der Play-Knopf sah komisch aus. Ursache: Die Symbolknöpfe waren `display: inline-grid`; der versteckte Name (Text mit `font-size: 0`) bekam eine eigene Rasterzeile, das Symbol rutschte nach oben. Jetzt `inline-flex`, Symbol genau mittig. Statt des harten Schattens ein weicher; der Satzregler ist ein eigener (dünne Spur, runder Griff in der Akzentfarbe) statt der doppelten grauen Linie des Browsers. Test in `tests/player-leiste.test.js`, im Browser in allen 5 Designs nachgemessen.

## Lektions-Steuerung als Player-Leiste (7.12.2026, PR 200)

Wunsch Guy: die Steuerung der Lektion «analog der Werkzeugleiste» modernisieren; Mockup (`mockups/player-leiste/`) freigegeben («lektionssteuerung so umsetzen»). Oben Status («Schritt 1 / 5 · 2 gesehen», «Satz 1 / 4»), Satzregler und ein Strich je Schritt (`src/player-bar.js`, `stepStrip`: gesehen golden, laufender hervorgehoben, Klick springt hin, nur Zeigen: `aria-hidden`, für Tastatur gibt es «Inhalt» und 1 bis 9). Darunter links «Anders erklären», mittig ⏮ ▶ ⏭ mit rundem Play-Knopf (`data-state` play/pause), rechts «Hören», Stumm, Merken, Vollbild als randlose Symbole mit Tooltip und das Menü ⋯. Die Knöpfe behalten ihren Namen als Text (Vorleseprogramme, Übersetzung, Tests), sichtbar ist ein CSS-Masken-Symbol (`.ico`, `font-size: 0`). «Schritt wiederholen» und «Markierungen bearbeiten» stehen oben im Menü ⋯ (`.menu-step`); bis 600 px wandern Merken und Vollbild dorthin (`placeForWidth`, beim Ändern der Fenstergrösse). Tasten R, F, M, B, ← → wirken weiter; sie sind jetzt auch dann aktiv, wenn der Fokus auf dem zugeklappten Menü liegt (`keys.js`: nur `.moremenu[open]` gehört dem Menü).

Unabhängiger Prüfer (Opus): 3 Befunde mittel, 3 klein, alle behoben: Fokus beim Schmalwerden und nach «Abbrechen» im Markierungseditor geht aufs Menü statt verloren (im zugeklappten `details` lässt sich nichts fokussieren); Tasten nach einer Menü-Aktion; Tooltip des Play-Knopfs deutsch gesetzt (der Beobachter übersetzt); Vollbild-Tafel `100vh - 225px` und Kurznamen im Vollbild aus; Rückgängig-Hinweis über der Leiste (`bottom: 165px`). Tests: `tests/player-leiste.test.js`.

## Symbole der Werkzeugleiste mittig (7.12.2026, PR 207)

Rückmeldung Guy: Das Quadrat «Ganze Tafel» sass höher als −, 100 % und +. Ursache: Die Symbolknöpfe waren ein Raster (`inline-grid`); der verborgene Name (Schriftgrösse 0) bekam eine eigene Rasterzeile und schob das Symbol nach oben (betraf auch «Tafel aufräumen», «Weg zeigen» und «…»). Jetzt `inline-flex`, mittig. Im Chrome gemessen (Pixel des Symbols gegen die Mitte des Knopfs): 5 Designs × 1280/390, alle Abweichungen unter 1,5 px (vorher bis 5,5 px).

## Moderne Werkzeugleiste der Wandtafel (7.12.2026, PR 199)

Wunsch Guy: Werkzeugleiste schöner und moderner; Mockup (Ideen 1 bis 3) freigegeben («Umsetzen wie vorgeschlagen»).

- **Eine Zeile statt zwei:** «Als Liste»/«Als Poster» werden der Umschalter «Tafel · Liste · Poster» (`.view-seg`, `role=group`, `aria-pressed`; neuer Knopf `data-act="map-view"`). Ein Klick wählt die Ansicht, ein zweiter bleibt dort. Das Poster ist die dritte Ansicht: Karte und Liste weichen ihm, «Tafel»/«Liste» schliesst es ohne Fokussprung (`posterPart` mit `onToggle`, `closeQuiet`, `isOpen`).
- **Zoom als Gruppe:** −, Prozentanzeige (100 % = ganze Tafel), + und «Ganze Tafel» in einer Pille (`.zoom-group`). Die Sortierung der Liste liegt in derselben Gitterzelle (`.zoom-slot`) und richtet sich nach deren Breite: nichts verschiebt sich.
- **Nebenknöpfe ohne Rahmen:** «Tafel aufräumen» und «Weg zeigen» als Symbolknöpfe (`icon-btn`, Name für Vorleseprogramme und als Tooltip). «Neue Lektion» bleibt der einzige farbige Knopf.
- **Schmale Fenster:** unter 900 px zweite Zeile; unter 600 px «Neue Lektion» als Plus-Knopf, Umschalter nur mit Symbolen, ohne Prozent, «Tafel aufräumen»/«Weg zeigen» im Menü «…» (`data-act="map-more"`, Escape und Wahl schliessen es).
- Gemessen im echten Chrome: 5 Designs × 1280/820/390 × kompakt/ausführlich, Tafel → Liste → Poster → Tafel: alle Knöpfe pixelgleich, nichts über den Rand, ab 1280 px eine Zeile (43 px).
- Unabhängiger Prüfer (Opus): 7 Befunde, alle behoben: Fokus nach einer Wahl im Menü «…» (geht in das Geöffnete, sonst auf «…»; `src/map-toolbar.js`), Sortierung beim Poster verborgen, «Lektionen löschen» schliesst das Poster, leeres Menü «…» verborgen, Kontrastmodus des Systems (Namen statt Symbole, gewählte Ansicht in Systemfarben), Finger-Ziele 44 px. Tests «Prüfer 1» bis «Prüfer 6».

## Suche auch in der Liste (7.12.2026, PR 198)

Rückmeldung Guy zu PR 197: In der Liste fehlte die Suche. Sie bleibt jetzt in beiden Ansichten am gleichen Ort; in der Liste hebt sie passende Lektionen hervor (`hit`, übrige `dim`), «N Treffer» und Enter öffnen wie auf der Karte, Treffer im Inhalt erscheinen wie bisher darunter. Die Sortierung steht links in der Zeile von «Als Tafel» / «Als Poster» (auf dem Handy gekürzt). Zoom und «Tafel aufräumen» behalten in der Liste unsichtbar ihren Platz. Im Chrome nachgemessen: 30 von 30 Fällen ortsfest. Test in `tests/lesson-lower.test.js`.

Veröffentlicht am 7.12.2026 (Version `1796639540-e2e4`).

## Ansicht-Knöpfe rechts und ortsfest (7.12.2026, PR 197)

Wunsch Guy: «Als Liste» und «Als Poster» an den rechten Rand, beim Umschalten Tafel/Liste am gleichen Ort. Die Knöpfe stehen jetzt in einer eigenen Zeile, rechtsbündig (`.view-tools`, «Als Liste» mit fester Mindestbreite). In der Liste behalten Suche, Zoom und «Tafel aufräumen» unsichtbar und unerreichbar ihren Platz (Klasse `keep-space`), die Sortierung steht im Platz der Suche. Im Chrome gemessen: 5 Designs × 1280/820/390 px × kompakter und ausführlicher Kopf, 30 von 30 pixelgleich. Test in `tests/lesson-lower.test.js`.

Veröffentlicht am 7.12.2026 (Version `1796639540-e2e4`).

## Abruf ohne Rückfrage (7.12.2026, PR 196)

Wunsch Guy: Der Task soll beim Lesen von Webseiten nicht mehr um Freigabe fragen. Ursache (Lauf vom 7.12.2026, 10:38): Die Plattform fragt vor jedem Abruf einer Adresse, die im Lauf nicht wörtlich in einem Such- oder Abrufergebnis stand. Das betraf vor allem die gespeicherten Quellen einer Lektion (aus der Datenbank), die bei «Erneuern» bei jedem Lauf wieder abgerufen werden. Die Erlaubnis in `.claude/settings.json` (WebFetch) und die Dauerfreigabe im Task-Text ändern daran nichts. Neu im Task-Text: Adressen aus der Datenbank werden zuerst gesucht (Adresse, sonst Titel als Suchanfrage) und dann aus dem Suchergebnis abgerufen; keine selbst veränderten Adressen; wird eine nicht gefunden, gilt sie als nicht erreichbar (nur bei type «url» trotzdem direkt). Task `trig_015bdWM4QxBAXc5r1M4ea2PY` am 7.12.2026 umgestellt. Keine App-Datei geändert.

## Propaganda aus der Recherche ausschliessen (6.12.2026, PR 188)

Wunsch Guy: Gezielte Propaganda und Desinformation sollen nicht in die Recherche einfliessen. Vier Massnahmen, alle umgesetzt (Entscheid Guy: «Ja so einbauen»). Baut auf PR 186 auf (Dauerfreigabe für alle Quellen im Task-Text).

1. **Quellen bewerten, Sperrliste, eigene Listen.** Feste Sperrliste mit staatlich gelenkten Propaganda-Medien und bekannten Desinformationsseiten (`PROPAGANDA` in `src/source-trust.js`, 60 Adressen): Solche Adressen zählen nie als Beleg, wie bisher Wikipedia, Reddit, Stack Overflow und Quora, auch als Unterseite oder archivierte Kopie. Neu in den Einstellungen der Kasten «Quellen der Recherche» (`src/trust-settings.js`) mit zwei Feldern, eine Adresse pro Zeile, höchstens 50: «Immer vertrauen» (gilt für den Task als renommierter Fachblog) und «Nie verwenden» (zählt nie als Beleg, gilt sofort für alle Lektionen). Steht eine Adresse in beiden, gilt «Nie verwenden»; die feste Sperrliste lässt sich nicht aufheben. Gespeichert in `settings/main` als `trustHosts` und `blockHosts`; Aufträge mit Recherche (`research`, `refresh`, `check`, `verify`) tragen sie als `trusted` und `avoid` (nur gültige Hostnamen, immer die eigenen, nie die aus einer Sicherung).
2. **Zwei unabhängige Belege.** Der Task sucht für jede tragende Aussage eine zweite, unabhängige Quelle (anderer Herausgeber, nicht dieselbe Meldung). Die App rechnet je Schritt: «belegt» (zwei unabhängige Quellen oder die Primärquelle: Hersteller, Norm, Behörde, Wissenschaft), «unsicher» (nur eine Quelle oder nur ein Herausgeber), «nicht belegt». Bei einem umstrittenen Thema setzt der Task `contested: true`; dann braucht auch die Primärquelle eine zweite, und eine Aussage mit nur einer Quelle steht als Angabe dieser Quelle im Text.
3. **Warnzeichen.** Der Task schliesst Seiten mit zwei oder mehr Warnzeichen aus (emotionale oder alarmierende Sprache, Feindbilder, kein Autor oder Impressum, Behauptungen ohne Primärquelle, einseitig, Kampagnen-Muster, Aufruf statt Information), ebenso Kampagnen-, Lobby- und PR-Seiten ohne Offenlegung und Werbung als Bericht. Ein einzelnes Warnzeichen: Die Seite belegt nichts allein. Werbeaussagen eines Herstellers sind kein Beleg.
4. **Ampel und Protokoll.** In der Lektion unter «Quellen»: Zeile «N belegt · N unsicher · N nicht belegt» mit den betroffenen Schritten, vor jeder Quelle ein Punkt (voll: Glaubwürdigkeit hoch; halb: mittel; leer: zählt nicht als Beleg; immer auch als Text für Vorleseprogramme), «deine Vertrauensliste» bzw. «kein Beleg: Propaganda-Sperrliste» / «kein Beleg: deine Sperrliste». Darunter aufklappbar «N Quellen ausgeschlossen»: Hostname, Grund (feste Kennungen in `REASONS`) und ein Satz des Tasks; kein Link auf eine ausgeschlossene oder gesperrte Seite. Der Task legt das Protokoll in `excluded` ab (Lektion oder `result`), die App speichert nur den Hostnamen, höchstens 20.

Unabhängiger Prüfer (Opus): 4 Befunde mittel, 5 klein, alle behoben (Tests «Prüfer 1» bis «Prüfer 9», ausser Befund 3 ohne eigenen Test): Kopien gesperrter Seiten (Übersetzer, AMP, EZproxy) zählen auch für die Propaganda-Liste und die eigene Liste nicht; die Art einer Quelle bleibt gespeichert, wenn nur die eigene Liste sie sperrt; ein zweites Fenster bringt keine alten Listen zurück; «Immer vertrauen» nimmt weder immer gesperrte Seiten noch Länder-Endungen oder Sammeldienste; Website-Lektionen und eigene Unterlagen zeigen keine Ampel; eine neu gesperrte Adresse gilt sofort; «Nochmals versuchen» schickt die Listen von jetzt; eine Sicherung hebt keine eigene Sperre auf.

Ältere Lektionen ohne `supports` zeigen keine Ampel. Lektionen von vor dieser Änderung zeigen öfter «unsicher», weil der Task bisher nur für Kernaussagen eine zweite Quelle suchte; «Aktualisieren» holt das nach. Der Task braucht den neuen Text (`node task/build-prompt.js <slug>`, Modell Opus 5.5). Tests: `tests/propaganda.test.js`. Bild: `spike/trust-shot.mjs` erzeugt die Ansicht für ein Bildschirmfoto.

## «Wo bin ich?» als Liste statt kleiner Karte (6.12.2026, PR 187)

Guy verstand die kleine Karte nicht: bis 24 Begriffe des Themas im Raster, Namen nach 10 Zeichen abgeschnitten, gelb und Linien ohne Erklärung. Nach Mockup (zwei Varianten, alle Designs) wählte er Variante A.

- Die Karte ist jetzt eine Liste: Weg im Thema (Hauptthema › … › Lektion), «Lektion k von n im Thema · Schritt x von y», **Auf dieser Tafel** (Kästen des Schritts, voller Name), **Hängt damit zusammen** (bis zu drei Nachbarn: Begriffe, die ein Pfeil auf irgendeiner Tafel des Themas mit diesem Schritt verbindet; Hinweis «Schritt 2» oder «Lektion «…»»), **Ganzes Thema als Poster** (wechselt zur Wandtafel, öffnet das Poster dieses Themas, Fokus auf «Thema des Posters»).
- Ein Nachbar in dieser Lektion springt zum Schritt (nie neu laden, auch nicht im Entwurf); sonst öffnet er die andere Lektion. Ist sie inzwischen gelöscht, bleibt die offene Lektion und «Diese Lektion gibt es nicht mehr.» erscheint.
- Nachbarn kommen aus allen Kästen des Themas, nicht nur aus den 24 des Posters.
- Die Liste ist höher als eine Zeile der Tafel: im Browser wird aus dem Raster gemessen, ob sie oben rechts einen Kasten verdeckt (auch einen, den die Kreide erst noch zeichnet); dann unten rechts, sonst unter der Tafel. Breite höchstens 270 px bzw. ein Drittel der Tafel.
- `openLesson` hat die Option `keep` (fehlt die Lektion, bleibt die offene).
- Unabhängige Prüfung (Opus): 4 Befunde (2 mittel, 2 klein), alle mit Test behoben. Im Chrome gemessen: 5 Designs, 1280 und 390 px.

## README mit Bildern (6.12.2026, PR 191)

Wunsch Guy: alles im README dokumentieren, mit Bildern. Das README beschreibt jetzt alle Funktionen nach Ansicht (Wandtafel, Neue Lektion, Lektion mit Reitern und Werkzeugen, Mit Claude an der Tafel, Entdecken und Lernen, Stimme und Sprachbefehle, Recherche und Warteschlange, Einstellungen mit Designs, Sprache, Fragebogen und Sicherung, Handy) mit 23 aktuellen Bildern in `docs/bilder/`, auch «Wo bin ich?» als Liste (PR 187) und die Quellen-Ampel (PR 188). Die Bilder entstehen mit `tests/smoke/readme_bilder.py` aus frei erfundenen Beispieldaten (`tests/smoke/beispiel_daten.py`, nur IT-Themen); echte Lektionen kommen nie ins Repository. Die älteren Bilder in `docs/screenshots/` bleiben für Funktionen, die eine Antwort von Claude brauchen. Kein Code der App geändert.

## Sicherung: «Sicherung einlesen» als Knopf (6.12.2026, PR 184)

Wunsch Guy: Das Dateifeld des Browsers («Datei auswählen / Keine Datei ausgewählt») passte nicht zum Rest. «Sicherung einlesen» ist jetzt ein Knopf neben «Sicherung herunterladen», gleich hoch und gleich gestaltet in allen fünf Designs. Das Dateifeld liegt unsichtbar im Knopf (`label.filebtn`, `#backup-file` mit `sr-only`): Klick öffnet die Dateiwahl, per Tastatur erreicht Tab das Feld, die Leertaste öffnet die Wahl, der Fokusring erscheint am Knopf. Test: `tests/sicherung-knopf.test.js`.

## Sechste unabhängige Prüfung vom 6.12.2026: Befunde behoben, optimiert (6.12.2026, PR 182)

Fünf unabhängige Prüfer (Fable 5.2) über die Neuerungen von PR 166 bis 181; Darstellung im Chrome gemessen (5 Designs, 1280 und 390 px, Touch, ruhige Modi). 51 Befunde: 4 hoch, 20 mittel, 27 klein. Unabhängige Nachprüfung (Opus): 9 Nachbefunde, 8 behoben. Das Diktat wurde erstmals gegen den veröffentlichten Vertrag der Plattform geprüft (Zustände `idle`, `starting`, `listening`, `finishing`; ein Grund nur bei `idle`; kein Ende wegen Stille; Start nur aus Klick oder Taste; die Claude-Stimme lehnt mit `busy` ab, solange diktiert wird). `fakeDictation` in `tests/fakes.js` folgt jetzt diesem Vertrag.

**Hoch**
- **«Hören» startete doppelt:** `starting` und `finishing` galten als Ende, die App rief `start()` nochmals auf. Je nach Plattform schaltete sich «Hören» beim ersten Klick selbst aus oder öffnete das Mikrofon nach «Stopp» wieder. Jetzt zählt nur `idle`. Der Neustart ohne Klick (PR 176) ist entfernt: Stille beendet das Diktat nicht, und ohne Klick ist ein Start nicht erlaubt. Nach einem Ende (Fenster verdeckt, Zeitgrenze 60 Minuten, Stopp der Plattform) ist der Knopf aus, eine Meldung sagt warum.
- **«Hören» und Claude-Stimme schliessen sich aus:** Die Plattform lässt die Claude-Stimme nicht sprechen, solange das Mikrofon hört. Entscheid Guy (6.12.2026): die Claude-Stimme bleibt; mit ihr hält das Vorlesen an, solange «Hören» an ist (Hinweis «Die Stimme wartet, bis das Mikrofon frei ist»). Freihändig geht es mit der eingebauten Stimme (Menü «Mehr»). Ein automatischer Wechsel war gebaut und ist wieder entfernt.
- **Übersetzen speicherte Unübersetztes als übersetzt:** leere Werte oder zurückgegebener Ausgangstext wurden angenommen. Jetzt scheitert der Teil (eine Wiederholung), die Lektion bleibt unverändert. Als unverändert zählen nur satzartige Texte (ab 25 Zeichen); Namen und Befehle dürfen gleich bleiben.
- **«Wo bin ich?» im Vollbild:** die Karte war 664 statt 89 px hoch und lag über der Tafel.

**Sprachbefehle und Diktat**
- Lektion verlassen, während das Mikrofon noch öffnet: es wird jetzt gestoppt. Aus und sofort wieder ein, Neuaufbau der Ansicht und abgelehnter Start lassen den Knopf nicht mehr im falschen Zustand.
- Eigene Stimme: ein Satz, dessen Zwischenstand während des Vorlesens kam, wird nie zur Frage; Sperre danach 3 statt 1,5 Sekunden.
- Das Fragefeld hängt diktierte Stücke an (vorher ersetzte jedes Stück das vorige). «Mikrofon» (Fragefeld und «Tafel erklären») übernimmt von «Hören».
- «Hört zu» erscheint erst, wenn das Mikrofon wirklich hört. Eigene Meldungen für «nicht verfügbar» (Knopf weg, Fokus bei «Wiedergabe»), Limit und abgelehnte Zustimmung.
- Befehle: neu «noch einmal», «wiederhole», «mach weiter», «Ton an», «Ton aus», vorangestelltes «ok/okay»; Auslassungspunkte und Striche stören nicht mehr; «stumm» schaltet nur stumm.

**Übersetzen**
- Nur numerierte Antworten gelten (die Listenform konnte um eins verschoben sein). Eine abgeschnittene Antwort wird nicht gelesen.
- Höchstlängen der Felder stehen im Auftrag; ein nach der Wiederholung zu langer Text wird an der Wortgrenze gekürzt («…»).
- Zeilen mit der Sprachangabe der Zielsprache werden mitübersetzt (der Erzeuger markiert deutsche Sätze mit englischen Begriffen manchmal als englisch); der Weg zurück braucht keinen Claude-Aufruf mehr.

**Lernhilfen (PR 166 bis 173)**
- Denkfehler: `wrong`/`myth` gelten nur, wenn im Schritt ein Wechsel das Falsche ausblendet (fehlende Ziele werden ergänzt), auch bei «Anders erklären». «Tafel aus dem Kopf aufbauen», «Meine Momente», Diashow und Zeitregler zeigen nur das richtige Bild.
- Ein getippter Text im Fragefeld (und der Fokus) übersteht einen eintreffenden Entwurf («Anders erklären», Hineinzoomen, Tafel-Antwort).
- Rückblick erscheint auch nach Neuladen direkt in der Lektion und schliesst bei «Ablauf abspielen».
- 61. Moment: Meldung statt stillem Löschen des ältesten; derselbe Satz wird nicht zweimal gemerkt. «Anders erklären» startet keinen zweiten Aufruf nach Ansichtswechsel. Cmd+K bietet die aktuelle Ansicht und den aktiven Modus nicht mehr an.
- Zeichnen: lange Striche bleiben ganz (ausgedünnt statt bei 400 Punkten abgeschnitten); Escape beendet das Zeichnen von überall und verwirft die gezoomte Tafel nicht mehr; rechte Maustaste zeichnet nicht; Notiz per Tastatur unten links.
- Spielwiese: Regeln mit unendlichen Bereichen, Nicht-Zahlen oder zu grossem Schritt fallen weg; kein Schreiben für eine gelöschte Lektion; Ergebnis erscheint auch in einer inzwischen neu gebauten Ansicht; Regler mit `aria-valuetext`, Modelltexte `translate="no"`.
- Zeitregler: keine Ansage bei jedem Schrittwechsel, nur noch eine je Station.

**Poster, «Wo bin ich?», Fragebogen**
- Fragebogen: ein unbeantwortetes Feld behält das Bisherige; «ergänzen» liest die Einstellungen frisch und schreibt nur Geändertes; Speicherfehler wird gemeldet; Zeilenumbrüche werden zu Leerzeichen; Escape während des Speicherns wirkt nicht.
- Poster: Hauptthema zählt mit Unterthemen; Titel gekürzt (62 Zeichen); ein Begriff mit Lektion irgendwo auf der Wandtafel gilt nicht als fehlend; das offene Poster zeichnet bei Änderungen neu.
- Mini-Karte: kein Überlauf mehr (vorher 89 bis 141 px, Tafel rollte seitlich), Beschriftungen bleiben im Kasten (10 Zeichen), Fokus sichtbar (7 px), «×» 32 px (Touch 44), Abzeichen auf Touch 44 px. Sind beide rechten Ecken belegt, steht die Karte unter der Tafel statt unsichtbar zu sein. Im Vollbild geht der Fokus nach «×» zum Schritttitel.
- Warnfarbe in Kreide und Schiefer heller (Kontrast 3,5 → 4,95 bzw. 4,3 → 6,1). Kästchen-Zeilen bei 390 px 44 px hoch.

**Optimiert:** Poster-Kästen und Schritt-Signaturen je Lektions-Objekt gemerkt; Zeichnen aktualisiert beim Ziehen nur den laufenden Strich; Formeln der Spielwiese einmal je Zeichnen übersetzt; Cmd+K prüft zuerst den Text.

**Nicht behoben (bewusst):** Momente und eigene Striche folgen einer Übersetzung nicht (kommen mit «zurück» wieder). Vor PR 182 übersetzte Lektionen mit einer Zeile in der Zielsprache brauchen für «zurück» einen Claude-Aufruf. Im Vollbild lässt sich die geschlossene Mini-Karte nicht wieder öffnen (bräuchte einen neuen Knopf). Der Punkt des Zeitreglers steht auf der Beschriftung. Stift und Pfeil haben keinen Tastaturweg. Eine vorgelesene Zeile von höchstens drei Wörtern («Weiter.») kann als Befehl gelten.

**Nicht geprüft:** echtes Mikrofon und echte Claude-Antworten (weiterhin Attrappen, jetzt nach dem Vertrag der Plattform), echte Datenbank, Safari/iPad, Vorleseprogramm.

Tests: `tests/p6-*.test.js` (9 Dateien, 72 Tests). Suite 2562 grün, Lint sauber, `src/app.js` 448, `src/lesson-view.js` 469 Zeilen. Task-Text unverändert, keine neuen Berechtigungen.

## «Wo bin ich?» in der Kopfzeile (6.12.2026, PR 178)

Wunsch Guy: der Knopf soll nicht allein an der Tafel stehen. «Wo bin ich?» ist jetzt ein Abzeichen in der Kopfzeile der Lektion, direkt neben «Keine veraltete Stelle gefunden» (bzw. «N Stellen veraltet»), und klappt die kleine Karte oben rechts an der Tafel auf und zu (`aria-expanded`). Die Karte hat oben rechts «×» zum Zuklappen (auch im Vollbild, wo die Kopfzeile fehlt); Escape in der Karte klappt sie zu, der Fokus geht zurück auf den Knopf. Der Zustand bleibt gemerkt. Ohne Karte (weniger als 3 Kästen, Zoom-Entwurf) ist auch der Knopf weg. Dateien: `src/poster-view.js`, `src/lesson-view.js`, `styles.css`, `src/i18n-en.js`.

## Fragebogen «Was du schon kannst» (6.12.2026, PR 179)

Guys Idee aus der zweiten Ideenrunde: ein kurzer Fragebogen zu Vorkenntnissen und Hobbies, der die Einstellungen füllt, wenn man das nach den Fragen will. Mockup von Guy freigegeben (https://claude.ai/artifact/5VN6AVXr6YcvUc5wSGHmQV). Kein Aufruf von Claude.

- **Fünf Fragen (`src/profile-quiz-view.js`):** Rolle (Auswahl oder eigene), Gebiete (Auswahl plus «Eigenes ergänzen», durch Komma getrennt), wie gut je Gebiet («Grundlagen», «Im Alltag», «Sehr gut»), Hobbies (Auswahl plus Freitext), Art der Erklärung («Mit Vergleichen aus meinem Wissen» oder «Rein technisch»). Eine Frage pro Seite mit «Zurück», «Abbrechen», «Überspringen» (löscht die Antwort dieser Frage) und «Weiter». Fenster mit Fokusfalle; Escape bricht ab; die Frage bekommt den Fokus, damit ein Vorleseprogramm sie liest.
- **Zusammenfassung:** zeigt «Dein Vorwissen» und «Deine Interessen» änderbar, den Schalter «Vorwissen für Vergleiche verwenden» und darunter den bisherigen Wert. «In Einstellungen übernehmen» ersetzt die Felder, «Zum Bisherigen ergänzen» hängt nur Neues an (`mergeText`), «Verwerfen» speichert nichts ausser, dass nicht mehr eingeladen wird. «Rein technisch» schaltet den Schalter aus, «Mit Vergleichen» ein; ohne Antwort bleibt er. Text in der Sprache der Bedienoberfläche (englisch: «Very good: …», Namen der Auswahl übersetzt).
- **Einladung auf der Wandtafel:** in der Zeile «Heute» («Fragebogen starten», «Später», «Nicht mehr fragen»), solange `settings.profileAsk` nicht `false` ist und die Einstellungen geladen sind. «Später» gilt bis zum nächsten Start (`state.profileLater`); Übernehmen, Ergänzen, Verwerfen und «Nicht mehr fragen» setzen `profileAsk: false`. Abbrechen lässt die Einladung stehen.
- **Einstellungen:** Knopf «Fragebogen ausfüllen» unter «Deine Interessen» (Neue Lektionen). Übernehmen füllt die drei Felder und speichert wie jede Änderung dort. Der Fragebogen beginnt mit den letzten Antworten (`settings.profileQuiz`, nur in bekannter Form: `cleanAnswers`, auch beim Einlesen einer Sicherung). Cmd+K «Fragebogen ausfüllen», wo der Knopf da ist.
- Neue Einstellungen: `profileAsk` (Standard `true`), `profileQuiz` (JSON-Text, Standard leer; flach, damit ein Speichern nicht das ganze Dokument der Einstellungen ersetzt). Reine Teile in `src/profile-quiz.js`. Tests: `tests/fragebogen.test.js`. Im Chrome nachgemessen (Kreide und Klar, 1280 und 390 px, englische Oberfläche): nichts läuft waagrecht über, keine Konsolenfehler.
- Unabhängiger Prüfer (Opus): 2 mittlere Befunde (Übernehmen in den Einstellungen speicherte ausserhalb der Reihe; verschachtelte Antworten liessen jedes Speichern das ganze Dokument ersetzen) und 6 kleine («Ergänzen» verglich ganze Sätze statt Einträge, deutsche Gebietsnamen in der englischen dritten Frage, Neuzeichnen der verlassenen Wandtafel, keine Meldung nach dem Speichern, Knopf trotz nicht geladener Einstellungen; einer war schon abgedeckt). Alle behoben, mit Tests.

Veröffentlicht am 6.12.2026 (Version `1796582250-7c7a`).

## Sprachbefehle (6.12.2026, PR 176)

Idee 13, die letzte der 14 freigegebenen Ideen (Mockup https://claude.ai/artifact/272k1SZU7Bi9hKUCK7eQoV). Damit sind alle umgesetzt.

- **Bedienung (`src/voice-commands.js`):** Einstellungen → «Stimme und Wiedergabe» → «Sprachbefehle» (Standard aus; nur wo das Diktat geht: Chrome, Claude-Desktop). Dann steht in der Lektion neben «Schritt wiederholen» ein Mikrofon-Knopf «Hören» (Taste H). Befehle: «weiter», «zurück», «nochmal», «stopp»/«Pause», «los»/«abspielen», «langsamer», «schneller», «anders erklären» (öffnet die Auswahl), «einfacher», «mit Vergleich», «technischer», «merken», «stumm», «nicht mehr zuhören» und Fragen wie «Was ist …?» (ein Satz, höchstens 12 Wörter; geht ans Fragefeld). Englisch ebenso («next», «back», «what is …»). Rückmeldung in der Statuszeile («Erkannt: «weiter»»).
- **Dauerhaft zuhören (Machbarkeit):** Die Plattform startet das Diktat nur aus einem Klick oder Tastendruck. Endet es von selbst (Stille, Zeitablauf), versucht die App höchstens zweimal in 20 Sekunden weiterzuhören; geht das nicht, meldet sie «Zum Weiterhören «Hören» drücken (Taste H)». Nach Ablehnung, Fehler oder Wechsel der Ansicht kein Neustart. **Im echten Browser noch nicht geprüft**, ob der Neustart ohne Klick klappt.
- **Eigene Stimme ist kein Befehl:** Während die Stimme spricht (Lektion oder vorgelesene Antwort) und 1,5 Sekunden danach zählen nur kurze Befehle (bis 3 Wörter), keine Fragen. «Nicht verstanden» nur bei kurzen Äusserungen und höchstens alle 10 Sekunden.
- Nach einem Neuaufbau der Lektion (Antwort an der Tafel, anders erklärt) hört sie weiter. Läuft das Mikrofon des Fragefelds, übernimmt «Hören» es, und umgekehrt. Eine Frage per Sprache überschreibt Getipptes nicht.
- Tests: `tests/sprachbefehle.test.js` (12). Im Chrome nachgemessen (Kreide und Klar, 1280 und 390 px; Bedienleiste bleibt gleich umbrochen). Kein neuer Task-Text, keine neuen Berechtigungen (Diktat war schon freigegeben).
- Unabhängiger Prüfer (Opus): 2 hohe Befunde (nach einem Neuaufbau hörte das Mikrofon weiter, Befehle gingen aber ins Fragefeld; die eigene Stimme konnte als Frage gelten und Claude-Aufrufe auslösen), 4 mittlere (Statuszeile überschwemmt, Neustart nach Ablehnung, «Hört zu» ohne Erlaubnis, Absturz bei «anders erklären» ohne Claude) und kleine (zwei Mikrofone, Fragefeld überschrieben, «ton an/aus», «what's», Name des Knopfs). Alle mit Tests behoben.

Veröffentlicht am 6.12.2026 (Version `1796581111-a3cf`).

## «Wo bin ich?»: Knopf wie die anderen (6.12.2026, PR 175)

Guy: zugeklappt passte «Wo bin ich?» nicht zum übrigen Aussehen (dunkler Kasten mit Dreieck auf der Tafel). Jetzt ist es zugeklappt ein Knopf wie «Vollbild» oder «Mehr» des jeweiligen Designs (Kreide, Schiefer, fleXunite: Rahmen; Klar hell und dunkel: Pille), ohne Dreieck; aufgeklappt bleibt die kleine Karte im Kasten. Nur `styles.css`. Im Chrome in allen fünf Designs nachgemessen. Veröffentlicht am 6.12.2026 (Version `1796580671-9ae7`).

## Ideen-Paket 4: Hineinzoomen, Regler-Spielwiese, Wissensposter, «Wo bin ich?» (6.12.2026, PR 173)

Paket 4 der 14 freigegebenen Ideen (Mockup https://claude.ai/artifact/272k1SZU7Bi9hKUCK7eQoV). Danach fehlen nur noch die Sprachbefehle (Idee 13).

- **Hineinzoomen (Idee 2, `src/zoom-in.js`):** Doppelklick auf einen Kasten der Tafel oder «Mehr zu …» → «Hineinschauen». Claude zeichnet das Innere des Kastens auf einer neuen Tafel (Entwurf wie eine Tafel-Antwort, Titel «Hineingeschaut: Schritt 1 › Host Pool»). Auf der hineingezoomten Tafel geht es tiefer (Weg wird länger); «Herauszoomen» oder Escape gehen zurück, «Als Abzweigung anhängen» behält die Tafel. Nicht auf Bildschritten und bei voller Lektion. Der zweite Klick eines Doppelklicks zählt für den Kasten nur, wenn sich die Tafel nach dem ersten Klick verschoben hat («Mehr zu …» rollt die Seite); sonst wirkt er normal.
- **Regler-Spielwiese (Idee 4, `src/playground.js`):** Menü «Mehr» → «Regler-Spielwiese». Claude schreibt einmal pro Lektion 1–3 Regler, 1–3 Ergebnisse (Formeln), bis 4 Hinweise und einen Merksatz; ohne Grössen im Thema wird das gemerkt («keine Grössen») und nicht nochmals gefragt. Gerechnet wird danach in der App mit einem eigenen kleinen Rechner (kein eval; nur min, max, ceil, floor, round, abs, Grundrechnen, Vergleiche, and/or). Steht im Reiter «Ausprobieren» auf allen Schritten. Gespeichert in den Extras (`play`, über den Fingerabdruck der Lektion), geht in die Sicherung. Verbrauchsanzeige: «Spielwiese».
- **Wissensposter (Idee 10, `src/poster.js`, `src/poster-view.js`):** Wandtafel → «Als Poster». Thema wählen (Hauptthema mit Unterthemen), alle Kästen der Lektionen auf einem Bild, gleiche zusammengefasst, Begriffe ohne Lektion gestrichelt. Klick auf einen Kasten öffnet die Lektion bei diesem Schritt, gestrichelt legt eine Lektion an. −/+ für die Grösse, «Als Bild herunterladen» (SVG, weisser Grund), Escape schliesst.
- **«Wo bin ich?» (Idee 14):** Kleines Poster des Themas oben rechts an der Tafel, der jetzige Schritt hell, darunter «Du bist hier: …». Steht oben rechts ein Kasten, rückt es nach unten; sind beide Ecken belegt oder wird gezeichnet, verschwindet es für diesen Schritt. Schmal unter der Tafel. Zuklappbar (gemerkt je Gerät); verborgen bei weniger als 3 Kästen und auf einer hineingezoomten Tafel. Ein Tab-Stopp, Pfeiltasten wechseln den Kasten.
- Tests: `tests/ideen-paket-4.test.js` (21 Tests). Im Chrome nachgemessen (Kreide und Klar, 1280 und 390 px; Doppelklick mit der Maus). Kein neuer Task-Text, keine neuen Berechtigungen.
- Unabhängiger Prüfer (Opus): 1 hoher Befund (die Formel `__proto__(…)` passierte die Prüfung und legte die Lektion beim Öffnen lahm), 6 mittlere (Doppelklick irgendwo nach einem Kastenklick löste einen Claude-Aufruf aus; Hineinzoomen auf einem Originalschritt im Entwurf beschriftete falsch; bis 24 Tab-Stopps in der kleinen Karte; die Karte verdeckte Kästen und Striche; Poster-Texte und Spielwiesen-Titel blieben auf Englisch deutsch) und 4 kleine (Startwert nicht auf einer Stufe, zweiter Aufruf nach einem Neuaufbau, Sprung in eine Abzweigung, hängende Lauscher). Alle mit Tests behoben, ausser einem bewusst nicht: beim Zusammenführen zweier Fenster kann eine Spielwiese einer älteren Fassung bleiben; sie wird dann beim nächsten Öffnen der Kachel neu geschrieben.

Veröffentlicht am 6.12.2026 (Version `1796579604-0403`).

## Ideen-Paket 3: Zeitregler, Selbst zeichnen, Aufräumen nach Nutzung (6.12.2026, PR 171)

Paket 3 der 14 freigegebenen Ideen (Mockup https://claude.ai/artifact/272k1SZU7Bi9hKUCK7eQoV).

- **Zeitregler (Idee 3, `src/flow-scrub.js`):** Hat ein Schritt einen Ablauf («flow»), steht unter der Tafel ein Regler mit ◀ ▶. Ziehen setzt den Punkt Station für Station, ohne Bewegung (auch in der ruhigen Darstellung), hält die Wiedergabe an, zeigt die ganze Tafel und darunter den Satz zur Station. Vorleseprogramme hören «Station N von M: …».
- **Selbst zeichnen (Idee 11, `src/ink-part.js`):** Kachel «Zeichnen» im Menü «Mehr». Werkzeuge Stift, Pfeil, Notiz (auch nur mit der Tastatur: Text, Enter), Radierer, «Letzten rückgängig», «Alles löschen», «Meine Striche zeigen», «Fertig» (oder Escape). Eigene Farbe je Design. Gespeichert je Lektion und Schritt in den Extras (`ink`, über den Fingerabdruck des Schritts; höchstens 120 Striche und Notizen je Schritt und 40 Schritte je Lektion, die zuletzt bearbeiteten bleiben); geht in die Sicherung. Nicht auf Bildschritten. Einstellung «Meine Striche zeigen» (`inkShow`).
- **Aufräumen nach Nutzung (Idee 12, `src/menu-tidy.js`):** Das Menü «Mehr» zählt je Gerät, welche Kacheln benutzt werden (`localStorage`), stellt häufige nach vorn und legt Kacheln, die seit 30 Tagen nicht benutzt wurden, unter «Seltener benutzt (N) anzeigen». Neue Kacheln zählen ab ihrem ersten Erscheinen. Einstellungen: Schalter «Menü «Mehr» nach Nutzung ordnen» (`menuTidy`) und «Zählung zurücksetzen».
- Technik: Bearbeiten der Bildpunkte nach `src/spot-edit.js` ausgelagert (`lesson-view.js` unter 480 Zeilen). Symbole für die Kacheln «Zeichnen» und «Übersetzen». Tests: `tests/ideen-paket-3.test.js`. Im Chrome nachgemessen (Kreide und Klar, 1280 und 390 px; Fokus und Zeichnen mit der Maus). Kein neuer Task-Text.
- Unabhängiger Prüfer (Opus): 1 hoher Befund (ein noch nicht gespeicherter Strich ging beim Wiederholen des Schritts verloren), 2 mittlere (Obergrenzen verwarfen still die neuesten Striche; Fokus fiel ins Leere, wenn der Zeitregler beim Schrittwechsel verschwand) und 4 kleine (englischer Vorlesetext, Tippen zählte als Strich, zweiter Finger und Abbruch auf dem iPad, Notizen für Vorleseprogramme verborgen, kein Löschen per Tastatur). Alle mit Tests behoben.

## Ideen-Paket 2: Anders erklären, Moment merken (6.12.2026, PR 169)

Paket 2 der 14 freigegebenen Ideen (Mockup https://claude.ai/artifact/272k1SZU7Bi9hKUCK7eQoV). Baut auf PR 166 auf.

- **Anders erklären (Idee 1, `src/explain-other.js`):** Knopf «Anders erklären» in der Bedienleiste mit «Mit Vergleich», «Einfacher», «Technischer». Claude zeichnet den Schritt auf einer neuen Tafel nochmals (ein Schritt, 2–4 Sätze). Mit Vergleich: Kästen als Alltagsding mit «= Fachbegriff», der letzte Satz sagt «Wo der Vergleich hinkt: …»; das Vorwissen (z. B. Citrix) darf den Vergleich liefern. Erscheint als Entwurf wie eine Tafel-Antwort: «Als Abzweigung anhängen» behält beide Bilder (z. B. 2a), «Zurück zum Original» verwirft. Bei einer Abzweigung wird ihr Schritt erklärt; nicht bei Bildschritten, offenem Entwurf oder voller Lektion (eigene Meldung).
- **Moment merken (Idee 7):** «☆ Merken» oder Taste **B** merkt den laufenden Satz (M bleibt «Stumm»). Gespeichert in den Extras der Lektion (`moments`, höchstens 60, gehen in die Sicherung). Wiedergefunden über den Fingerabdruck des Schritts und den Satz; fehlt einer, steht «Die Lektion wurde seither geändert».
- **Meine Momente (`src/moments-view.js`):** Bereich auf der Wandtafel, neueste zuerst (8, dann «Alle zeigen»), je mit kleiner Tafel. Klick öffnet die Lektion und spielt ab diesem Satz. «Entfernen». «Als Diashow abspielen»: Dialog, Satz gross und vorgelesen (im gewählten Tempo), blättert selbst weiter; Pfeiltasten, Escape; schliesst beim Wechsel der Ansicht.
- Tests: `tests/ideen-paket-2.test.js`. Im Chrome nachgemessen (Kreide und Klar, 1280 und 390 px). Kein neuer Task-Text.
- Unabhängiger Prüfer (Opus): 3 mittlere Befunde (Moment nach «Neu erzeugen» mit neuem Text auf falschem Satz, Diashow blieb beim Ansichtswechsel offen und hielt Tasten fest, Doku) und 12 kleine (u. a. Meldung bei voller Lektion, englischer Vergleichssatz, «schon gemerkt» beim Abgleich zweier Fenster, Fokus und Meldungen beim Entfernen, Sprechtempo, Lauscher), alle behoben.

## Ideen-Paket 1: Geschichte, Denkfehler, Rückblick, Cmd+K mit Aktionen (6.12.2026, PR 166)

Guy wollte neue Ideen für Lernen und Bedienung und hat alle 14 Vorschläge freigegeben (Mockup: https://claude.ai/artifact/272k1SZU7Bi9hKUCK7eQoV, vier Pakete). Paket 1:

- **Lektion als Geschichte (Idee 5):** Länge «Als Geschichte (5–8 Schritte)» (`story`) auf der Wandtafel und in den Einstellungen. Eine erfundene Person mit Vornamen und Rolle geht durch das Thema, jeder Schritt ist ein Kapitel; Fachbegriffe bleiben genau. Gilt auch für Aufträge an den Recherche-Task (`length: "story"`).
- **Typischer Denkfehler (Idee 6):** Neue Regel im Auftrag: Gibt es eine sichere, verbreitete falsche Vorstellung, zeigt ein Schritt (`myth: true`) zuerst das falsche Bild (Elemente mit `wrong: true`, Warnfarbe, Satz «Viele denken: …») und blendet mit «swap» zum richtigen um. Im Inhalt trägt der Schritt das Abzeichen «Denkfehler». `myth` gilt nur mit mindestens einem falschen Element. «Tafel aus dem Kopf aufbauen» zeigt die Warnfarbe nicht.
- **Rückblick beim Wiederöffnen (Idee 8, `src/recap.js`):** Ab 3 Tagen seit dem letzten Besuch einer angefangenen, nicht fertigen Lektion steht über der Tafel «Letztes Mal (vor N Tagen)» mit dem zuletzt gesehenen Schritt; die Tafel zeigt dahinter dessen Bild. «Weiter bei Schritt N», «Schritt N nochmals», «Schliessen» (oder Escape). Ersetzt das sofortige Abspielen beim Klick auf der Wandtafel; verschwindet, sobald es anders weitergeht. Kurz vorgelesen, wenn eine Stimme an ist. Bei einem Bildschritt über dem Bild, schmal über der Tafel. Einstellungen → «Stimme und Wiedergabe» → Schalter (Standard: ein).
- **Cmd+K mit Aktionen (Idee 9):** Die Schnellsuche findet auch Befehle, deren Knopf in der Ansicht gerade da ist (Wiedergabe, Vollbild, Vergleichen, Gesamtbild, Ablauf, Spickzettel, Am Stück anhören, Neu erzeugen, Modus, Anleitung, Ansichten), deutsch und englisch. Zuletzt steht «Neue Lektion zu «…»»: wechselt zur Wandtafel und trägt das Thema ein, erzeugt aber erst mit «Lektion erstellen».
- Technik: Gesamtbild nach `src/overview-part.js` ausgelagert (`lesson-view.js` unter 480 Zeilen). Task-Text geändert (Geschichte, Denkfehler). Tests: `tests/ideen-paket-1.test.js`. Im Chrome nachgemessen (Kreide und Klar, 1280 und 390 px).
- Unabhängiger Prüfer (Opus): 2 mittlere Befunde (Rückblick bei einem Bildschritt unsichtbar; Karte blieb beim Abspielen stehen) und 4 kleine (Warnfarbe in «Aufbauen» und über der Hervorhebung, Fokus nach der Schnellsuche, zwei gleich lautende englische Aktionen, Anführungszeichen englisch), alle mit Tests behoben.

## Englisch vollständig: Lektionen übersetzen (6.12.2026, PR 160)

Guy: «Englisch ist nicht komplett umgesetzt.» **Ursache:** Die Bedienoberfläche war fast vollständig übersetzt (geprüft im echten Chrome und mit einem Abgleich aller Texte im Code gegen `src/i18n-en.js`). Deutsch blieb, was als Inhalt gespeichert ist: bestehende Lektionen, gespeicherte Tipps und was der Sprache der Lektion folgt (Kartenseiten, Fragen der Lernhilfen). Die Sprache wirkte nur auf neue Lektionen, eine Übersetzung bestehender gab es nicht. Recherche-Task und Prompts arbeiteten schon in der gewählten Sprache.

- **Lektionen übersetzen** (Mockup von Guy freigegeben): Ist eine Lektion nicht in der Sprache neuer Lektionen, zeigt sie einen Hinweis «Auf Englisch übersetzen» / «Deutsch behalten» («behalten» merkt sich die Lektion in `settings.keepLang`). Im Menü «Mehr» unter «Ruft Claude auf» steht «Auf Englisch übersetzen» bzw. «Auf Deutsch übersetzen» immer. Einstellungen → Daten und Technik: «N Lektionen auf Englisch übersetzen», eine nach der anderen, solange das Fenster offen ist, mit «Anhalten»; am Limit hört es auf.
- Übersetzt werden nur Texte (`src/translate.js`): Titel, Sätze, Beschriftungen, Demos, Befehls-Notizen, Begriffe, Karten, Tipps, Probleme, Praxis, Anleitung, Bildmarkierungen. Es bleiben: Aufbau und Tafel-Kennungen, Befehle, Adressen, Quellen, «Echt ansehen», Änderungsgrund, Suchbegriffe, Bilder, Abzweigungen (Fragetext nur bei Abzweigungen ohne Kennung), Wortlaut veralteter Stellen («find», «now»), Zeilen in einer dritten Sprache. Ein Aufruf pro Lektion, lange Lektionen in Teilen; falsche Antworten ändern nichts.
- Fortschritt bleibt (gespeichert mit neuem `editedAt`, andere Fenster werten es als Bearbeitung). Kartenstände ziehen in einem Schreiben auf die neuen Schlüssel um (`store.moveCardStates`), ausgeblendete Karten ebenso. Nicht gespeichert wird, wenn die Lektion unterwegs geändert, gelöscht, in die Warteschlange gestellt wurde oder noch entsteht.
- Tipps «Das könntest du als Nächstes lernen» nur in der Sprache neuer Lektionen; erzeugte Tipps tragen ihre Sprache. Probehören der Claude-Stimme und die Ersatz-Lektion («konnte nicht dargestellt werden») in der Sprache.
- **Grenzen:** Verbindungen auf der Wandtafel und das Wiederfinden einer Unterlektion hängen am Titel; nach dem Übersetzen kann ein Klick auf einen Begriff eine neue Unterlektion erzeugen, statt die übersetzte zu finden. Gespeicherte Quiz- und Störfall-Lernhilfen bleiben in der alten Sprache, bis sie neu erzeugt werden. Protokolle (Ansicht, Stimme) bleiben deutsch.
- Unabhängiger Prüfer (Opus): 13 Befunde, alle behoben oder als Grenze dokumentiert.

## Prüfung 16 (3.12.2026, PR 102)

In Claude Code: drei unabhängige Prüfer (Daten, Abgleich und Sprache; Lernen, Üben und Barrierefreiheit; Stimme, Abzweigungen, Tafel und Kreide im echten Chrome, auch bei 390 px und mit 6-fach gedrosselter CPU), danach ein unabhängiger Nachprüfer über den ganzen Branch. Kein kritischer Befund. Alle Befunde sind behoben, jeder mit einem Test, der den Fehler zuerst zeigte (`tests/pruefung16.test.js`). Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Lektionen, Abzweigungen und Recherche**
- **«Als Abzweigung anhängen» scheiterte bei Lektionen des Recherche-Tasks immer** («inzwischen geändert»; Fehler aus Prüfung 15): Der Vergleich mit dem gespeicherten Stand rechnete mit einer anderen Form der Lektion. Jetzt zählen beide Formen. Gleiche Ursache: Ein gespeicherter Störfall kam bei solchen Lektionen nie in die Fünf-Minuten-Runde.
- «Neu erzeugen», «Gründlich recherchieren» und «Aktualisieren» behalten die Sprache der Lektion (vorher galt die Sprache für neue Lektionen; mit englischer Oberfläche wurde eine deutsche Lektion englisch).
- «Gründlich recherchieren» fehlt bei Lektionen mit eigenen Abzweigungen (wie bei eigenen Bildern und bei «Alle Lektionen erneuern»; der Task ersetzt die ganze Lektion). Wartet eine Recherche, lässt sich keine Antwort anhängen: «Für diese Lektion läuft eine Recherche, sie ersetzt die Lektion. Speichere die Antwort stattdessen als Notiz.»
- Erzählmodus: Die Pfeilspitze erscheint mit dem fertigen Strich (vorher stand sie allein da, während die Kreide anfuhr; im Chrome vorher 32 Bilder, jetzt 0). Ruhige Modi unverändert.

**Daten**
- Ein hängendes Speichern der Einstellungen blockierte jedes spätere (Zeitlimit 5 s je Speichern). Landet ein abgelaufenes Speichern später doch, gilt danach wieder der neuere Wert.
- Löschen einer Lektion: zuerst die wartenden Aufträge, dann die Lektion, danach der Rest. Vorher waren bei einem gescheiterten Löschen Notizen, eigene Karten und Fortschritt schon weg.
- Sperrliste: auch wikipedia.com, Nebenadressen von Reddit, Kopien im AMP-Cache von Google und unter google.…/amp/s/, Google Übersetzer (jede Länder-Domain).

**Barrierefreiheit**
- Fokus bleibt: Fünf-Minuten-Runde beim Öffnen («Runde starten») und nach «Zur Wandtafel» («5-Minuten-Runde»); «N Lektionen zeigen» in «Heute», wenn die Wandtafel neu zeichnet (auch mit englischer Oberfläche); ein Reiter («Befehle»), der beim Schrittwechsel gesperrt wird; Schliessen eines Hinweisbands.
- Vorleseprogramme: Lektionsinhalte in Üben, Notizen, Karteikarten, Runde und gemischter Wiederholung tragen die Sprache ihrer Lektion (eine englische Lektion wurde bei deutscher Oberfläche deutsch vorgelesen). Karteikarten sagen Umdrehen und Weiterblättern in einer unsichtbaren Statuszeile an, wenn der Fokus auf der Karte bleibt. «Weg zeigen» meldet von Anfang an, dass es aufklappt. Jede Tafel hat ihre eigene Kennung der Pfeilspitze (vorher doppelte ids).

**Stimme**
- Probehören, das die Plattform ablehnt, zeigt den Hinweis fürs Probehören (vorher den einer Lektion: «läuft ohne Ton weiter»). Der Stimmen-Hinweis verschwindet beim Wechsel der Ansicht.

**Nachprüfung (unabhängig):** behoben: Fokus nach der Runde und auf «N Lektionen zeigen» wirkte im Browser nicht bzw. nicht auf Englisch (die jsdom-Tests waren grün; im Chrome nachgemessen); spät landendes Speichern; Sprache von Inhalten anderer Lektionen; Rat beim Sperren des Anhängens; doppelte Ansagen; Aufträge beim Löschen; weitere Lücken der Sperrliste.

**Gemessen im Chrome:** ruhige Modi ohne jede laufende Animation (1200 und 390 px); Kreide bei 390 px immer im Rahmen, auch mit 6-fach gedrosselter CPU (grösster Rollschritt 45 px); «Ablauf abspielen» 0 Bilder ausserhalb.

**Nur gemeldet:** Am Schrittende liegt der Ablauf-Punkt bei 390 px während 8–15 Bildern ausserhalb, bis der Rahmen ihn eingeholt hat (Regel «kein Sprung», höchstens 40 px je Bild).

**Tests:** 1826 grün, zwei volle Läufe hintereinander.

## Eigene Unterlagen mit der Recherche prüfen (3.12.2026, PR 104)

Umgesetzt von Claude Code nach `docs/superpowers/specs/2026-12-03-recherche-unterlagen-design.md` und dem Mockup Variante B (`docs/mockups/recherche-unterlagen/`). Plan: `docs/superpowers/plans/2026-12-03-recherche-unterlagen.md`. Bedienung: «Stand und Bedienung», Abschnitt «Eigene Unterlage mit der Recherche prüfen».

- **Knopf:** Lektionen aus einer eigenen Unterlage (Text oder PDF, ohne eigene Bilder und Abzweigungen) haben «Gründlich recherchieren», nach einer Prüfung «Aktualisieren». Ein Klick öffnet den Dialog «Unterlage mit Recherche prüfen» (Das bleibt / Das kommt dazu / Das geht ins Web: nur diese Suchbegriffe).
- **Suchbegriffe:** Claude schlägt sie vor (Modell «quick»), Guy bestätigt, entfernt oder ergänzt (höchstens 8, je 60 Zeichen). Die App lehnt Adressen, E-Mail-Adressen, IP-Adressen, Rechner- und Domänennamen (auch gross geschrieben), Pfade und reine Zahlen ab; Vollbreite wird zu gewöhnlichen Zeichen, unsichtbare Zeichen fallen weg. Versionsnummern und Produktnamen wie «Node.js», «ASP.NET», «.NET 8» bleiben erlaubt.
- **Auftrag `verify`:** enthält nur `lessonId`, `terms`, `language`, `mode` und `first` (kein Titel, kein Text). Der Task sucht nur mit den Begriffen, liest die Lektion nur zum Vergleich und schreibt `result` in den Warteschlangen-Eintrag; die App prüft es (`cleanOutdated`: Schritt vorhanden, Wortlaut steht im Schritt, Hinweis vorhanden, Quelle aus dem Ergebnis und vertrauenswürdig, höchstens 12) und legt `outdated`, `verifiedAt`, `verifyTerms` sowie Probleme, Praxis und Quellen an die Lektion. Schritte, Stand und Fortschritt bleiben.
- **Anzeige (Variante B):** Abzeichen «Eigene Unterlage · geprüft am …», im Kopf «N Stellen veraltet» mit Sprung je Stelle bzw. «Keine veraltete Stelle gefunden», «veraltet» in der Schrittliste, Kasten «Seit deiner Unterlage geändert» unter der Tafel mit «Hinweis ausblenden», gestrichelter Rahmen und «heute: …» an der Tafel, Unterstreichung und «veraltet» im Text (nicht vorgelesen, nicht Teil der Wörter im Erzählmodus). Die Satz-Notiz im ruhigen Modus weicht der Kreide-Notiz aus. Spickzettel: «Seit der Unterlage geändert». Wandtafel: gelber Rahmen, «N veraltet» unter dem Blatt-Symbol; Legende und Liste zählen die geprüfte Unterlage als «Recherchiert».
- **Daten:** Veraltete Stellen wandern beim Anhängen einer Abzweigung oder eines Bildschritts mit ihrem Schritt; auch während eines offenen Entwurfs stehen sie am richtigen Schritt. Eigene Änderungen behalten ein inzwischen übernommenes Prüfergebnis. Ausblenden gilt im Abgleich nicht als neue Prüfung; eine Neuprüfung am selben Tag meldet sich. Sicherung: erledigte `verify`-Aufträge mit Ergebnis gehen mit.
- **Gescheiterte Prüfung:** «Nochmals versuchen» öffnet den Dialog mit den Begriffen des gescheiterten Auftrags; der neue Auftrag ersetzt ihn.
- **Task-Text:** neuer Absatz `"verify"` in `task/build-prompt.js` / `task/queue-prompt.md`. Der geplante Task braucht diesen Text (beim Veröffentlichen, siehe Übergabe).
- **Grenze der Vertraulichkeit:** Anweisung im Task-Text plus Begriffsprüfung in der App; keine technische Sperre (der Task kann die Lektion lesen).
- **Gemessen im Chrome:** alle fünf Designs bei 1200 px und 390 px (ruhig, «Bewegung reduzieren»): alle neuen Texte mit Kontrast ≥ 4.5:1, keine Animation und kein Übergang, kein waagrechtes Rollen, Kreide-Notiz innerhalb der Tafel, Fokus nach Ausblenden (Schritttitel), Einblenden (Knopf im Kopf), Dialog (Titel) und Escape (Knopf). Behoben nach der Messung: «veraltet» auf dem aktiven Schritt (1.2:1), «N veraltet» überlappte den Titel auf der Karte, Satz-Notiz verdeckte «heute: …».
- **Prüfung:** unabhängiger Prüfer (10 Befunde, alle mit Test behoben, `tests/verify-pruefung.test.js`), zwei Nachprüfungen (5 und 3 weitere Befunde, behoben). Tests: `tests/verify*.test.js`.
- **Tests:** 1879 grün, zwei volle Läufe; Lint sauber; `src/app.js` 449 Zeilen.

## Abzeichen im Kopf einer geprüften Unterlage (3.12.2026, PR 107)

- **Fehlerbild (Guy):** «Keine veraltete Stelle gefunden» stand in einem dicken, eckigen, weiss gestrichelten Kasten und passte nicht zu den übrigen Abzeichen.
- **Ursache:** Die Elemente stehen in `.outdated-wrap` (`display: contents`); die Abzeichen-Regeln galten nur für direkte Kinder von `.lesson-info`. Übrig blieb `#outdated-none { border-style: dashed }` mit dem Standardrand des Browsers. Dieselbe Ursache traf «N Stellen veraltet» (eckiger Kasten um die ganze Liste) und bei schmalen Fenstern `.lesson-info > * { flex: none }`: Das Abzeichen brach Wort für Wort um, der Kopf war bei 390 px 449 px hoch.
- **Jetzt:** «✓ Keine veraltete Stelle gefunden» wie die übrigen Abzeichen (13 px, `var(--chalk-dim)`, 1 px durchgezogen, rund); das Häkchen ist für Vorleseprogramme verborgen. «N Stellen veraltet» ist ein gestricheltes Abzeichen in Warnfarbe (Mockup Variante B), offen wie die anderen Aufklapper im Kopf. Texte und Englisch unverändert.
- **Gemessen im Chrome:** alle fünf Designs, 1200 und 390 px: Höhe 27 px wie «Stand», gleiche Mitte, Kontrast ≥ 5.48:1, keine Bewegung, kein waagrechtes Rollen; Screenshots vorher/nachher verglichen.
- **Tests:** `tests/kopf-abzeichen.test.js` (berechnet die Kaskade aus `styles.css` in der Test-DOM); 1883 grün, zwei volle Läufe; Lint sauber.

## Eigene Unterlagen mit Bildern und Abzweigungen prüfen (3.12.2026, PR 110)

- **Anlass (Guy):** «Microsoft Defender XDR im Überblick» (eigene Unterlage mit einem Bildschritt) hatte keinen Knopf «Gründlich recherchieren». `canVerify` schloss jede Unterlage mit eigenem Bild oder Abzweigung aus, obwohl die Prüfung die Lektion nie ersetzt.
- **Jetzt:** Eine Lektion mit `sourceType: "document"` zeigt «Gründlich recherchieren» bzw. «Aktualisieren», sobald mindestens ein *prüfbarer* Schritt (ohne `image`, ohne `branch`) gesprochenen Text hat. Ohne prüfbaren Schritt bleibt der Knopf weg. Gilt auch für Lektionen aus Screenshots (sie sind ebenfalls eigene Unterlagen).
- Geprüft werden nur prüfbare Schritte: `cleanOutdated` verwirft Einträge auf Bildschritte und Abzweigungen; die Vorschläge für Suchbegriffe kommen nur aus prüfbaren Schritten.
- **Schrittnummer:** `"step"` im Ergebnis ist der Index in `steps` ab 1, Bild- und Abzweigungsschritte mitgezählt. Die Anzeige bleibt bei der Nummer wie im Inhalt («Schritt 3», «2a»).
- **Task-Text** (Absatz `"verify"`): prüft nur Schritte ohne `"image"` und ohne `"branch"` und legt die Schrittnummer so fest. Der geplante Task braucht den neuen Text.
- Erledigt damit der offene Punkt aus PR 104: Nach dem Anhängen einer Abzweigung bleibt «Aktualisieren» sichtbar.
- Themen-Lektionen und Websites unverändert (dort ersetzt die Recherche die Lektion).
- **Befund des Prüfers (behoben, mit Test):** Kam das Ergebnis während eines offenen Entwurfs (Frage noch nicht angehängt), stellte «Verwerfen» die Fassung ohne Ergebnis wieder her; der Knopf hiess wieder «Gründlich recherchieren». `src/sync.js` übernimmt das Ergebnis jetzt auch in die ursprüngliche Fassung. Nachprüfung ohne Befund.
- **Tests:** `tests/verify-bilder.test.js` und «P108» in `tests/verify-pruefung.test.js`; angepasst `tests/verify.test.js`, `tests/verify-app.test.js`, `tests/app.test.js` (Screenshot-Lektion zeigt den Knopf). 1895 grün, zwei volle Läufe; Lint sauber.

## Beschriftung von Rahmen auf der Tafel (3.12.2026, PR 114)

- **Anlass (Guy):** Die Beschriftung eines gestrichelten Rahmens («Header») stand oben in der Mitte und wurde vom Kasten «x-api-key» verdeckt; die Rahmenlinie lag genau auf dem Kasten. Design: `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-design.md` (Variante A mit Rückfall B), Plan: `docs/superpowers/plans/2026-12-03-rahmen-beschriftung.md`.
- **Jetzt** (in `layoutScene`, `src/scene.js`, für alle bestehenden Lektionen):
  - Ein Rahmen liegt 8 px ausserhalb seiner Zellen; Kästen behalten ihr Rechteck.
  - **A:** Die Beschriftung steht linksbündig in der breitesten freien Lücke oben im Rahmen, 16 px vom linken Ende der Lücke. Hindernisse sind Kästen, Symbole und Texte im Band oben (30 px); bei gleich breiten Lücken gewinnt die linke.
  - **B:** Passt sie nirgends (auch nicht verkleinert bis zur Mindestgrösse), steht sie oben links; Elemente der obersten Reihe rücken 26 px tiefer und werden 26 px niedriger. Pfeile, Zeiger, Ablauf, Erzählmodus, Markierungen der Unterlagen-Prüfung, Spickzettel und Gesamtbild nutzen dieselben Rechtecke. Erst hier wird eine zu lange Beschriftung mit «…» gekürzt; der ganze Text steht im Tooltip.
  - Erzählmodus: Das gesprochene Wort landet bei der Beschriftung des Rahmens.
- **Beim Bau festgelegt** (vom Design offen gelassen): Grundlinie 28 px unter der Zelloberkante. Platz der Beschriftung = Lücke minus 32 (16 px links, 16 px Abstand rechts; in B genau «Rahmenbreite minus 32»). Verschachtelte Rahmen: innere zuerst, ihre Beschriftung ist ein Hindernis für die äussere. Ein Element rückt höchstens einmal. Rahmen ohne Beschriftung verschieben nichts. Was von oberhalb in den Rahmen ragt, rückt nicht und bleibt Hindernis; die Beschriftung nimmt in B dann den ersten freien Abschnitt von links.
- **Gemessen im Chrome:** alle fünf Designs, 1200 und 390 px, ruhige Modi; vier Tafeln (Mockup-Beispiel, oberste Reihe voll, verschachtelt, schmaler Rahmen mit Kürzung). Neu: keine Beschriftung überlappt ein Element oder eine andere Beschriftung, keine Rahmenlinie liegt auf einem Kasten, kein waagrechtes Rollen (vorher 50 Verstösse). Keine neue Bewegung.
- **Unabhängiger Prüfer (Opus):** 3 Befunde, behoben mit Test (Rahmen ohne Beschriftung schob Kästen; verschachtelt landete die äussere Beschriftung in B am rechten Rand mit «G…»; ein von oben hereinragender Kasten verdeckte die Beschriftung trotz B).
- **Grenze (Nachprüfung):** Überdeckt ein Kasten, der von oben hereinragt, die ganze Breite des Rahmens, gibt es oben im Rahmen keine freie Stelle; die Beschriftung steht dann oben links auf dem Kasten. Solche Tafeln verbietet schon die Regel «Kästen überlappen sich nicht» im Prompt.
- **Tests:** `tests/scene-rahmen.test.js`; 1909 grün, zwei volle Läufe; Lint sauber.

## Rahmen, Teil 2, und Pfeile unter Text (3.12.2026, PR 117)

- **Anlass (Guy):** offene Punkte aus PR 114 und das Fehlerbild `docs/mockups/rahmen-beschriftung/fehler-pfeil-ueber-text.png` (Pfeillinie durch die Beschriftung «Incidents»). Design: `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-2-design.md`, Plan: `docs/superpowers/plans/2026-12-03-rahmen-beschriftung-2.md`. Die kleine gekürzte Beschriftung in B bleibt (Entscheid Guy).
- **Verschachtelte Rahmen** (`layoutScene`, `src/scene.js`):
  - Ein innerer Rahmen ist für die äussere Beschriftung ein Hindernis über seine ganze Breite. Die äussere Beschriftung steht nie mehr in einem inneren Rahmen.
  - Ohne Lücke gilt B: Der innere Rahmen rückt samt Inhalt nach unten und wird niedriger. Danach setzt er seine eigene Beschriftung in seinem verschobenen Band (A oder selbst B).
  - Linien: Teilt ein innerer Rahmen eine Kante mit seinem äusseren, liegt seine Linie dort 6 px weiter innen (äusserer 8 px, innerer 2 px ausserhalb der Kästen). Bei zwei inneren Ebenen an derselben Kante sind es je 3 px. Der Abstand gilt je Kette gemeinsamer Kanten, nicht für die ganze Tafel.
  - Die Beschriftung eines Rahmens steht immer 24 px unter seiner eigenen Linie.
- **Teilweise im Rahmen:** In B rücken nur Elemente, die waagrecht ganz im Rahmen liegen. Was hinausragt, bleibt stehen und ist Hindernis; die Beschriftung nimmt dann den ersten freien Abschnitt von links.
- **Pfeile unter Text:**
  - Im SVG liegen zuerst alle Pfeillinien, dann Rahmen, Kästen und Symbole mit ihren Texten, zuoberst die Pfeilbeschriftungen. Pfeile liegen, wo sie waren.
  - Jeder Text der Tafel hat einen Halo (`text.halo`: Rand von 4 px unter der Schrift, `paint-order: stroke`) in der Farbe der Fläche dahinter: Tafel, Füllung des Kastens, getönte Zustände; im Vollbild die Seite (auch bei Mini-Tafeln). Das gilt auch für die Unterzeile aus Animationen und die Notizen des Störfalls.
  - Im Druck ist der Halo weiss.
  - Die Pfeilbeschriftung bildet eine eigene Ebene (`g.el-arrow-label`, `data-of`). Sie übernimmt die Klassen des Pfeils, darum bleiben Aufdecken, Zeichnen, Hervorheben und Ausblenden unverändert. Fahren und Klicken über sie finden den Pfeil (`elIdOf`).
  - Erzählmodus und Reihenfolge des Aufdeckens sind unverändert. Keine neue Bewegung.
- **Beim Bau festgelegt:**
  - Verschachtelt heisst: Die Zellen liegen ganz in denen des äusseren Rahmens. Bei gleichen Zellen ist der spätere in der Szene innen.
  - Rahmen werden von aussen nach innen gesetzt.
  - Ein innerer Rahmen rückt in B so weit, dass seine Linie mindestens 8 px unter der äusseren Grundlinie liegt. Kästen stehen 10 px unter der Grundlinie, auch im inneren B; dort rücken sie darum 32 statt 26 px.
  - Eine Beschriftung über der Linie eines inneren Rahmens ist für ihn kein Hindernis.
- **Gemessen im Chrome** (fünf Designs, 1200 und 390 px, ruhig; Erzählmodus mit Bewegung; Spickzettel-Druck; Vollbild):
  - Tafeln: Fehlerbild, verschachtelt A, verschachtelt B, teilweise im Rahmen, drei Ebenen.
  - Keine Beschriftung überlappt ein Element. Keine Pfeillinie läuft durch Text ohne Halo darüber. Keine Rahmenlinie liegt auf einem Kasten im Rahmen oder auf einer anderen Rahmenlinie. Keine Animation in ruhigen Modi.
  - Vorher (main) 41 Verstösse, jetzt 0. Halo = Fläche in allen Designs, auch im Vollbild.
  - Ausnahme: Ein Kasten, der den Rahmen bewusst quert, wird von dessen Linie geschnitten (wie bisher).
- **Unabhängiger Prüfer (Opus):** Befunde behoben, je mit Test:
  - Abstand der Linien galt für die ganze Tafel.
  - Innere Linie lag bei 3 px Abstand zu nah an der äusseren Beschriftung.
  - Halo im Vollbild falsch.
  - Getönter Halo bei Symbolen, Texten und Pfeilen.
  - Unterzeile aus Animationen und Notizen des Störfalls ohne Halo.
  - Fahren über eine Pfeilbeschriftung hob nichts mehr hervor.
  - Vorher selbst gefunden (Chrome): Beschriftung innerer Rahmen ragte über die Linie; Pfeilbeschriftung unter gefüllten Kästen.
  - Offene Punkte für Guy: siehe Übergabe.
  - Nachprüfung (unabhängig): getönter Halo mischte mit der Kastenfüllung statt mit der Tafel; Mini-Tafeln im Vollbild mit Tafelfarbe statt Seite. Behoben mit Test.
- **Tests:** `tests/scene-rahmen-2.test.js`, dazu `tests/scene-rahmen.test.js`, `tests/anim.test.js`, `tests/entdecken-tafel.test.js`; 1927 grün, zwei volle Läufe; Lint sauber.

## Rahmen, Teil 3: Reiter und Pfeilbeschriftung (3.12.2026, PR 120)

- **Anlass (Guy):** offene Punkte aus PR 117 («Doppeltes B macht Kästen niedrig», «Pfeilbeschriftung auf Kästen»). Design: `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-3-design.md`, Plan: `docs/superpowers/plans/2026-12-03-rahmen-beschriftung-3.md`. «Pfeile hinter gefüllten Kästen» bleibt (Entscheid Guy).
- **Reiter** (`placeTitles`, `src/scene.js`):
  - Findet ein innerer Rahmen keine Lücke, steht seine Beschriftung auf seiner eigenen oberen Linie (Variante «T»). Sie ist linksbündig 16 px vom linken Rand und senkrecht zentriert. Die gestrichelte Linie ist hinter dem Text durch einen Halo von 8 px unterbrochen.
  - Es gibt keine zweite Titelzeile mehr. Zu lang: gekürzt mit «…», ganzer Text im Tooltip. Der äusserste Rahmen behält A mit Rückfall B.
- **Pfeilbeschriftung** (`layoutScene`):
  - Sie steht mittig auf dem Pfeil, wenn sie dort nichts berührt.
  - Sonst bei waagrechten Pfeilen über den Kästen (Unterkante 8 px über dem höheren), sonst darunter.
  - Bei senkrechten Pfeilen rechts der Linie und der beiden Kästen, sonst links davon.
  - Nie auf einem Kasten, Symbol, Text, einer Rahmen- oder Pfeilbeschriftung, nie über den Rand der Tafel.
  - Die Notiz im ruhigen Erzählmodus weicht ihr an der neuen Stelle aus.
- **Beim Bau festgelegt:**
  - **Platz für den Reiter:** Er überlappt nichts. Liegt über ihm eine Beschriftung (oder auf gleicher Höhe, kreuzende Rahmen) oder die Linie des Eltern-Rahmens, rückt seine Linie darunter. Was im Rahmen oben beginnt, rückt unter den Reiter, in einem Zug (wie im Mockup).
  - **Masse:** Geschätzte Flächen nach Messung im Chrome: Reiter Linie ± 12, Pfeilbeschriftung Grundlinie − 18 bis + 6.
  - **Richtung eines Pfeils** wie bei den Endpunkten aus den Mittelpunkten der Kästen.
  - **Symbol niedriger Kästen:** Es ist 30 px gross. Passt es nicht in den Kasten, wird es kleiner, unter 16 px entfällt es; vorher ragte es hinaus. Die Unterzeile aus Animationen rechnet mit der wirklichen Grösse.
- **Gemessen im Chrome:**
  - Umfang: fünf Designs, 1200 und 390 px, ruhig; Erzählmodus mit Bewegung; Spickzettel-Druck. Tafeln aus PR 117 und neu: doppeltes B, drei Ebenen, nahe Kästen waagrecht und senkrecht, dazu eine Grenz-Tafel mit dicht gepackten Reihen.
  - Ergebnis: Keine Beschriftung überlappt ein Element, ausser in der Grenz-Tafel (siehe Übergabe). Vorher (main) 45 Verstösse.
  - Kästen der obersten Reihe: doppelter Fall 56 px (vorher 48), drei Ebenen 30 px (vorher 16).
  - Keine Animation in ruhigen Modi.
- **Unabhängiger Prüfer (Opus):** Befunde behoben, je mit Test:
  - Der Reiter überlappte die Beschriftung eines kreuzenden Rahmens.
  - Die Notiz im ruhigen Modus kannte die neue Stelle der Pfeilbeschriftung nicht.
  - Diagonale Pfeile galten als senkrecht.
  - Die Zustands-Unterzeile rechnete mit einem 30-px-Symbol.
  - Vorher selbst gefunden (Chrome): Das Symbol niedriger Kästen ragte über den Kasten; die geschätzte Höhe der Pfeilbeschriftung war zu knapp.
  - Offene Punkte für Guy: siehe Übergabe.
- **Tests:** `tests/scene-rahmen-3.test.js`; angepasst `tests/scene-rahmen.test.js` und `tests/scene-rahmen-2.test.js` (doppeltes B wird Reiter).

## Recherche-Task sparsamer (4.12.2026, PR 123)

Design: `docs/superpowers/specs/2026-12-04-task-sparsamer-design.md`, Plan: `docs/superpowers/plans/2026-12-04-task-sparsamer.md`. Ziel: weniger Nutzung pro Auftrag, Lektionen gleich gut oder besser. Opus 5.5, Quellenregeln, Vertraulichkeit und Lektionsformat bleiben.

- **Ein Auftrag pro Lauf** (ersetzt «alles in einem Lauf» vom 30.11.2026): Der Task bearbeitet genau einen Auftrag und beendet sich. Reihenfolge: zuerst ein Auftrag mit Vorrang (`first`, der jüngste), sonst der älteste. Vorrang gilt neu für alle Arten; «Website und PDF zuletzt» entfällt (es gibt keinen zweiten Auftrag im selben Lauf, den fremde Inhalte beeinflussen könnten). Verlorener oder mehrfach abgebrochener Eintrag: nächster, höchstens drei.
- **Schlankes Protokoll:** Uhrzeit und Warteschlange je einmal lesen, in einem Schreiben reservieren, einmal zurücklesen, vor dem ersten Schreiben des Ergebnisses einmal Eigentum und Lektion prüfen (gelöscht? eigene Bilder?), danach ohne Nachlesen schreiben. `check`/`verify`: Ergebnis und «erledigt» in einem Schreiben. Uhrzeit zu Beginn und vor `finishedAt`.
- **Recherche mit Budget:** erst planen (Kern, aktuelle Probleme, Voraussetzungen, häufige Fehler, Umbenennungen), zuerst beim Hersteller; gezielte Fragen an das Abruf-Werkzeug, keine Seite zweimal. Richtwerte: normal/auto 6 Suchen und 5 Seiten, lang 10/8, Prüfen 4/3, Videos zusätzlich 1/2. «Qualität geht vor»: fehlt ein Beleg für eine Kernaussage, «Aktuelle Probleme» oder die Mindestzahl in «In der Praxis», bis zum Anderthalbfachen; danach «ohne Beleg keine Aussage». Aufhören, sobald alles belegt ist.
- **App, «Jetzt abarbeiten»:** startet Lauf um Lauf. Der nächste Lauf startet, wenn 20 Sekunden lang nichts «in Arbeit» ist, sich nichts ändert und der letzte Lauf einen Auftrag erledigt hat (vorher 3 Minuten). Nie zwei gleichzeitig aus einem Fenster. Höchstens so viele Starts wie beim Klick offene Aufträge plus 3, höchstens 40 (vorher 10). Stillstand beendet mit Meldung wie bisher. Folgestarts übergehen die 2-Minuten-Sperre des Sofortstarts (das Abarbeiten hat das Ende des Laufs selbst gesehen).
- **Gezielte Starts setzen Vorrang:** auch «Nur Probleme und Praxis prüfen» bei Website-Lektionen und neue Aufträge aus Website oder PDF.
- **«Alle Lektionen erneuern → Über die Warteschlange»** startet das Abarbeiten (Lauf um Lauf) statt eines einzelnen Laufs; die Rückfrage sagt das.
- **Texte:** «Arbeitet ab: Auftrag 2 von 5. Lass dieses Fenster offen, bis alles erledigt ist.», «Abarbeiten angehalten. Der Auftrag, der gerade läuft, wird noch fertig; die übrigen warten.»; Einstellungen → «Recherche-Task» → «Automatisch»: «Jeder geplante Lauf erledigt einen Auftrag; die übrigen warten auf den nächsten Lauf oder auf «Jetzt abarbeiten».» Alle auch englisch.
- **Unabhängiger Prüfer (Opus), alle Befunde mit Test behoben:**
  - Zwei Läufe aus einem Fenster waren möglich: Der Folgestart übergeht die Sperrzeit nur noch, wenn der eigene Lauf sichtbar gearbeitet hat und seither kein anderer Start kam (z. B. «Gründlich recherchieren»); sonst wiederholt das Abarbeiten den Start nach der Sperrzeit. Ohne sichtbares «in Arbeit» wartet es 90 statt 20 Sekunden (Lücke nach «Mehrfach abgebrochen»).
  - Drei gezielte Starts kurz nacheinander ergaben nur zwei Läufe: Jeder bekommt jetzt seinen eigenen Folgelauf («Dein Auftrag kommt danach in einem eigenen Lauf an die Reihe.»).
  - Task-Text: vor dem Reservieren den Eintrag nochmals lesen (kein Überschreiben eines eben erledigten oder fremd reservierten Eintrags); bei `verify` enthalten auch Fragen an das Abruf-Werkzeug nur Suchbegriffe; Fragen an das Abruf-Werkzeug fragen immer nach dem Datum; bei `url` die ganze Seite; bei `check`/`verify` vor dem Schreiben nur «gelöscht?» prüfen.
- **Task-Text:** `task/queue-prompt.md` neu erzeugt (36 817 statt 36 823 Zeichen; trotz der neuen Budget-Regeln nicht länger). Die Einsparung kommt vor allem aus einem Auftrag pro Lauf und weniger Lese-Aufrufen. Der geplante Task braucht den neuen Text (siehe Übergabe, «Zu veröffentlichen»).
- **Tests:** `tests/task-sparsamer.test.js`; `tests/queue-drain.test.js` neu gefasst; angepasst, wo sie die alte Mehrfach-Lauf-Regel festhielten: `tests/ein-lauf.test.js`, `tests/pruefung5.test.js`, `tests/pruefung7-daten.test.js`, `tests/pruefung8.test.js`, `tests/pruefung10a.test.js`, `tests/verify-store.test.js`, `tests/check.test.js`, `tests/renew-all.test.js`, `tests/app.test.js`, `tests/queue-run.test.js`.
- **Abnahme (4.12.2026, im Chat):** Vergleich alt gegen neu mit «Azure Virtual Desktop Scaling Plan» (normal) und «FSLogix Profile Container» (lang), blind geprüft (Opus). Alle Lektionen gültig, Quellen nur vom Hersteller, keine falsche Aussage in den Stichproben. AVD neu mit 2 belegten aktuellen Problemen statt 0; FSLogix neu mit 8 statt 13 Quellen (Budget «lang»), sonst gleich. Laufzeit AVD 5:16 → 4:15, FSLogix 5:53 → 6:03. **Entscheid Guy:** neuer Task-Text bleibt; weniger Quellen durch das Budget sind kein Abfallen, solange alles belegt ist. Veröffentlicht als Version `1796391607-6830`.

## Erneuern sparsamer und Verbrauchsanzeige (4.12.2026, PR 126)

Design: `docs/superpowers/specs/2026-12-04-erneuern-sparsamer-design.md`, Plan: `docs/superpowers/plans/2026-12-04-erneuern-sparsamer.md`. Skizzen von Guy freigegeben (4.12.2026). Ziel: bestehende, belegte Lektionen nur neu schreiben, wenn sich etwas geändert hat, und sehen, was wie viel braucht. Kein Qualitätsverlust, Opus 5.5 bleibt.

- **Änderungsprüfung beim Aktualisieren:** «Aktualisieren» bei einer belegten Lektion (recherchiert, nicht «nicht belegt», Quelle vom Hersteller oder aus der Wissenschaft) legt `refresh` mit `"ifChanged": true` an. Der Task ruft höchstens 5 gespeicherte Hersteller- oder Wissenschaftsquellen erneut ab und sucht höchstens 2-mal nach Neuem seit dem Stand. «Unverändert» nur, wenn alles zutrifft (Quellen erreichbar und am selben Ort, kein Widerspruch, keine Umbenennung, Abkündigung oder geänderte Voraussetzung, mindestens eine Hersteller- oder Wissenschaftsquelle gelesen); im Zweifel «geändert». Unverändert: keine Lektion, nur ein Ergebnis im Auftrag (wie «Nur Probleme und Praxis prüfen»); die App übernimmt «Aktuelle Probleme», «In der Praxis» und die Prüf-Quellen und setzt «geprüft am». Geändert: ganz neu wie bisher.
- **Lektion:** Im Kopf «Stand 12.11.2026 · geprüft am 04.12.2026, unverändert». Direkt nach der Prüfung «Geprüft: Die Quellen sagen dasselbe wie am 12.11.2026. Die Lektion bleibt.» mit «Trotzdem neu schreiben» (ganz neu, ohne Prüfung); erscheint auch, wenn die Lektion gerade abspielt oder eine Eingabe offen ist.
- **«Alle Lektionen erneuern» → «Wozu?»:** «Auf Stand bringen» (Standard) prüft nur belegte Lektionen und überspringt kürzlich geprüfte (Cloud-Themen 30 Tage, sonst 180), mit Zahlen und «Auch kürzlich geprüfte prüfen»; «Neu schreiben» sind die bisherigen zwei Wege.
- **Verbrauchsanzeige:** Einstellungen → «Daten und Technik» → «Verbrauch dieser App»: Aufrufe und Zeichen je Funktion, ca. Tokens (geschätzt), 7 oder 30 Tage, Recherche-Task mit Aufträgen, «unverändert» und Dauer. Nur Summen auf dem Gerät, keine Inhalte.
- **Darstellung im echten Chrome nachgemessen:** alle fünf Designs, 1200 und 390 px: kein Überlauf der Seite, Kontrast mindestens 5,9:1, keine Bewegung; die Tabelle erscheint im Baum der Barrierefreiheit als Tabelle; bei 390 px ohne «gesendet» und «empfangen».
- **Unabhängiger Prüfer (Opus), alle Befunde mit Test behoben:**
  - «Unverändert» nimmt die App nur noch an, wenn der Auftrag `ifChanged` hatte, die Lektion belegt ist und eine ihrer eigenen Hersteller- oder Wissenschaftsquellen in diesem Lauf gelesen wurde (vorher genügte irgendeine Hersteller-Seite, auch bei einer Lektion nur mit Fachblog-Quellen).
  - Task-Text strenger: geprüft werden die Quellen der Schritte (ohne Prüf-Quellen), bei mehr als 5 die ersten 5; ein gescheiterter Abruf heisst «nicht erreichbar» (also «geändert»); mindestens eine Suche.
  - Nichts geht verloren: Bei «unverändert» weicht keine Quelle der Schritte (auch nicht bei 30 Quellen); Voraussetzungen und häufige Fehler werden erst ab 2 belegten Einträgen ersetzt; ohne neue Probleme bleiben die bisherigen.
  - «Trotzdem neu schreiben» erscheint auch, wenn die Lektion am Tag der Prüfung geöffnet wird (das Ergebnis kam bei geschlossener Lektion oder über «Auf Stand bringen»); wartet schon ein Auftrag, sagt der Knopf das.
  - Nachprüfung (unabhängig): Adressen werden vereinheitlicht verglichen (Schrägstrich am Ende, Anker `#…`, Grossschreibung im Hostnamen), sonst wiese die App ein richtiges «unverändert» ab; der Task-Text verlangt die gespeicherte Adresse. Die Auswahl bei mehr als 5 Quellen ist eindeutig: die ersten 5 in `sources`.
  - Verbrauchsanzeige: Zahlen aus dem Browser-Speicher gedeckelt, Tage in der Zukunft verworfen; «Zähler zurücksetzen» hält auch, wenn der Browser das Löschen verweigert.
- **Tests:** `tests/erneuern-sparsamer.test.js`, `tests/usage.test.js`; `tests/task-sparsamer.test.js` misst die Länge des Task-Texts jetzt ohne den neuen Abschnitt (der Rest bleibt kürzer als vor PR 123).
- **Task-Text:** neuer Abschnitt «"refresh" mit "ifChanged": true» in `task/queue-prompt.md`. Der geplante Task braucht den neuen Text (siehe Übergabe, «Zu veröffentlichen»).

## Änderungsprüfung abgeschaltet (4.12.2026, PR 127)

- **Abnahme von PR 126 (im Chat) nicht bestanden:** Die veraltete Testlektion «Windows Virtual Desktop» wurde korrekt neu geschrieben. Die frische Lektion «Azure Virtual Desktop Scaling Plan» hat der Task trotz `ifChanged` ganz neu geschrieben, ohne Grund; laut unabhängigem Prüfer (Opus) hätte sie «unverändert» bleiben müssen (5 von 5 Stichproben gegen die gespeicherten Quellen belegt).
- **Jetzt:** `IF_CHANGED = false` in `src/renew-policy.js` (Design, Abnahme Schritt 5; Entscheid Guy). «Aktualisieren» schreibt wieder ganz neu, ohne vorherige Prüfung. «Auf Stand bringen» findet keine Lektion zum Prüfen; «Neu schreiben» bleibt. Verbrauchsanzeige unverändert.
- **Tests:** Die 10 Tests des eingeschalteten Zustands in `tests/erneuern-sparsamer.test.js` laufen nur mit `IF_CHANGED = true` (sonst übersprungen); neuer Test hält den abgeschalteten Zustand fest (rot mit `true`, grün mit `false`). 2008 grün, 10 übersprungen, zwei volle Läufe; Lint sauber.
- **Weiter:** Claude Code untersucht die Ursache und schärft den Task-Text (Auftrag in der Übergabe); danach erneute Abnahme.

## Änderungsprüfung untersucht und geschärft (4.12.2026, PR 129)

- **Ursache der nicht bestandenen Abnahme (belegt, nicht geraten):**
  - Protokoll des echten Laufs zu Fall B (der letzte Lauf des geplanten Tasks, nur gelesen): Der Task rief die gespeicherte Quelle ab und startete im selben Zug 5 Suchen für eine neue Fassung, bevor ein Urteil feststand (erlaubt: 1–2). Der Absatz wirkte nicht als Tor. Das Protokoll zu Fall A ist nicht erreichbar; Fall A lief noch, als Fall B startete (zwei Läufe gleichzeitig, siehe offene Punkte zu PR 123).
  - Nachstellung mit dem echten Task-Text und der heutigen Fall-A-Lektion (frisch, vom Prüfer bestätigt), zwei unabhängige Läufe (Opus): einmal «geändert», einmal «unverändert, knapp». Auslöser jedes Mal «Im Zweifel gilt «geändert»» bei Dingen, die keine Änderung belegen: dieselbe Seite unter anderem Pfad oder Sprachteil (Microsoft Learn leitet Adressen ohne Sprachteil auf `/en-us/` um, eine Seite liegt unter neuem Pfad, mit `curl` nachgemessen), ein Hinweis nur von einer unzulässigen Drittseite, uneinheitliche Beispiele des Herstellers.
  - Die Länge des Auftrags (`auto` statt `normal`) spielte keine Rolle.
- **Task-Text** (Bedingungen (1) bis (4) und «Im Zweifel gilt «geändert».» wörtlich unverändert):
  - **Tor:** «Zuerst nur prüfen»: bis zum Urteil nur gespeicherte Quellen abrufen und nur nach Neuem suchen; Verweise darauf im Absatz «"research" und "refresh"» und in «Erst planen».
  - **Lesart der Bedingungen:** «am selben Ort» schliesst eine andere Sprachvariante der Adresse und einen neuen Pfad mit demselben Artikel, Titel und Produkt ein; ein Widerspruch zeigt eine Aussage als falsch oder überholt (ein anderes Beispiel oder eine nicht erwähnte Aussage ist keiner); Zweifel braucht einen Anlass aus einer Quelle, die als Beleg zählt; neue Funktionen ohne Bezug zu einer Aussage ändern nichts. Bei heutigem `asOf` sucht der Task zum aktuellen Stand.
  - **Grund bei «geändert»:** `result` `{ "unchanged": false, "checkedAt", "changed": [ { "url", "claim", "finding" } ] }` im selben Schreiben wie status "done" (das Feld `result` durfte der Task schon schreiben).
  - Verweis bei `guide` korrigiert («siehe oben» statt «siehe Schritt 3»).
- **App:** `src/store.js` (`hasResult`): Ein `refresh` mit `result.unchanged: false` ist kein Prüfergebnis; die neu geschriebene Lektion wird normal übernommen, der Eintrag aufgeräumt. Vorher hätte die App ihn als Prüfung behandelt und mit Fehler markiert. Ein anderes unbrauchbares Ergebnis endet weiterhin als Fehler.
- **Nachweis mit dem neuen Text** (gleiche Nachstellung, Opus): Fall A vor der Prüfung zweimal, nach den Befunden des Prüfers einmal «unverändert» und einmal «geändert» mit echtem Grund (ein Microsoft-Blog vom Juli 2026 meldet Dynamic Autoscale als allgemein verfügbar, die Lektion und Microsoft Learn sagen «Preview»); Fall B (die veraltete Testlektion im Zustand vor der Abnahme) «geändert» mit zwei Gründen (Windows Virtual Desktop → Azure Virtual Desktop, Azure Active Directory → Microsoft Entra ID). Vor dem Urteil je höchstens 5 Abrufe und 2 Suchen.
- **Unabhängiger Prüfer (Opus), alle Befunde mit Test behoben** (drei davon hätten «unverändert» gelockert):
  - Eine Aussage, die aus ihrer Quelle verschwunden ist, heisst «geändert» (vorher: «nicht erwähnt ist kein Widerspruch» ohne Einschränkung).
  - Herstellerseiten zählen immer als Anlass für Zweifel, auch ohne Autor oder Datum; die Liste der ausgeschlossenen Quellen steht wörtlich wie in «Quellen und Aktualität». Ein Suchtreffer einer Herstellerseite genügt als Anlass, auch nur als Ausschnitt (das Tor verbietet das Öffnen).
  - «Am selben Ort» nur innerhalb derselben Sprache, ohne Archiv- oder Vorgängerpfad, ohne Abkündigungshinweis, Titel wie auf der Seite gelesen, ein anderer Produktname im Pfad ist ein anderes Produkt.
  - Löst eine neue Funktion das beschriebene Vorgehen als empfohlenen Weg ab, ist das ein geändertes Vorgehen.
  - Nach «unverändert» keine weitere Recherche; die Mindestzahlen gelten dort nicht.
  - Schritt 5 nennt «geändert» mit `result`.
  - App: Der Grund wird auch ohne sauberes `"unchanged": false` erkannt (Feld `changed`, `"false"`); ein ausdrückliches `true` geht vor; Unbrauchbares bleibt ein Fehler. Sicherung: ein erledigter `refresh` «geändert» wird beim Einlesen übersprungen.
  - Nachprüfung (unabhängig): keine Lockerung. Zwei neue Punkte behoben: Foren und Frage-Antwort-Seiten des Herstellers sind kein Anlass; ein Herstellertreffer ist nur ein Anlass, wenn er eine Aussage der Lektion als überholt nennt (Umbenennung, Abkündigung, Vorgehen, Voraussetzung oder sonst, etwa «Preview» statt allgemein verfügbar), nicht schon jede Release-Notes-Seite.
  - Bewusst so: Der Grund steht nur im Eintrag und verschwindet beim nächsten Start der App (Aufräumen); die Abnahme liest ihn vorher.
- **Schalter:** `IF_CHANGED` bleibt aus; eingeschaltet wird er erst nach einer bestandenen Abnahme im Chat.
- **Tests:** `tests/aenderungspruefung.test.js`; `tests/task-sparsamer.test.js` lässt für den Absatz zur Änderungsprüfung jetzt 4200 statt 2300 Zeichen zu (der übrige Text bleibt kürzer als vor PR 123).

- **Veröffentlicht** am 4.12.2026 aus einem Chat als Version `1796399137-5a3c`; geplanter Task vorher auf den neuen Text umgestellt (Opus 5.5). Schalter bleibt aus bis zur erneuten Abnahme.

## Änderungsprüfung für die erneute Abnahme eingeschaltet (4.12.2026, PR 132)

- `IF_CHANGED = true` in `src/renew-policy.js` (Entscheid Guy: «wie empfohlen fortfahren»). «Aktualisieren» bei belegten Lektionen prüft wieder zuerst; «Auf Stand bringen» ist wieder aktiv.
- Abnahme im Chat, Fälle nacheinander: (a) «FSLogix Profile Container» (heute recherchiert) → «unverändert»; (b) neue Lektion «Windows LAPS» → «unverändert»; (c) absichtlich veraltete Testlektion → «geändert» mit Grund. Die Lektion «Azure Virtual Desktop Scaling Plan» wird nicht verwendet (vermutlich selbst veraltet). Fällt ein Fall anders aus: Schalter wieder aus.
- **Tests:** Die 10 Tests des eingeschalteten Zustands laufen wieder; der Test des abgeschalteten Zustands ist ersetzt durch einen für den eingeschalteten (rot mit `false`, grün mit `true`). 2030 grün, 0 übersprungen, zwei volle Läufe; Lint sauber.
- **Abnahme (4.12.2026, im Chat): bestanden.** Version `1796399509-b6b2`, Läufe nacheinander.
  - (a) «FSLogix Profile Container» (`8e2492af…`, am selben Tag recherchiert): «unverändert», `confirmedAt` 2026-12-04, Schritte und Stand unberührt (Dokument nur einmal geändert).
  - (b) «Windows LAPS» (`2f826817…`, neu, Länge «Nach Thema»): «unverändert», `confirmedAt` 2026-12-04, Schritte unberührt.
  - (c) «Azure AD Connect (Testlektion)» (`b5d1c0aa…`, Stand 2021, Version 1.x, «Azure Active Directory»): richtig neu geschrieben (10 Schritte, «Microsoft Entra Connect, früher Azure AD Connect», «Microsoft Entra ID, früher Azure Active Directory», Version 1.x eingestellt, 5 Hersteller-Quellen).
  - **Befund:** Der Grund (`result.changed`) von Fall (c) war nicht mehr lesbar: Die offene App hatte den erledigten Eintrag schon weggeräumt (auch ohne Neuladen). Das Urteil selbst ist belegt; die Nachvollziehbarkeit des Grundes ist offen (siehe Übergabe).
  - Kein separater Prüfer: (a) und (b) waren wenige Stunden alt, (c) enthielt nachweislich überholte Aussagen; die Urteile sind ohne Quellenabruf eindeutig.
- **Schalter bleibt an.**

## Paket offene Punkte (4.12.2026, PR 135)

In Claude Code, Entscheid Guy «alle wie empfohlen». Mockups zu den Punkten 1, 4 und 7 freigegeben (`docs/mockups/paket-offene-punkte/`). Jeder Punkt mit einem Test, der vorher rot war (`tests/paket-offene-punkte.test.js`); Darstellung im echten Chrome nachgemessen (fünf Designs, 1200 und 390 px, «Bewegung reduzieren»): nichts ragt über den Rand, Kontrast mindestens 5,4:1, keine Bewegung.

- **Grund bei «geändert» bleibt erhalten:** Schreibt die Änderungsprüfung eine Lektion neu, hängt die App den Grund an die neue Fassung (Feld `changedReason`). Im Kopf steht «Neu geschrieben am TT.MM.JJJJ · N Gründe», aufklappbar wie «Quellen»: je Grund «Lektion bisher: …», «Quelle heute: …» und ein Link mit dem Hostnamen. Höchstens 5 Gründe, je eine Zeile bis 300 Zeichen, Links nur mit https. Nicht vorgelesen, nicht im Erzählmodus; geht mit der Sicherung mit. Eine spätere Fassung (anderer Stand) zeigt und behält ihn nicht mehr.
- **«What's new» immer geprüft:** Hat eine Lektion mehr als 5 prüfbare Quellen und ist eine Seite «What's new», «Release notes» oder «Known issues» nicht unter den ersten 5, ersetzt sie die fünfte (Task-Text). Die Bedingungen für «unverändert» stehen wörtlich unverändert da.
- **Gezielter Start während «Jetzt abarbeiten»:** «Gründlich recherchieren», «Aktualisieren», «Nur Probleme und Praxis prüfen», Unterlage prüfen und ein neuer Website- oder PDF-Auftrag starten dann keinen eigenen Lauf; der Auftrag hat Vorrang und kommt als Nächstes dran: «Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon.» Das Abarbeiten bekommt dafür einen Start mehr.
- **«Trotzdem neu schreiben» bleibt sichtbar,** solange im Kopf «geprüft am …, unverändert» steht, auch an späteren Tagen: «Am TT.MM.JJJJ geprüft: Die Quellen sagten dasselbe wie am … Die Lektion blieb.»
- **Videos:** Richtwert für «watch» zusätzlich 1 Suche und 3 Seiten (statt 2).
- **Pause hält den Ablauf an:** Pause während des wandernden Punkts am Schrittende hält ihn an der nächsten Station an, wie die Kreide; «Wiedergabe» setzt ihn fort, danach geht es normal weiter. In den ruhigen Modi gibt es keinen Ablauf.
- **Karteikarten:** «Zurück» auf der ersten und «Weiter» auf der letzten Karte sind gedimmt und gesperrt; der Fokus bleibt.
- **Wiederholen:** Nach «Gewusst» steht über der nächsten Karte, wann die Karte wiederkommt («Gewusst. Die Karte kommt am Mo, 07.12. wieder.»); Vorleseprogramme hören es. Ohne Bewegung.
- **Fünf-Minuten-Runde:** «Nochmals» bringt die Karte in derselben Runde wieder (nach den übrigen Karten), höchstens einmal je Karte; der Zähler wächst um 1.
- **Probehören:** Während es spielt, heisst der Knopf «Stopp» und daneben steht «spielt …»; «Stopp» hält an. Lehnt die Plattform eine Claude-Stimme ab, nennt der Hinweis ihren Namen.
- **Entschieden, so lassen (Guy, 4.12.2026):** Task-Text strenger als das Design (PR 126); «Unverändert» behält bisherige Probleme und Praxis; Dialog «Wozu?» ohne eigenes Fenster; Abweichungen der Verbrauchsanzeige; «Sofort» und «Als Nächstes an der Reihe» (PR 123); alle Grenzfälle Rahmen und Pfeilbeschriftung (PR 117, PR 120); Festlegungen Eigene Unterlagen (PR 104); Abschlusskarte «sind jetzt in der Wiederholung». Nicht gebaut: Sprachwahl bei «Neu erzeugen».
- **Hinweis:** Bei schmalen Fenstern ist die Kopfzeile der Lektion ein seitlich scrollbarer Streifen; ein langes Abzeichen «Stand … · geprüft am …» ist dort durch Scrollen erreichbar (kein Fehler, anders als im Mockup vermerkt).
- **Unabhängiger Prüfer (Opus), alle Befunde mit Test behoben:** vorgezogener Auftrag galt beim Abarbeiten als «Stillstand»; endete das Abarbeiten vorher, blieb der Auftrag ohne «Jetzt starten»; ein alter Grund konnte an einer späteren Fassung hängen (der Eintrag wird jetzt nach dem Übernehmen gelöscht, der Grund gilt nur für die Fassung mit seinem Stand); «Trotzdem neu schreiben» bei Lektionen mit eigenen Bildern; strengere Prüfung von Adressen sowie Steuer- und Richtungszeichen im Grund; «Nochmals» ohne Grenze; Wortlaut im Task-Text. Die Nachprüfung fand einen Folgefehler (das Nachsehen jede Minute beim Abarbeiten war durch einen Kommentar ausgeschaltet), ebenfalls mit Test behoben. Bedingungen für «unverändert» unverändert.
- **Tests:** `tests/paket-offene-punkte.test.js`; angepasst `tests/player.test.js`, `tests/pruefung9.test.js`, `tests/erneuern-sparsamer.test.js`, `tests/task-sparsamer.test.js`, `tests/aenderungspruefung.test.js`. 2058 grün, 0 übersprungen, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. Im echten Chrome gemessen (alle fünf Designs, 1200 und 390 px, ruhige Modi ohne Bewegung).

## Mehr Quellen, Belege pro Aussage (4.12.2026, PR 140)

Umgesetzt von Claude Code nach dem Auftrag in `docs/Uebergabe.md` (Idee und Mockup von Guy im Chat freigegeben). Plan: `docs/superpowers/plans/2026-12-04-mehr-quellen.md`. Anlass: Eine mit «verify» geprüfte Unterlage zeigte «Keine veraltete Stelle gefunden», obwohl nur 3 Quellen gelesen und mehrere Produkte nie geprüft waren.

- **Task-Text, Belegliste zuerst:** Vor der ersten Suche legt der Task die Kernaussagen fest (research/refresh: je Schritt die tragenden Aussagen, dazu Probleme, Voraussetzungen, häufige Fehler; check: je Produkt im Thema; verify: je Suchbegriff). Jede Aussage braucht mindestens eine Quelle, Kern und Voraussetzungen zwei voneinander unabhängige (fehlt die zweite, genügt die eine, keine schwächere; die Regel für «press» bleibt). check je Produkt, verify je Suchbegriff mindestens eine Herstellerquelle. Bei verify gilt für jede Suche und jede Frage an das Abruf-Werkzeug die Vertraulichkeitsregel (nur Suchbegriffe, nie eine Aussage der Unterlage).
- **Gezielte Abrufe, höheres Budget:** Jeder Abruf mit einer kurzen Frage (welche Aussagen der Belegliste die Seite belegt, Datum); ganze Seiten nur bei «url». Richtwerte: normal und «auto» 8 Suchen, 10 Seiten; lang 12/15; check 2 Seiten je Produkt, verify 2 Seiten je Suchbegriff, je höchstens 12 Seiten und 8 Suchen (mit «Qualität geht vor» höchstens 18 und 12); watch unverändert. Die Änderungsprüfung («ifChanged») ist unverändert.
- **"supports" je Quelle:** Jede Quelle nennt, was sie belegt: Schritt-Indizes ab 1 und/oder "issues", "requirements", "pitfalls" (bei check nur diese drei Wörter). Die App lässt nur gültige Werte durch (höchstens 40 Einträge geprüft), eine leere Liste heisst «belegt nichts». Quellen einer Teil-Aktualisierung belegen bei einer recherchierten Lektion keine Schritte; ein neues «verify» ersetzt die Schrittbelege früherer Prüfungen. Belege wandern beim Bearbeiten (Schritt löschen, Bild einfügen, Abzweigung) mit ihrem Schritt.
- **Anzeige (Mockup freigegeben):** Kopf der Quellenliste «N von M Schritten belegt» (ohne Bild- und Abzweigungsschritte) mit einem Balken ohne Bewegung; unter jeder Quelle klein «belegt Schritt 2, 5 · Probleme». Bei Cloud-Themen heisst der Hinweis an einer Quelle älter als 12 Monate jetzt «älter als 12 Monate» (Text, Warnfarbe; vorher «evtl. veraltet»). Der Task sucht in diesem Fall gezielt eine neuere Quelle.
- **Eigene Unterlage nach «verify»:** Nicht belegte Schritte stehen einzeln da: «Schritt 4 (Titel): nicht geprüft» (Knopf springt zum Schritt). Der Haken «Keine veraltete Stelle gefunden» erscheint nur, wenn alle prüfbaren Schritte belegt sind, sonst «Keine veraltete Stelle gefunden · N Schritte nicht geprüft». Ein Schritt mit veralteter Stelle gilt als geprüft.
- **Alte Lektionen** ohne "supports" sehen aus wie bisher. Nichts davon wird vorgelesen oder im Erzählmodus gezeigt.
- **Prüfer (Opus):** 7 Befunde (leere "supports" ergaben wieder den Haken; Prüfquellen zählten als Belege; Vertraulichkeit in Belegliste und Cloud-Satz; Lesart der zweiten Quelle; veraltete Stelle als «nicht geprüft»; gesperrte Quelle; fehlende Tests), **Nachprüfung** 5 weitere (Zählung bei alten Lektionen nach einer Teil-Aktualisierung; check über die Adresse einer eigenen Quelle; Presse-Regel; Anderthalbfaches; frühere verify-Belege). Alle mit Tests behoben (`tests/mehr-quellen.test.js`).
- **Gemessen im Chrome:** alle fünf Designs, 1200 und 390 px, ruhig an und aus: Kontrast der neuen Texte ≥ 5.2:1, kein waagrechtes Rollen, Balken ohne Übergang.
- **Tests:** 2091 grün, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. Geänderte Tests mit überholten Festlegungen (alte Richtwerte, «evtl. veraltet», Länge des Task-Texts) sind angepasst.
- **Geplanter Task braucht den neuen Text** (`node task/build-prompt.js <slug>`, Modell Opus 5.5). Danach Verbrauch in der Verbrauchsanzeige vergleichen (Entscheid Guy, ob die Budgets bleiben).

## Linien und Beschriftungen im Tafelbild (5.12.2026, PR 144)

Anlass: Screenshot von Guy (AVD mit Nerdio): Linien liefen durch fremde Kästen, «ändert» sass auf der falschen Linie, «liefert» überdeckte «Skript», «verwaltet» stand auf Kastenrändern. Mockup vorher/nachher von Guy freigegeben (https://claude.ai/artifact/FkiWy1pUjH1z4zGGY386L9).

- **Linien am Kastenrand, Bogen um fremde Kästen:** Jede Linie beginnt und endet am Rand ihrer Kästen. Liefe sie gerade durch einen fremden Kasten, führt sie im kleinsten freien Bogen darum herum (quadratische Kurve, zuerst auf der Seite weg vom Hindernis); reicht das nicht (hoher Kasten dazwischen), setzt sie an den Seiten quer dazu an und führt unten bzw. oben herum. Findet sich kein freier Weg, bleibt sie gerade (Grenze, z. B. volle Reihen).
- **Verteilte Startpunkte:** Setzen mehrere Linien an derselben Seite eines Kastens an, verteilen sie sich darauf (höchstens 26 px Abstand, nach der Lage des anderen Kastens, damit sie sich nicht kreuzen). Eine einzelne Linie setzt wie bisher in der Mitte an.
- **Beschriftung neben der eigenen Linie:** an der Mitte der Linie, 8 px daneben (waagrecht darüber, senkrecht rechts, schräg in der freien Ecke, beim Bogen aussen), mit Tafelgrund dahinter (Halo in `--surface`). Sie berührt keinen Kasten, keine Rahmen- oder Pfeilbeschriftung und keine Linie; sonst rückt sie entlang der Linie weiter. Danach wie bisher (Design Teil 3) über/unter bzw. neben den Kästen; nie auf einem Kasten, solange ein Platz frei ist.
- **Bewegung folgt dem Bogen:** Kreide im Erzählmodus (Teilstrecken nach Weglänge, Dauer nach Bogenlänge, Winkel nach der Anfangsrichtung, Pause hält auf dem Bogen), Pakete bei «Ablauf abspielen» (Zwischenpunkte, gleichmässig), Notizen meiden den Bogen. Ruhige Modi unverändert (keine Bewegung).
- Technik: Bogen als `path` mit `x1…y2` und `data-qx/data-qy`, gerade Linien bleiben `line`; neue Hilfen `arrowPoint`, `atLength`, `arrowLength`, `strokeGeom` in `src/scene.js`. Ein Bogen bleibt auch bei Zustand und Störfall ungefüllt.

**Prüfung:** Tests zuerst (`tests/tafel-linien.test.js`, das Tafelbild aus dem Screenshot nachgestellt). Unabhängiger Prüfer (Opus): 6 Befunde (Bogen gefüllt bei Zustand/Störfall, Halo wirkungslos, Pakete stockten, Kreide vor dem Strich, Linie durch hohen Kasten, zu grobe Abtastung), alle mit Test behoben; ein Befund (Kreide ohne Zeitgeber) entfällt, weil `run()` ohne Zeitgeber nie erreicht wird. Nachprüfung: 2 neue Befunde (Anker beim Umweg über die Querseite doppelt, Laufzeit im Grenzfall) und ein Rest (Störfall-Füllung), alle mit Test behoben. Ein Test von Prüfer B4 (`tests/scene-rahmen-3.test.js`) folgt der neuen Regel (Beschriftung neben der Linie statt mittig darauf).

**Gemessen im Chrome:** alle fünf Designs, 1200 und 390 px, Tafelbild aus dem Screenshot und ein Bild mit Bogen: keine Beschriftung auf einem Kasten, einer anderen Beschriftung oder einer Linie, keine Linie durch einen fremden Kasten (mit echter Schrift, `getBBox` und `getPointAtLength`).

Tests: 2115 grün, 0 übersprungen, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. Geänderte App-Dateien: `src/scene.js`, `src/anim.js`, `src/narrate-board.js`, `src/narrate-motion.js`, `styles.css`.

## Prüfung vom 5.12.2026, Befunde 1 bis 8 (5.12.2026, PR 146)

In Claude Code: Befunde 1 bis 8 der unabhängigen Prüfung (Fable, vier Prüfer) mit Tests behoben (`tests/pruefung-5-12.test.js`, je Befund mindestens ein Test, vorher rot). Unabhängiger Prüfer (Opus): 3 Nachbefunde, mit Test behoben. Befunde 9 bis 11 und die kleinen Punkte folgen als zweites Paket.

1. **Abzweigungen gehen nicht mehr verloren:** «Nochmals versuchen» (Wandtafel) gibt einen gescheiterten Auftrag, der die Lektion ersetzt (research, refresh, Website, PDF), nicht mehr frei, wenn die Lektion inzwischen eigene Bilder oder Abzweigungen hat; Meldung «Die Lektion hat inzwischen eigene Bilder oder Abzweigungen. Der Auftrag würde sie ersetzen; entferne ihn.» Der Task-Text schützt Abzweigungen wie eigene Bilder (error «Lektion enthält eigene Abzweigungen und wird nicht ersetzt.», auch beim Lesen vor dem Speichern und bei Website/PDF). **Der geplante Task braucht den neuen Text.**
2. **Datum neuer Prüf-Quellen bleibt:** Die Grenze für das Datum einer Quelle ist der letzte Tag, an dem Quellen gelesen wurden (Stand, «geprüft am», «unverändert», Unterlagen-Prüfung), nicht mehr nur der Stand. Damit erscheint auch «älter als 12 Monate» bei neuen Prüf-Quellen.
3. **«Jetzt abarbeiten» bricht nicht mehr fälschlich ab:** Ein Auftrag, der erst nach dem Start dazukam (Vorrang, anderes Fenster) und vom Lauf erledigt wird, zählt als Fortschritt; der nächste Lauf startet.
4. **Modell-Antwort setzt keine Prüf-Abzeichen:** Beim Erzeugen (Thema, Text, PDF, Bilder) übernimmt die App aus der Antwort nur Titel, Thema, cloud, Sprache, Schritte, Begriffe, Karten, Tipps, Probleme und Praxis; «geprüft am …», veraltete Stellen, Gründe einer Neufassung und «nicht belegt» setzt nur die App.
5. **Eingebaute Stimme:** Meldet sie einen Fehler, bleibt der Satz so lange stehen wie ohne Ton (statt durchzurasen). Bleibt das Satzende aus, geht es nach einer Frist weiter (mindestens 8 s; in der Pause angehalten). In der Pause beginnt kein neuer Satz.
6. **Sperrliste hinter Umleitungen:** Wikipedia, Reddit, Stack Overflow, Quora usw. zählen auch hinter Umleitungen und Lesediensten nicht als Beleg (google.com/url?q=…, duckduckgo.com/l/?uddg=…, l.facebook.com/l.php?u=…, Bing ck/a mit Base64, r.jina.ai, 12ft.io; auch doppelt kodiert oder mit kaputtem %-Zeichen).
7. **Neue Task-ID bei «Automatisch» (Entscheid Guy):** Die App stellt auf «Nur von Hand» und zeigt beim Feld: «Neue Task-ID: Der Zeitplan steht jetzt auf «Nur von Hand», denn der neue Task hat ihn noch nicht. Der bisherige Task läuft weiter alle 3 Stunden und braucht Kontingent: trig_… Stell ihn in claude.ai auf «Nur von Hand» oder lösche ihn. Danach kannst du hier wieder «Automatisch» wählen.» Scheitert das Speichern, bleibt «Automatisch» stehen und die nächste Änderung stellt richtig um.
8. **Fokus:** Solange der Fokus auf «Rückgängig» steht, läuft die Frist nicht ab; verlässt er den Hinweis, beginnt sie neu (10 s). Verschwindet der Hinweis mit dem Fokus darauf, geht der Fokus in die Ansicht. «Jetzt abarbeiten» auf der Wandtafel ist während des Starts mit aria-disabled gesperrt (behält den Fokus); verschwindet der Knopf am Ende mit dem Fokus darauf, geht der Fokus zur Meldung.

Tests: 2141 grün, 0 übersprungen, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. Nicht im echten Browser nachgemessen (keine neue Gestaltung; der Hinweis zu Punkt 7 nutzt die bestehende Klasse `note`).

## Prüfung vom 5.12.2026, zweites Paket (5.12.2026, PR 148)

In Claude Code: Befunde 9 bis 11 und die kleinen Punkte der Prüfung vom 5.12.2026 sowie Strg+Z (Entscheid Guy) mit Tests behoben (`tests/pruefung-5-12-b.test.js`, vorher rot).

1. **Fünf-Minuten-Runde verlassen (Befund 9, Entscheid Guy «Beenden mit Abschluss», Mockup: Projektdatei `mockups/runde-beenden/runde-beenden.png`, nicht im Repository):** Während einer Aufgabe steht rechts «Runde beenden»; Escape tut dasselbe, wenn niemand sonst die Taste beansprucht (Vollbild, Suche, Anleitung). Danach der Abschluss mit «Beendet nach m:ss · N von M erledigt» und «Was du nicht mehr gemacht hast, bleibt fällig …»; der Fokus steht auf «Zur Wandtafel». Bewertetes ist schon gespeichert.
2. **Markierungen in Folgeaufrufen (Befund 10):** «Tafel erklären» (ids, Beschriftungen der Kästen), Störfall (ids und Pfeilenden) und Suchbegriffe einer Unterlage (Titel und Text, mehrzeilig) entfernen jetzt die Rahmen-Markierungen `<<<` / `>>>` (neu: `unmark` in `explain.js`).
3. **Tests warten auf Ergebnisse (Befund 11):** 10 feste Wartezeiten in 6 Testdateien durch `waitFor` ersetzt (oder ganz weg, wo nichts asynchron ist). Geblieben sind Wartezeiten, die eine Abwesenheit prüfen oder echte Bewegung messen (Kreide in der Pause, Animationszeiten); zwei davon in `pruefung12.test.js` sind kommentiert.
4. **Strg+Z oder Cmd+Z (Entscheid Guy):** holt die zuletzt gelöschte Lektion zurück, solange «Rückgängig» steht, auch wenn der Fokus woanders ist. In einem Textfeld gilt die Taste dem Feld; Umschalt+Z bleibt «Wiederholen». Der Knopf nennt die Taste (Tooltip, `aria-keyshortcuts`), die Liste der Tastenkürzel ebenso.
5. **Kleine Punkte:**
   - Fokus: nach «Bestätigen» der Task-ID aufs Feld der Task-ID; nach «Später erinnern» (Sicherung) zur nächsten sichtbaren Schaltfläche von «Heute», sonst in die Ansicht (die Wiederherstellung nach dem Neuzeichnen setzte ihn auf den verborgenen Knopf); beim Schrittwechsel bleibt er auf demselben Kasten der Tafel, sonst geht er zum Schritttitel.
   - Pfeilbeschriftung: auch die Notlösungen rücken in die Tafel (1500 Zufallsszenen ohne Treffer über dem Rand); die Sperrfläche für die Notiz rechnet mit den gezeigten 24 Zeichen.
   - «älter als 12 Monate» auf den Tag genau (ohne Tag gilt der Monatsanfang, ohne Monat der 1. Januar).
   - «supports»: fällt beim Einlesen ein kaputter Schritt weg, wandert der Beleg mit seinem Schritt.
   - Task-Text: «Ist der gelesene Wert von "attempts" schon 2 oder höher …» (bisher zweideutig). **Der geplante Task braucht den neuen Text.**
   - Absage ohne JSON: 2 statt 3 Aufrufe (bei einer langen Lektion 1); die erste Absage darf ein Ausrutscher sein.
   - Website- und PDF-Lektion ohne `sourceType` vom Task: die App hält beim Wegräumen des erledigten Auftrags «website» bzw. «document» fest (sonst ginge eine eigene Unterlage bei «Alle erneuern» in eine Websuche).
   - Übergabe: Hinweis, dass die bei PR 140 genannte Task-ID gelöscht ist.

Unabhängiger Prüfer (Opus): 5 Nachbefunde mit Test behoben (verborgener Kasten nimmt keinen Fokus, Strg+Z während des Löschens, englische Tastenbeschriftung, Escape während «Nochmals» speichert, Ersatz-Fokus zuerst im eigenen Bereich).

Nicht behoben (selten, Lauf und Abzweigung gleichzeitig): Fügt man eine Abzweigung ein, während der Task gerade eine Prüfung (check, verify) dieser Lektion schreibt, können seine Schrittnummern in «supports» um die eingefügten Schritte verrutschen.

Tests: 2167 grün, 0 übersprungen, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. Runde im echten Browser (Chromium, 1000 und 390 px) nachgemessen: «Runde beenden» rechts im Rahmen, auf schmalen Fenstern auf der zweiten Zeile; Escape zeigt den Abschluss, Fokus auf «Zur Wandtafel».

## Vertiefte Prüfung vom 5.12.2026 (Nachmittag), Paket 1 (5.12.2026, PR 152)

In Claude Code: Behebung der Befunde «Hoch», «Vollbild» und «Mittel 1–12» der vertieften Prüfung (`/mnt/project-files/pruefungen/pruefung-2026-12-05-nachmittag.md`). Jeder Befund mit einem Test, der den Fehler zuerst zeigte (`tests/pruefung-5-12-c.test.js`). Die kleinen Befunde folgen als Paket 2.

- **«Jetzt abarbeiten» fror die App mit der Zeit ein:** Der Minuten-Zeitgeber verdoppelte sich jede Minute, solange ein Auftrag «in Arbeit» war (nach 10 Minuten 1024). Jetzt läuft genau einer.
- **Vollbild:** Chrome beendet das Browser-Vollbild mit Escape selbst; die Seite bekommt die Taste nicht. Neu: Wo der Browser es erlaubt, sperrt die App Escape nach dem Eintritt (`navigator.keyboard.lock`): Escape schliesst zuerst, was offen ist; beenden geht mit gehaltenem Escape. Endet das Browser-Vollbild trotzdem von aussen, bleibt die Vollbild-Ansicht der Lektion stehen (vorher endete sie mit), und Schnellsuche, Menü «Mehr», Anleitung, Vorschlagsliste und Begriffs-Dialog schliessen (nicht bei Fenster- oder Tabwechsel). Das Protokoll («In diesem Fenster») nennt den Auslöser: «Taste Escape», «ohne Taste in der Seite …», «Fenster oder Tab verborgen», «durch Neuladen beendet», «Escape-Sperre nicht möglich». In der Einbettung in claude.ai ist die Sperre nicht erlaubt. Gemessen im echten Chrome mit Fenster und echter Taste, mit und ohne Sperre.
- **Task-ID bei «Automatisch» geleert:** Hinweis wie bei einer neuen ID, der alte Task läuft weiter.
- **Website- und PDF-Lektionen** bringen keine Prüf-Abzeichen mehr selbst mit («geprüft», «belegt», veraltete Stellen): Sobald der Auftrag erledigt ist, räumt die App sie weg (einmal; spätere echte Prüfungen bleiben). Die Art der Lektion (Website, eigene Unterlage) steht damit schon während der Sitzung fest.
- **Belege** verrutschten bei jeder Prüfung, wenn die gespeicherte Lektion einen kaputten Schritt enthielt. Gespeichert wird jetzt zu den gespeicherten Schritten.
- **Sperrliste:** auch Archive (wayback.archive.org, archive.md/.today), Yandex-Übersetzer, Lesedienste mit :443 oder www, Vollbreite-Zeichen, EZproxy (auch in Bindestrich-Form), Spiegel (wikizero, wikimili, dewiki.de, wiki2, wikiless …), redlib/teddit/libreddit. localhost, IP-Adressen und interne Namen zählen nie als Beleg.
- **Eingebaute Stimme:** Die Frist eines Satzes hält in der Pause an (vorher brach sie nach der Pause den Satz ab).
- **Fünf-Minuten-Runde:** «Überspringen», während eine Bewertung speichert, überspringt keine Karte mehr ungesehen.
- **Erzeugen und Unterlektion nach einem Ansichtswechsel:** Thema, Stand und eine Fehlermeldung bleiben sichtbar; eine zweite Unterlektion startet nicht parallel; gelingt sie, öffnet sie sich auch nach einem Neuaufbau.
- **Fokus:** Baut eine Änderung von aussen (Task, anderes Fenster) die offene Lektion neu auf, bleibt der Fokus beim selben Knopf.
- **Gezielter Auftrag hinter einem hängenden Lauf:** Die Meldung sagt, wie lange er läuft und wann es spätestens weitergeht (statt «Kommt als Nächstes an die Reihe»). Die Wartezeit selbst bleibt (nie zwei Läufe gleichzeitig).
- **«Alle erneuern» während «Jetzt abarbeiten»:** Die Grenze der Starts wächst mit den neuen Aufträgen.
- **Claude-Stimme beim schnellen Blättern:** Folgt ein Start weniger als 0,6 s auf den letzten, wartet sie 0,25 s; gehaltene Pfeiltaste über 9 Schritte: 2 statt 10 Aufrufe.

**Unabhängiger Prüfer (Opus):** 4 Nachbefunde, alle mit Test behoben (Abzeichen einer echten Prüfung gingen beim nächsten Start verloren; Thema und Meldung blieben nach gelungenem Erzeugen stehen; Unterlektion öffnete nach Neuaufbau nicht; EZproxy-Bindestrich-Form).

Tests: 2194 grün, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. Task-Text unverändert, keine neuen Berechtigungen.

## Design «Klar» ersetzt Hell und Dunkel (5.12.2026, PR 151)

Wunsch Guy: ein Design nach Art der Apple-Website (Stil aufgegriffen, nichts kopiert). Mockup mit vorher/nachher, hell und dunkel, von Guy freigegeben (https://claude.ai/artifact/KmMxwFKQx8Cy2NqBcDhMEd); Entscheid Guy: ersetzt «Hell» und «Dunkel», die Kreidetafel bleibt.

- **Hell** (`paper`): weisse Seite, hellgraue Fläche für Wandtafel und Tafelbild, weisse Kästen mit weichem Schatten, Blau #0B63CE als einziger Akzent.
- **Dunkel** (`modern`): dieselbe Idee bei Nacht: Seite #0E0F12, Fläche #16181C, Kästen #2A2D33, Akzent #4C9AFF.
- Beide: Systemschrift, runde Knöpfe ohne Rahmen, Reiter als Segmentschalter, durchscheinende obere Leiste (ab 700 px klebend; das Sprungmenü der Einstellungen rückt darunter), grosse Lektionstitel, Logo einfarbig.
- Nur `styles.css` (Tokens der beiden Designs und ein eigener Abschnitt am Ende). Schlüssel und Namen der Designs unverändert; keine Bewegung hinzugefügt.

Tests: `tests/design-klar.test.js` (vorher rot): Tokens, Kontrast mindestens 4,5:1 für Schrift und Akzent auf allen Flächen, Kreidetafel unverändert, Nachbefunde. Volle Suite 2204 grün (nach Rebase auf PR 152); Lint sauber. Im echten Chrome nachgemessen (Landkarte, Lektion, Einstellungen; 1200 und 390 px; hell und dunkel; Schiefertafel unverändert): kein Überlauf.

Unabhängiger Prüfer (Opus): 5 Nachbefunde mit Test behoben (Zustände der Kartenpunkte Treffer, gewählt und Aufräumen; klebende Leiste verdeckte das Sprungmenü der Einstellungen; Abzeichen «veraltet» bekam den Kastenstil; Umrandung «Schnellversion» zu blass; Halo der Mini-Tafeln).

## Vertiefte Prüfung vom 5.12.2026 (Nachmittag), Paket 2: kleine Befunde (5.12.2026, PR 154)

In Claude Code: alle kleinen Befunde der vertieften Prüfung, je mit einem Test, der zuerst rot war (`tests/pruefung-5-12-d.test.js`, `tests/pruefung-5-12-e.test.js`).

**Daten, Schema, Task**
- Veraltete Stellen (`outdated`) wandern mit, wenn ein kaputter Schritt wegfällt; Stellen zu Schritten, die es nicht gibt, fallen weg.
- «check» belegt nie Schritte, auch nicht bei einer eigenen Unterlage. Eine Modell-Antwort kann keinen Schritt als Abzweigung markieren.
- Bearbeiten verliert «unverändert bestätigt» und den Grund einer Neufassung nicht mehr im Wettlauf. Einlesen einer Sicherung begrenzt «gesehen» auf vorhandene Schritte.
- «Neu erzeugen» fehlt bei Lektionen mit Abzweigungen (wie bei eigenen Bildern).
- Verbrauchsanzeige: zählt jeden Lauf genau einmal, auch gescheiterte und zweite Läufe nach «Nochmals versuchen».
- Geht die Geräteuhr mehr als 15 Minuten nach, meldet «Jetzt abarbeiten» keinen Stillstand mehr.
- Zeitplan umstellen liest die Task-ID frisch.
- «www.beispiel.ch» allein im Themenfeld gilt als Website (https:// ergänzt). Thema und Titel gehen höchstens mit 200 Zeichen an Claude.
- **Task-Text** (neu, nichts gelockert): queueText nur zum eigenen Eintrag lesen und löschen, nie schreiben; der Schutz eigener Bilder und Abzweigungen gilt auch für «research» ohne lessonId; research, refresh und check nie auf eine eigene Unterlage (dafür gibt es «verify»).

**Bedienung, Stimme, Barrierefreiheit**
- «Rückgängig» meldet nicht mehr «bleibt», wenn das Löschen schon läuft.
- Fünf-Minuten-Runde: «N von M erledigt» zählt Aufgaben, nicht Handlungen.
- Eingebaute Stimme: Bleibt das Satzende aus, geht es nach erwarteter Dauer × 1,5 + 4 s weiter (vorher bis 70 s).
- Das Mikrofon bei «Tafel erklären» hält die Wiedergabe an. «Vorlesen» einer Karte verstummt beim Umdrehen, Bewerten und Blättern. Eine nicht mehr vorhandene Lektion zu öffnen hält die laufende an.
- Fokus bleibt: Warteschlange «Nochmals versuchen»/«Entfernen», «Auswahl aufheben», Doppelklick auf «Neue Lektion», «Jetzt abarbeiten» im kompakten Kopf. Sieben Knöpfe sperren mit aria-disabled statt disabled (Fokus bleibt auf dem Knopf).
- Nach dem Löschen der letzten Lektion mit Entf holt Strg+Z sie auch dann zurück, wenn der Fokus im (leeren, unberührten) Themenfeld steht.
- Tafelbild: 4–5 gleich grosse verschachtelte Rahmen quetschen keine Kästen mehr (Kästen mindestens 30 px, Symbole 50 px); innere Rahmen, für deren Titel kein Platz ist, zeigen ihn nur im Tooltip (Vorleseprogramme nennen ihn weiterhin). Symbole werden nie gespiegelt; kein Rahmentitel ausserhalb seines Rahmens.
- Englisch: «– aus Website», Anführungszeichen im Rückgängig-Hinweis und «Was wäre, wenn» übersetzt. Element-ids mit Anführungszeichen werfen keinen Fehler mehr.

**Unabhängiger Prüfer (Opus, Tafelbild im Chrome gemessen: 613 Szenen, keine Beschriftung ausserhalb, keine negativen Höhen):** 2 Nachbefunde mit Test behoben (queueText nie schreiben; alt gezählte Einträge nicht doppelt). Bewusst gelassen: Strg+Z in einem geleerten, wieder fokussierten Feld holt bei laufender Löschung die Lektion zurück statt des Feldtexts.

Tests: zwei volle Läufe grün; Lint sauber; `src/app.js` 446 Zeilen. styles.css unverändert, keine neuen Berechtigungen.

## Vollbild-Hinweis bei der Claude-Stimme (5.12.2026, PR 155)

Guy (Edge): Das Vollbild der Lektion endete immer wieder von selbst. Protokoll: jedes Mal «von aussen beendet», ohne Taste, während die Claude-Stimme sprach; auf der Wandtafel hielt es. claude.ai beendet in der Einbettung das Browser-Vollbild, wenn die Claude-Stimme spricht; die App kann es nicht halten (die Escape-Sperre ist dort nicht erlaubt, Wiedereinschalten braucht einen Klick). Entscheid Guy: «F11 plus Hinweis in der App», Mockup mit beiden Tasten freigegeben (`/mnt/project-files/mockups/vollbild-hinweis/`).

- Endet das Vollbild der Lektion ohne Taste, während die Claude-Stimme gewählt ist, steht einmal je Sitzung oben in der Lektion: «Das Vollbild wurde während der Claude-Stimme beendet; claude.ai erlaubt es hier nicht. Tipp: Das Vollbild des Browsers bleibt auch mit der Claude-Stimme – Windows: F11, macOS: Ctrl+Cmd+F. Die Ansicht der Lektion bleibt.» «Verstanden» schliesst ihn, der Fokus geht auf «Vollbild beenden». Englisch übersetzt, keine Bewegung.

Tests: `tests/vollbild-hinweis.test.js`; zwei volle Läufe grün; Lint sauber; `src/app.js` 446 Zeilen. Task-Text und styles.css unverändert.

## Dritte unabhängige Prüfung vom 5.12.2026 (Abend): Befunde behoben (5.12.2026, PR 157)

In Claude Code nach dem Bericht `pruefungen/pruefung-2026-12-05-abend.md` (Projekt-Dateien). Jeder Befund mit einem Test, der den Fehler zuerst zeigte (`tests/pruefung-0512-abend.test.js` und bestehende Testdateien). Entscheide Guy (5.12.2026): kurzes Escape beendet das Vollbild; Sperrliste: keine weiteren Umgehungen jagen, nur falsch Gesperrtes beheben; «Klar»: Felder mit feinem Rand.

**Mittel**
- **M1:** Der Vollbild-Hinweis zur Claude-Stimme erscheint nur noch, wenn die Claude-Stimme gerade spricht (oder vor höchstens 2 s gesprochen hat), nicht mehr bei pausierter oder stiller Stimme. Endet das Vollbild so (oder mit F11), bleiben Schnellsuche, Menü und Dialog offen.
- **M2:** Während eine Unterlagen-Prüfung («Gründlich recherchieren» bzw. «Aktualisieren») wartet, lässt sich keine Abzweigung anhängen und keine Bearbeitung speichern, die Schritte verschiebt: «Für diese Unterlage läuft eine Prüfung; ihre Ergebnisse gehören zu den jetzigen Schritten. Hänge die Antwort danach an oder speichere sie als Notiz.»
- **M3:** Eine eigene Änderung an einer Lektion mit einem kaputten Schritt verschiebt die Belege nicht mehr.
- **M4:** Während Lektionen gelöscht werden (auch solange ein hängendes Löschen nach dem Zeitlimit noch läuft), lässt sich keine Sicherung einlesen («Es werden gerade Lektionen gelöscht. Lies die Sicherung ein, sobald das fertig ist.»).
- **M5:** Eine PDF- oder Website-Lektion, die vor dem Aufräumen geöffnet und dann bearbeitet wird, bleibt eine PDF-/Website-Lektion.
- **M6:** Eine Lektion aus «Gründlich recherchieren»/«Aktualisieren» des Tasks kann sich nicht als geprüfte eigene Unterlage ausgeben (Aufräumen auch für research/refresh).
- **M7:** Wird nach dem Leeren oder Wechseln dieselbe Task-ID wieder eingetragen, zeigt die App wieder den tatsächlichen Zeitplan des Tasks («Automatisch»), auch nach Neuladen und in einem zweiten Fenster (Merker `taskAutoLeft` in den Einstellungen, nicht in der Sicherung).
- **M8:** Ein fehlerhafter Schritt legt im Modus «Lernen» Weiterlernen, Lernpfade und Fünf-Minuten-Runde nicht mehr lahm.
- **M9:** Schnellsuche (Strg/Cmd+K) aus einer offenen Lektion: der Fokus landet auf der Wiedergabe der neuen Lektion.

**Vollbild und Stimme**
- **Kurzes Escape beendet das Vollbild** (Entscheid Guy), wenn Escape nichts anderes schliesst (Schnellsuche, Menü, Dialog schliessen weiterhin zuerst).
- Das Mikrofon und «Pause» stoppen eine vorgelesene Antwort. «Vorlesen» verstummt über beide Kartenkästen hinweg.
- Runde: Scheitert das Speichern einer Bewertung, bleibt die Karte fällig («Die Bewertung wurde nicht gespeichert. Die Karte bleibt fällig.»); «Gewusst»/«Nochmals» sind beim Speichern als gesperrt ausgezeichnet. Der Zähler wächst nach «Nochmals» weiterhin um 1 (so gewollt, PR 135; Befund der Prüfung nicht übernommen).

**Erzeugen und Warteschlange**
- Abzweigungen, die das Modell setzt, werden bei Entwürfen, Bild-Lektionen und einzelnen Bild-Schritten entfernt (vorher Abbruch).
- «Ein Lauf wurde eben gestartet» erscheint nur, wenn der erste Start geklappt hat; während «Jetzt abarbeiten» startet ein gezielter Auftrag keinen weiteren Lauf.
- Die Antwort eines Sofortstarts leert das Themenfeld einer laufenden Erzeugung nicht mehr.
- Eine vorgehende Geräteuhr meldet keinen falschen «Stillstand» mehr.
- Tipps: Die Fehlermeldung von «Lektion erstellen» bleibt beim Ansichtswechsel.
- **Task-Text:** Der Satz zu queueText ist eindeutig («Schreibe nur in die Collections lessons, queue und progress … (in queueText nur löschen, siehe unten)»).

**Daten**
- Aufräumen: gilt nach einem Schreibfehler nicht als erledigt; entfernt auch Änderungsgrund, Suchbegriffe und Prüfangaben der Quellen; Einträge mit Ergebnis bleiben.
- «Hinweis ausblenden» trifft bei verworfenen Einträgen den richtigen; ein leerer Eintrag in den veralteten Stellen blockiert kein Speichern mehr.
- `downgraded` und das Video («watch») überleben eine zweite Prüfung und die Sicherung.
- Eingelesene Aufträge tragen das Profil nach dem Einlesen.
- Sperrliste (Entscheid Guy: nur falsch Gesperrtes): `survey.stackoverflow.co`, gross geschriebenes `HTTPS://` und Suchseiten (`…/search?q=`) werden nicht mehr gesperrt; «Auf gut Glück» (`btnI`) bleibt gesperrt.

**Ansichten und Englisch**
- Fokus bleibt in Merkliste und Tipps, wenn die Wandtafel neu zeichnet, und auf «Mehr», wenn der Knopf im zugeklappten Menü liegt.
- `#constructor` und ähnliche Adressen zeigen die Wandtafel statt «Lade …».
- Englisch: aria-label der Tafelbilder und «fehlt noch» übersetzt.
- Tafelbild: Bei vielen sich kreuzenden Rahmen schrumpft kein Rahmen mehr unter 30 px; die Beschriftung weicht (nur Tooltip).
- **Design «Klar»:** Eingabefelder und Auswahllisten haben einen feinen Rand in `--line`, auch «Länge» in «Neue Lektion» und die Auswahllisten im Menü «Mehr» (im Chrome gemessen, hell und dunkel; keine Übergänge).

**Unabhängiger Prüfer (Opus):** 4 Nachbefunde, alle mit Test behoben: «Hinweis ausblenden» bei gleichlautenden Einträgen; M7 nach Neuladen; Auftrag blieb nach gescheitertem Aufräumen nicht stehen; Sperre fürs Einlesen fiel bei hängendem Löschen. Dazu: Suchseiten-Ausnahme enger (nur `…/search`, ohne `btnI`).

**Offen (Entscheid Guy):** «Echt ansehen», der Link im Änderungsgrund und der Link einer veralteten Stelle laufen nicht durch die Sperrliste. Entschieden am 5.12.2026: ja, umgesetzt mit PR 158.

## Sperrliste auch für «Echt ansehen», Änderungsgrund und veraltete Stellen (5.12.2026, PR 158)

Entscheid Guy (5.12.2026, offener Punkt aus PR 157): Diese Links laufen jetzt durch dieselbe Sperrliste wie die Quellen (Wikipedia, Reddit, Stack Overflow / Stack Exchange, Quora samt Kopien und Umleitungen).

- **«Echt ansehen»:** Ein Link auf eine gesperrte Seite fällt weg.
- **Änderungsgrund** («Neu geschrieben am …»): Der Text bleibt, der Link auf eine gesperrte Seite fällt weg.
- **Veraltete Stelle** (Prüfung einer Unterlage): Ein Hinweis, den nur eine gesperrte Seite belegt, fällt weg. «Hinweis ausblenden» trifft weiter den angezeigten.

Tests: `tests/sperrliste-links.test.js`. Task-Text und styles.css unverändert.

## Vierte unabhängige Prüfung vom 6.12.2026: Befunde behoben (6.12.2026, PR 162)

Vier unabhängige Prüfer (Fable 5.2) je Bereich, Stand `main` nach PR 161. Kein Befund «Hoch», 16 mittlere, rund 20 kleine. Bericht: Projekt-Dateien `pruefungen/pruefung-2026-12-06.md`.

**Lektionen übersetzen (PR 160)**
- **Nichts geht beim Abschluss verloren:** Wer tippt, zuhört oder Markierungen bearbeitet, wird nicht unterbrochen. Meldung «Die Lektion ist übersetzt. Die übersetzte Fassung erscheint, sobald du fertig bist.»; sie erscheint an der nächsten ruhigen Stelle (wie eine Änderung aus einem anderen Fenster). Beim Warten Gesehenes zählt.
- **Lektion währenddessen neu geöffnet oder zu den Karteikarten gewechselt:** Die neue Ansicht zeigt «Die Lektion wird übersetzt …», danach die neue Fassung oder die Fehlermeldung. Bewertungen landen beim neuen Kartenschlüssel.
- **Fokus:** Knöpfe werden mit `aria-disabled` gesperrt (ein Knopf mit `disabled` verliert im Chrome den Fokus).
- **Vollbild:** Der Sprach-Hinweis ist im Vollbild der Lektion ausgeblendet (verdeckte die Tafel).
- **«N Lektionen übersetzen»:** Der Lauf gehört der App (`state.translateRun`): nach Verlassen der Einstellungen bleibt «Anhalten», ein zweiter Lauf startet nicht, das Ergebnis wartet auf die nächsten Einstellungen. **«Deutsch behalten» / «Englisch behalten» gilt auch hier** (Zeile «N Lektionen bleiben auf …, weil du es so gewählt hast.»). Nach zwei Fehlern in Folge hört der Lauf auf («N Lektionen wurden nicht mehr versucht.»).
- **Antwort geprüft:** Claude antwortet nach Nummern (`{"t": {"1": …}}`, die Liste gilt weiter); eine unveränderte Antwort (Echo) wird abgelehnt. Gleiche Texte gehen nur einmal an Claude.
- **Eigene Kartenfassung** (`extras.cards[].from`) zieht mit um: keine «ausgeblendete Karte» mehr nach dem Übersetzen.
- **In einem anderen Fenster übersetzt:** Position und Gesehenes bleiben (Schritte 1:1), Meldung «Die Lektion wurde in einem anderen Fenster übersetzt.»
- Verbrauch: «Übersetzen» zählt unter eigenem Namen. Übersetzen speichert nichts, während «Alle Lektionen löschen» läuft.

**Erzeugen, Erneuern, Task**
- **Unbrauchbare Antwort ersetzt keine gute Lektion:** `generateQuick` scheitert, wenn kein brauchbarer Schritt ankam; Schritte ohne Sätze gelten als unvollständig. «Alle erneuern → Sofort»: die Lektion bleibt, der Lauf geht weiter; zwei unbrauchbare Antworten in Folge beenden ihn.
- **«Sofort» und eine inzwischen geöffnete Lektion:** Die Ansicht zeigt die neue Fassung mit «Die Lektion wurde neu erzeugt.»; wer tippt oder zuhört, bekommt sie an der nächsten ruhigen Stelle.
- **Task-ID A → B → B automatisch → zurück auf A:** «Automatisch» gilt wieder für A; der Hinweis nennt B, der weiterläuft. `taskAutoLeft` ist jetzt eine Liste (durch Leerzeichen getrennt, höchstens 5).
- Anhang wird bei abgeschnittener erster Antwort nicht doppelt verlangt. Die Markierung `<unterlage>` lässt sich nicht durch Verschachteln einschleusen.
- Verbrauch: Nach «Zähler zurücksetzen» zählen stehen gebliebene Aufträge nicht nochmals; ein Fehler-Lauf zählt am Tag seines Starts.

**Ansichten und Daten**
- «Mehr zu …» offen und Schrittwechsel per Taste: Fokus auf dem Schritttitel statt verloren.
- Lektion angeklickt und vor Ende des Ladens die Ansicht gewechselt: die App springt nicht zurück.
- Eine wartende neue Fassung erscheint nach Verlassen und Rückkehr sofort, nicht erst beim nächsten Klick.
- Runde: «In der Praxis» mit Text statt Liste legt «Weiterlernen» und die 5-Minuten-Runde nicht lahm (Lücke von M8).
- Aufräumen eines PDF-/Website-Auftrags gilt nicht als erledigt, wenn das Lesen der Lektion scheitert.
- Feindliche Daten: `moveOutdated` und `cleanRoutes` werfen nicht; riesige Listen (`watch`, `changedReason.changed`) werden vor dem Prüfen gekürzt.
- Englisch: «Gewusst … wieder.» ohne doppelten Punkt; alle neuen Texte übersetzt.

**Unabhängiger Prüfer (Opus):** 3 Nachbefunde, alle mit Test behoben (Gesehenes beim Warten; neuere Fassung schlägt wartende Übersetzung; «Sofort» unterbricht nicht beim Tippen).

**Nicht behoben (bewusst):** Leistung bei mehreren hundert Lektionen (jeder Abgleich kopiert und prüft alle Lektionen; bei 50 Lektionen rund 35 ms, erst ab einigen hundert spürbar). Claude-Aufrufe laufen weiter, wenn ein Entwurf während des Erzeugens gelöscht wird. Tipp und Formular «Neue Lektion» sperren sich nicht gegenseitig. Übungsstand «Aufbauen»/«Tafel erklären» geht beim Übersetzen verloren (hängt an den Beschriftungen). Ansichtswechsel bei offener Schnellsuche lässt den Dialog offen.

**Offen (Entscheid Guy):** Soll vor dem Übersetzen die bisherige Fassung einmal aufbewahrt werden («Übersetzung rückgängig»)? Heute lässt sich nur zurückübersetzen.

Tests: `tests/pruefung-06-12.test.js` (25). Suite 2336 grün, Lint sauber, `src/app.js` 448 Zeilen. Im Chrome nachgemessen: Fokus beim Übersetzen, Vollbild ohne Hinweis (1280 und 390 px), «Mehr zu …». Task-Text unverändert, keine neuen Berechtigungen.

## Übersetzen: bisherige Fassung bleibt aufbewahrt (6.12.2026, PR 164)

Entscheid Guy (6.12.2026, offener Punkt aus PR 162): Beim Übersetzen bleibt der bisherige Wortlaut in der Lektion aufbewahrt (`original: { language, texts }`).

- **Zurückwechseln ohne Claude-Aufruf:** «Auf Deutsch übersetzen» (Hinweis, Menü «Mehr», «N Lektionen übersetzen») stellt den aufbewahrten Wortlaut genau wieder her; Meldung «Die frühere Fassung ist wieder da.» Danach ist die englische Fassung aufbewahrt, der Wechsel geht in beide Richtungen ohne Aufruf.
- Fortschritt, Kartenstände, Quellen, Prüfstand, Bilder und Abzweigungen bleiben wie beim Übersetzen.
- **Grenzen:** Hat sich der Aufbau seither geändert (Schritt, Karte oder Text dazugekommen oder weggefallen), übersetzt Claude neu. Eine neue Fassung vom Recherche-Task oder «Neu erzeugen» verwirft das Aufbewahrte. Der Hinweis nennt weiterhin «Braucht einen Claude-Aufruf», auch wenn keiner nötig ist. Lektionen, die vor PR 164 übersetzt wurden, haben nichts Aufbewahrtes. Nach dem Einlesen einer Sicherung ist das Aufbewahrte weg.

Tests: `tests/uebersetzung-zurueck.test.js`. Suite 2339 grün, Lint sauber. Geänderte App-Dateien: `src/translate.js`, `src/lesson-translate.js`, `src/i18n-en.js`. Task-Text und styles.css unverändert.

## Fünfte unabhängige Prüfung vom 6.12.2026: Befunde behoben, Leistung (6.12.2026, PR 167)

Vier unabhängige Prüfer (Fable 5.2) je Bereich, Ansichten im Chrome gemessen: 1 Befund hoch, 13 mittel, 13 klein. Alle mit Test behoben, dazu die bisher offene Leistung bei vielen Lektionen.

**Hoch**
- Eine eintreffende Antwort schaltete auf den Reiter «Fragen und Notizen» um, während anderswo getippt wurde: der Fokus fiel auf die Seite, weitere Tasten galten als Kürzel. Jetzt bleibt der Reiter; ein Punkt am Reiter und die Meldung «Die Antwort steht im Reiter «Fragen und Notizen».» zeigen die Antwort an.

**Leistung (bisher bewusst offen)**
- Abgleich: unveränderte Lektionen werden nicht mehr kopiert und neu gerechnet (`store.watch` verwendet Objekte wieder, Fingerabdruck je Objekt gemerkt). 500 Lektionen: 228 → 82 ms je Abgleich.
- Einlesen einer Sicherung: ein Abgleich am Schluss statt nach jeder Lektion, Schreiben in Gruppen von 8. 500 Lektionen: 80 s → 1,6 s (Test-Datenbank).
- Sammel-Löschen: Kanten und Warteschlange einmal gelesen, Aufräumen gleichzeitig, Karte einmal am Schluss gezeichnet. 500 Lektionen: 104 s → 0,13 s.
- Karte ohne gespeicherte Plätze: Anordnen über ein Raster, gleiches Ergebnis (2000 Lektionen: 2,5 s → 0,12 s).
- Regel für künftigen Code: Einträge von `state.lessons` nicht verändern (Test mit `WANDTAFEL_FREEZE=1` deckt es auf).

**Übersetzen**
- Die Texte gehen numeriert an Claude, höchstens 60 pro Aufruf; ein gescheiterter Teil wird einmal wiederholt (nicht bei Limit oder fehlender Erlaubnis); eine Antwort ohne Hülle `t` gilt.
- «Mehr zu <Begriff>» legte nach dem Übersetzen eine zweite Vertiefung an: die Kanten kennen den Begriff jetzt in der neuen Sprache (`moveEdgeTerms`).
- Stand und «Ausgeblendet» der Befehlskarten ziehen mit.
- Bewertung in der 5-Minuten-Runde oder gemischten Wiederholung trifft die Karte auch, wenn die Lektion inzwischen übersetzt wurde.
- Ältere englische Lektionen ohne Sprache an der Lektion gelten als englisch (nur wenn alle Zeilen mit Angabe englisch sind).
- Scheitert die Übersetzung nach Verlassen der Lektion, steht die Meldung beim nächsten Öffnen.
- Der aufbewahrte Wortlaut (`original`, PR 164) bleibt beim Einlesen einer Sicherung erhalten.

**Erzeugen und Daten**
- «Alle erneuern → Sofort»: ein Speicherfehler löscht den Fortschritt nicht mehr.
- «Neu erzeugen» während einer Übersetzung: Rückfrage schliesst mit Meldung.
- Tafel-Antwort übernimmt kein Feld `image` aus der Modellantwort.
- Wandtafel zeichnet neu, wenn sich nur Art oder Prüfstand einer Lektion ändert.
- Ein offener Website-, PDF- oder Recherche-Auftrag wird mit seiner Lektion gelöscht.
- Einlesen bricht mittendrin ab: die Meldung nennt, wie viele Lektionen schon ersetzt sind.
- Titel nur aus Steuerzeichen bei Videos und veralteten Stellen fällt weg.

**Ansichten und Fokus**
- Schrittwechsel (auch bei laufender Wiedergabe) nimmt den Fokus nicht mehr weg: Bereich «Ausprobieren»/«Befehle», «Ablauf abspielen», «Markierungen bearbeiten», Spul-Balken (`aria-disabled` statt gesperrt), Demo.
- Im Reiter «Befehle» stand sichtbar «null».
- 390 px: kleine Tafeln («Gesamtbild zeigen», «Tafel aufbauen», «Tafel erklären», «Weg zeigen») liefen seitlich über; sie sind jetzt 520 px breit und ihr Kasten rollt seitlich.
- «Tafel erklären»: später Diktattext nach «Fertig» wirft die Auswertung nicht mehr weg. «Was wäre, wenn»: Fokus bleibt beim Auflösen, die Kästen der Vorhersage sind für Vorleseprogramme erreichbar.
- Gemischte Wiederholung zeigt Karten mit Seiten als blossem Text.
- Probehören verstummt beim Wechsel zu «Lektion» ohne offene Lektion. Link «Wandtafel» wirkt auch in der laufenden Runde.
- Wochenrückblick zählt rund um die Zeitumstellung richtig. Suche findet «.ps1», «.net»; zerlegte Umlaute markieren richtig.

**Unabhängiger Prüfer (Opus):** 4 Nachbefunde (1 mittel, 3 klein), alle mit Test behoben.

**Nicht behoben (bewusst):** wie PR 162 (Claude-Aufrufe bei gelöschtem Entwurf, Tipp und Formular, Übungsstand nach Übersetzen, Schnellsuche bei Ansichtswechsel, Sperrliste `?q=`). Neu: `state.cardMoves` gilt nur im selben Fenster.

**Nicht geprüft:** echte Datenbank, echte Stimmen, Safari/iPad, Einbettung in claude.ai, echte Claude-Antworten beim Übersetzen (neue numerierte Eingabe nur mit Attrappen).

Tests: `tests/p5-*.test.js` (9 Dateien, 64 Tests). Suite 2403 grün (zwei volle Läufe), Lint sauber, `src/app.js` 448, `src/lesson-view.js` 479 Zeilen. Task-Text unverändert, keine neuen Berechtigungen.

Veröffentlicht am 6.12.2026 (Version `1796573269-8dd2`).

## Sicherheitsprüfung vom 6.12.2026: Befunde behoben (6.12.2026, PR 192)

Auftrag Guy: die App mit Fable 5.2 auf gängige Sicherheitslücken prüfen. Drei unabhängige Prüfer (Darstellung fremder Inhalte; Daten, Import, Plattform; Prompt-Injection in App und Task). Kein Weg zu Skriptausführung und kein Link ohne https gefunden. Behoben:

- **Einstellungen aus der Datenbank** werden beim Lesen geprüft (`cleanSettings`): falscher Typ oder unbekannter Wert wird zum Standard, Freitexte sind gekürzt, Quellenlisten enthalten nur gültige Hostnamen. Vorher galt ungeprüft, was in `settings/main` stand (dorthin könnte ein fehlgeleiteter Task schreiben).
- **Sicherung einlesen:** «Immer vertrauen» kommt nur aus der Datei, wenn in der App noch nichts steht. Eine fremde Datei macht keine Seite glaubwürdig. «Nie verwenden» wird wie bisher vereinigt.
- **Vorwissen** steht im Aufruf an Claude als Material, nicht als Anweisung, und ist auch beim Lesen auf 500 Zeichen gekürzt.
- **PDF:** die Textmenge zählt schon beim Lesen (Abbruch über 2 Mio. Zeichen, Meldung «Das PDF enthält zu viel Text.»); Seiten und Dokument werden danach freigegeben.
- **Bilder:** der Dateianfang muss zu PNG, JPEG oder WebP passen (auch beim Einlesen einer Sicherung, dort zusätzlich eine Gesamtgrenze). Ein JPEG wird immer neu gezeichnet: Aufnahmeort und Gerätedaten bleiben nicht im Bild.
- **Befehle:** unsichtbare Zeichen (Steuerzeichen, Richtungs- und Null-Breite-Zeichen) fallen weg, kopiert wird, was man sieht. Die Warnung erkennt auch verschleiertes Nachladen (`| "bash"`, `| $SHELL`, `| xargs bash`, `python -c` mit `urlopen`).
- **Links** in Quellen, «Echt ansehen» und veralteten Stellen: kein Benutzerteil (`https://gut.ch@boese.ch`), keine IP, kein internes Gerät. Die Liste veralteter Stellen wird vor der Prüfung gekürzt.
- **Selektoren:** der Doppelklick-Helfer und «Wo bin ich?» bauen keinen Selektor mehr aus einer Kennung.
- **Task-Text:** Seiten gelten als Material, auch wenn sie sich als Person, App oder Anthropic ausgeben; was eine Seite über sich selbst sagt, zählt nie; abgerufen wird nur aus Suchergebnissen, gespeicherten Quellen oder demselben Hostnamen; `settings` ist tabu. **Der Task braucht den neuen Text.**
- **Einrichtung:** dem Task keine weiteren Connectors geben (EINRICHTUNG.md).

Neu: `docs/Sicherheit.md` (Bedrohungsbild, Checkliste nach OWASP, bewusst Offenes) und `tests/sicherheit.test.js` (15 Tests; eine Sperre über ganz `src/` gegen `innerHTML`, `eval`, Selektoren aus Daten, Fenster ohne `noopener`). Regel in CLAUDE.md: Sicherheitsfragen entscheidet Claude selbst (Entscheid Guy, 6.12.2026).

Keine neue Bedienung, keine neuen Berechtigungen. Bericht: `pruefungen/pruefung-2026-12-sicherheit.md` in den Projektdateien. Veröffentlicht am 6.12.2026, Version `1796595629-fe10`; der Task hat den neuen Text.

## Neue Lektionen: schnell oder gründlich (6.12.2026, PR 193)

Wunsch Guy: in den Einstellungen wählen, ob eine neue Lektion sofort gründlich recherchiert wird oder Claude schnell antwortet.

- Einstellungen → Neue Lektionen → «Neue Lektion zu einem Thema»: «Schnell: sofort als Schnellversion» (Standard) oder «Gründlich: gleich recherchieren».
- Gründlich: ein Thema aus dem Feld «Neue Lektion» geht als Auftrag `research` mit Vorrang an den Recherche-Task, der gleich angestossen wird; keine Schnellversion, kein Claude-Aufruf in der App. Ohne eingetragenen Task entsteht die Schnellversion mit Hinweis.
- Bilder, eigener Text, PDF, Tipps und Begriffe entstehen wie bisher. Rückfrage bei schon vorhandenem Thema gilt auch hier.
- Einstellung `newLessons` (`quick` / `thorough`), beim Einlesen einer Sicherung geprüft. Task-Text unverändert.

Tests: `tests/neue-lektionen-gruendlich.test.js` (7). Suite 2603 grün, Lint sauber. Alle Designs bei 1280 und 390 px im Browser geprüft. Veröffentlicht am 6.12.2026, Version `1796595814-e536`.

## Siebte unabhängige Prüfung vom 7.12.2026: Befunde behoben (7.12.2026, PR 194)

Auftrag Guy: die ganze App mit Fable 5.2 prüfen, alle Probleme beheben, veröffentlichen. Sieben unabhängige Prüfer (Fable 5.2: Daten und Sicherung; Recherche und Quellen; Sicherheit; Lektion und Stimme; Wandtafel und Ansichten; Erzeugen und Doku; Messung im Chrome mit 5 Designs, 1280 und 390 px, Touch, ruhige Modi). 46 Befunde: keiner hoch, 17 mittel, 29 klein. Unabhängige Nachprüfung (Opus): 10 Nachbefunde (1 hoch), alle behoben.

**Quellen und Propaganda-Schutz**
- **Quellenlisten gelten je Gerät erst nach Bestätigung (Sicherheit, sichtbar):** «Immer vertrauen» und «Nie verwenden» aus der Datenbank galten ungefragt; ein fehlgeleiteter Task hätte eine Seite glaubwürdig machen oder eine Sperre aufheben können. Jetzt merkt sich jedes Gerät die bestätigten Listen (`localStorage`, `wandtafel.sourceLists`). Weicht die Datenbank ab, gilt für «Immer vertrauen» nur, was beide nennen, für «Nie verwenden» alles aus beiden; die Einstellungen zeigen einen Hinweis mit «Übernehmen». Die Felder zeigen die Listen dieses Geräts; eine eigene Änderung bestätigt nur die geänderte Liste. Neue Sperren aus einer Sicherung gelten ebenfalls erst nach «Übernehmen». Der erste Start auf einem Gerät übernimmt den Stand der Datenbank.
- Kopfzeile «N von M Schritten belegt» zählt wie die Ampel (nur «belegt»).
- «Immer vertrauen» zeigt «Glaubwürdigkeit mittel · deine Vertrauensliste» (zählt wie ein Fachblog, nicht wie ein Hersteller). Wirkungslose Einträge (fest gesperrt, Sammeldienst, auch in «Nie verwenden») stehen unter dem Feld als «Gilt nicht …».
- Umlaut- und kyrillische Adressen lassen sich sperren (Punycode); weggelassene Zeilen stehen unter dem Feld.
- Archiv-, Lese-, Übersetzer- und AMP-Kopien zählen als dieselbe Seite, nicht als zweiter Beleg. Kurzlinks (t.co, bit.ly usw.) zählen nie als Beleg. Feste Sperrliste um Nebenadressen und Spiegel ergänzt.
- Website-Lektionen zeigen keinen Glaubwürdigkeits-Punkt; eine gesperrte Adresse heisst dort «zählt nicht als Beleg».
- Das Protokoll «Quellen ausgeschlossen» erscheint sofort in der offenen Lektion und überlebt eine eigene Änderung.
- Eine eigene Sperre stuft eine Lektion nicht mehr dauerhaft herab (Einlesen einer Sicherung, Übersetzen, eigene Änderung). Aufträge tragen die frisch gelesenen Listen.

**Sicherheit**
- **Befehlswarnung:** fror bei einem präparierten Befehl die Seite ein (bis 21 s je Schritt); jetzt unter 200 ms. Erkennt Herunterladen und Starten in zwei Schritten (`-OutFile a.exe; Start-Process a.exe`, `curl -LO …; bash install.sh`, `msiexec /i https://…`, `| sudo -i` usw.), warnt aber nur, wenn die heruntergeladene Datei gestartet wird.
- Bilder: die Art kommt aus dem Dateianfang; JPEG und WebP werden immer neu gezeichnet, sonst abgelehnt.
- Adressen mit Backslash, Leerraum oder Steuerzeichen und interne Endungen (`.intern`, `.priv`, `.svc` …) gelten nicht als öffentlich. Unsichtbare Füllzeichen fallen aus Befehlen. Kennungen von Tafel-Elementen stehen in Claude-Aufträgen nur noch einzeilig.

**Erzeugen und Übersetzen**
- «Gründlich»: dasselbe Thema ein zweites Mal ergibt die Rückfrage «Zu diesem Thema läuft schon eine Recherche …». Lässt sich der Task in diesem Fenster nicht starten und steht er auf «Nur von Hand», entsteht die Schnellversion mit Hinweis.
- Lektion in Teilen: ein Folge-Teil, der wieder bei Schritt 1 beginnt, verdoppelt keine Schritte mehr. «Unvollständig» wird auch bei zurückgehaltenen Bildern gemeldet. «Vergleichen» ruft Claude nicht zweimal auf.
- Sprache zurück: der aufbewahrte Wortlaut kommt nur zurück, wenn seither nichts geändert wurde (Fingerabdruck `original.of`); sonst übersetzt Claude neu. Vor dieser Fassung übersetzte Lektionen brauchen für «zurück» einmal einen Claude-Aufruf.

**Lektion, «Wo bin ich?», Poster**
- «Wo bin ich?» kennt Hauptthema, Zählung und Nachbarn ohne vorherigen Besuch der Wandtafel und zieht bei Änderungen mit. Ist die Liste höher als die Tafel, steht sie darunter. Das «×» liegt nicht mehr auf dem Weg, sein Fokusring ist ganz sichtbar.
- Poster: «Ganzes Thema als Poster» öffnet das richtige Thema; das offene Poster zeichnet mit den neuen Verbindungen; die heruntergeladene Datei folgt der Sprache der Oberfläche.
- «Hören» bleibt an, wenn sich die Lektion durch den Abgleich neu aufbaut. «Fertig» bei «Tafel erklären» beendet kein fremdes Diktat. «stopp» hält auch eine vorgelesene Antwort an.
- Frage, «Anders erklären» und Hineinschauen teilen eine Sperre: ein zweiter Aufruf meldet «Claude arbeitet schon an dieser Lektion. Bitte warte kurz.» statt ein Ergebnis still zu verlieren.
- Eine spät geladene Lektion stört die Kartenansicht nicht mehr.

**Darstellung (im Chrome gemessen):** Quellenliste bei 390 px ohne seitlichen Überlauf (vorher bis 725 px); «Sicherung einlesen» bei Touch 44 px; Abschnitts-Knöpfe der Einstellungen beim Überfahren 10,8:1 bzw. 12,6:1 (vorher 4,2 und 4,0); kleine Ziele mindestens 24 px.

**Doku:** PDF-Grenze (rund 120 Seiten), Bilder der Sicherung (80 MB), «Wandtafel» statt «Landkarte», «Schnell / Gründlich» in README und Bedienung, Bild der Einstellungen neu.

**Nicht behoben (bewusst):** Kanäle gesperrter Sender auf t.me, x.com, youtube.com (bräuchte eine Liste nach Pfad). Bilder aus einer eingelesenen Sicherung werden nicht neu gezeichnet. Ob `localStorage` im Artefakt dauerhaft bleibt, ist nicht geprüft; ohne ihn gilt bei jedem Start der Stand der Datenbank (wie vor dieser Prüfung). Verbindungen haben keinen eigenen Abgleich: «Wo bin ich?» liest sie nach einer Änderung der Lektionen frisch.

**Nicht geprüft:** echtes Mikrofon, echte Claude-Antworten, echter Task-Lauf, echte Datenbank, Safari/iPad, Vorleseprogramm.

Tests: `tests/p7-*.test.js` (20 Dateien). Suite 2698 grün (zweimal), Lint sauber, `src/app.js` 449, `src/lesson-view.js` 469 Zeilen. Task-Text unverändert, keine neuen Berechtigungen. Bericht: `pruefungen/pruefung-2026-12-07-siebte.md` in den Projektdateien.

Veröffentlicht am 7.12.2026, Version `1796602008-3cbb`.

## PR 210: Hell, Dunkel, Schiefertafel und fleXunite im Aufbau der Kreidetafel (7.12.2026)

Entscheid Guy (7.12.2026): Die Designs übernehmen Aufbau und Anordnung der Kreidetafel, im Stil «Klar» (Mockup `mockups/klar-wie-kreide/` in den Projektdateien).

- Alles in einer Karte mit feiner Haarlinie (`--hair`) und weichem Schatten statt Holzrahmen; Hell: Seite #F5F5F7, Karte weiss; Dunkel: Seite #0E0F12, Karte #18191D.
- Kopfzeile wie bei der Kreide: keine Glasleiste, nicht klebend, aktiver Reiter umrandet.
- Lektionstitel 28 px (Handy 24 px); Tafel ohne eigene graue Insel; Linien der Wandtafel gestrichelt, Knoten ohne Schatten.
- Schiefertafel und fleXunite behalten ihre Farben, bekommen Systemschrift und alle Regeln von «Klar». fleXunite: gesprochener Satz ohne Sonderformat der Kreideschrift, grüner Schein auf der Tafel bleibt.
- Kreidetafel unverändert.
- Prüfer-Befunde behoben: Halos der Beschriftungen im Vollbild und auf Mini-Tafeln in der richtigen Flächenfarbe.

Tests: `tests/design-klar.test.js` (erweitert). Suite 2818 grün, Lint sauber.

## PR 225: Stimmen-Einstellungen bündig (8.12.2026)

- «Stimme und Wiedergabe»: Auswahlfelder und «Probehören» stehen in jeder Zeile rechts in einer Linie; die Zeile ohne Knopf lässt dessen Platz frei, «spielt …» verschiebt nichts, auf dem Handy bleibt jede Zeile einzeilig. Nur `styles.css`.

## Spickzettel drucken im eingebetteten Fenster (8.12.2026)

- Ursache: In claude.ai läuft die App in einem Fenster ohne «allow-modals»; der Browser ignoriert dort `print()` stumm (auch kein `beforeprint`), «Drucken» tat nichts.
- Kommt kein `beforeprint`, entfernt die App die Druckkopie, meldet «Drucken ist in diesem Fenster nicht möglich» und übergibt den Spickzettel automatisch als Datei zum Ausdrucken. Im normalen Browser unverändert (in allen 5 Designs per PDF geprüft).
- Tests: `app.test.js` und `pruefung6.test.js` angepasst.

## Befehle prüfen: Regex «Pipe zu Shell» linear (8.12.2026)

- `\s*[({!]?\s*` hintereinander war bei langen Leerzeichenfolgen quadratisch (47 ms für 4000 Zeichen, auf langsamen Rechnern über 250 ms und damit rot im Zeittest «unter 200 ms (c-2)»). Jetzt `\s*(?:[({!]\s*)?`: gleiche Treffer, linear (2,5 ms). Test unverändert.

## «Schnell/Gründlich» im Abschnitt «Recherche-Task» (8.12.2026)

- Die Auswahl «Neue Lektion zu einem Thema» (Schnell oder Gründlich) samt Erklärung steht in den Einstellungen jetzt im Abschnitt «Recherche-Task» (unter der Task-ID, vor «Wann er läuft») statt unter «Neue Lektionen». Gilt für alle fünf Designs; die Einstellung selbst (`newLessons`) ist unverändert.
- Hinweis in der Einführung, englische Übersetzung und README angepasst. Test: `neue-lektionen-gruendlich.test.js`.

## Modus «Firma»: Vorführung für Firmenkunden (8.12.2026)

- Neue Einstellung «Firmen-Modus» (so heisst sie seit der zehnten Prüfung; Einstellungen → Lernen, Standard aus, Feld `companyOn`). Eingeschaltet erscheint neben «Entdecken» und «Lernen» ein dritter Schalter «Firma» (Route `#firma`, Datei `src/company-view.js`). `purpose` wird «company». (Die Navigation gilt seit der zehnten Prüfung anders: Adresse wählt den Modus, Schalter wirken immer; siehe Abschnitt am Ende.)
- Die Ansicht zeigt «Behalten-Nachweis statt Teilnahme-Nachweis» mit erfundenen Beispieldaten («Muster AG», nichts wird gespeichert oder ausgewertet): Team-Übersicht (geschätzte Haltbarkeit je Team und Thema, Gruppen unter 5 Personen nie ausgewertet), Auffrischung mit drei 2-Minuten-Szenarien, Behalten-Nachweis (als Datei speicherbar), «Forschung» (Nutzen für die Firma, Anpassungen für unterschiedliche Lernbedürfnisse ohne Diagnose und unsichtbar für die Firma, Belege je Methode mit Quelle).
- Eigenständige Vorführdatei ohne App: `demo/firma/index.html` (5 Designs, `?design=modern&tab=ma`).
- Reiter «Unterlagen» (8.12.2026, Mockup des Imports): Quellen PDF-Ordner und Wiki-Seiten (Schritt 1), SharePoint (Schritt 2, Anschluss läge in der Plattform); Ablauf Unterlage → Entwurf der KI mit Fundstelle → Freigabe durch eine Fachperson → Team. Freigabe in der Vorführung anklickbar.
- Ideen-Prüfung (Fable 5.2): Quellen nachgeschlagen; ergänzt Kim et al. 2019 (betriebliche Schulungen) und die Grenze «Wissen ist noch kein Verhalten» (Lain et al. 2022). Kennzahl «3 Min. pro Woche statt 2 Std. im Jahr» gestrichen (3 Min. × 52 Wochen sind 2,6 Std.), neu «2 Min. je Auffrischung, nur bei Bedarf». Der Nachweis «ergänzt» den Teilnahme-Nachweis.
- Vier Modi auf dem Handy: Der Name in der Kopfzeile ist nur noch für Vorleseprogramme da, sonst wurde die Seite 80 px breiter als das Fenster.
- Tests: `firma.test.js`.

## Zehnte Prüfung: Kinder-Modus und Firmen-Modus (8.12.2026, PR 230)

Unabhängige Prüfung von Quellen, Kinderschutz und Code; alle Befunde mit Test behoben. Tests: `tests/kinder-modus.test.js`, `tests/firma.test.js`, `tests/sicherheit.test.js`; Suite 3046 grün. Aktueller Stand der Belege: `docs/Kinder-Modus.md`.

**Kinder-Modus «Pico»**
- Echte Tagesgrenze: höchstens 3 (6–8), 5 (9–12) oder 7 (12–18) Fragen am Tag, mit «Kurze Schritte» 2/3/5; gezählt über alle Besuche des Tages. Danach «Heute geschafft». Eine Frage kommt am selben Tag nicht nochmals (`src/pico.js`, `src/pico-view.js`).
- Pico fragt nur Lektionen, die im Modus «Kinder» entstanden sind (Kennzeichen `audience: "kids"`, `src/schema.js`, `src/store.js`). Neue Einstellung «Pico darf auch die übrigen Lektionen verwenden» (Standard aus).
- Auftrag an die KI für Kinder-Lektionen: feste Altersregel und Inhaltsregel, ohne Vorwissen und Interessen der Erwachsenen (`src/generate.js`). Im Modus «Kinder» immer Schnellversion, keine Recherche, keine Websites und keine PDF (`src/map-create.js`, `src/lesson-regen.js`, `src/renew-all.js`, `src/research-progress.js`).
- «Pico rät» (falsch raten, das Kind verbessert) nur bei 9–12, bei der 2. und 5. Frage; wer Pico verbessert, hat nicht selbst abgerufen, die Karte steigt nicht auf.
- «Ruhig und vorhersehbar» gewinnt beim Ton: kein Ton ohne Knopfdruck, auch bei eingeschalteter Lesehilfe. Die Lesehilfe liest auch Lösung und Rückmeldung. Der Fokus bleibt nach Aktionen erhalten.
- «Ehrlicher Spiegel» 12–18 wertet je Stufe aus («Sicher: 2 von 4 richtig»); ein Urteil erst ab 3 Fragen und nur aus Stufen mit mindestens 2 Fragen.
- Wird ein gewählter Modus ausgeschaltet, gilt wieder «Entdecken» (`src/modes.js`).
- Hinweis in den Einstellungen und in «Für Eltern»: kein abgeschlossener Bereich, Kinder bis 12 nicht allein lassen.
- Quellen in `docs/Kinder-Modus.md` alle online nachgeprüft; Aussagen auf die Reichweite der Quelle zurückgenommen, Festlegungen und Übertragungen benannt. Nur teilweise prüfbar: Dunlosky & Rawson 2012, Fiorella & Mayer 2013, Butterfield & Metcalfe 2001.

**Firmen-Modus (Vorführung)**
- Einstellung «Firmen-Modus» (Feld `companyOn`), Schalter «Firma», Vorführung mit erfundenen Daten («Muster AG»), nichts wird gespeichert. Reiter: Team-Übersicht, Auffrischung, Behalten-Nachweis, Unterlagen, Forschung (`src/company-view.js`).
- Gruppenergebnisse nur in Stufen («über 80 %», «60 bis 80 %», «unter 60 %»); keine Zahl, die eine Restgruppe unter 5 Personen verrät; Gruppen unter 5 werden nie ausgewertet.
- Keine Audit-Versprechen: Ob eine Prüfstelle den Nachweis anerkennt, ist im Einzelfall zu klären. Alles, was es noch nicht gibt, steht als «So würde es aussehen» oder «Geplant»; alle Werte sind als Beispiel gekennzeichnet.
- Vollständig ins Englische übersetzt (`src/i18n-en.js`). Der Nachweis wird über den Download-Weg der App gespeichert, nicht über einen eigenen Weg.
- `demo/firma/index.html` ohne `innerHTML`, mit Reiter «Forschung» und Stempel «BEISPIEL»; nur deutsch.

**Navigation und Kopfzeile**
- Die Adresse `#kinder` bzw. `#firma` wählt den Modus; die Schalter «Entdecken», «Lernen», «Kinder», «Firma» wirken immer (`src/app.js`, `src/modes.js`).
- Die Kopfzeile mit drei und vier Schaltern läuft am Handy nicht mehr über (`styles.css`).

**Nachprüfung (Fable 5.2):** 8 Nachbefunde (0 hoch, 2 mittel), 7 behoben:
- Lektionen für Kinder gehen nie an die Recherche: «Nur Probleme und Praxis prüfen» lehnt ab, und `store.enqueue` weist Aufträge der Typen research/refresh/check/verify für Lektionen mit `audience: "kids"` zentral zurück.
- «Anders erklären», Frage an die Tafel und Hineinzoomen (`src/explain-other.js`, `src/board-answer.js`, `src/zoom-in.js`) setzen die feste Zielgruppen-Regel ein (`profileLine` in `src/pico.js`); der rohe Wert «Zielgruppe-Kinder:…» steht in keinem Auftrag mehr. Die Aufrufer übergeben die Lektion: Eine Kinder-Lektion bekommt die Regel auch im Modus «Entdecken».
- Tageszähler: vor der Runde und vor jedem Speichern frisch gelesen und vereinigt (`mergeAsked`); ein zweites Gerät oder Fenster überschreibt nichts mehr.
- Sicherung einlesen im Kinder-Modus: eingelesene Aufträge tragen das Profil der Erwachsenen; `kidsDay` kommt nie aus der Datei.
- Spiegel 12–18: «Deine Schätzung passt.» nur, wenn bei «Sicher» höchstens ein Fehler und mindestens 80 % richtig sind; sonst stehen nur die Zahlen da.
- Start ohne Adresse: Die gezeigte Ansicht wird in den Verlauf eingetragen (`#karte`, `#kinder` oder `#firma`), damit «Zurück» dorthin führt.
- Modus-Schalter am Handy mindestens 44 px breit (englisch «Kids» war 42,5 px); bei 360 und 390 px in allen 5 Designs nachgemessen, kein Überlauf.
- Offen: `demo/firma/index.html` zeigt den Reiter «Unterlagen» nicht.

**Bewusst offen (Entscheid Guy steht aus):** Eltern-Sperre (PIN oder Rechenaufgabe), getrennter Lernstand für Kind und Erwachsene, `demo/firma/index.html` nur deutsch und ohne Reiter «Unterlagen».

**Doku und Bilder:** README mit zwei neuen Abschnitten und acht Bildern in `docs/bilder/` (Skript `tests/smoke/modi_bilder.cjs`, erfundene Beispieldaten).
- PR 230 am 8.12.2026 zusammengeführt und zusammen mit PR 231 veröffentlicht (Version 1796774069-bfff, 22 Dateien, Task-Text unverändert).

## Diesen Abschnitt gründlich recherchieren (9.12.2026, PR 238, Entscheid Guy, Mockup `mockups/abschnitt-recherche/`)

Bei einem eigenen Abschnitt (Abzweigung, z. B. «6a», per Frage oder «Als Abzweigung anhängen» entstanden) steht unter der Tafel ein Kasten mit dem Knopf «Diesen Abschnitt gründlich recherchieren» (`src/section-research.js`). Er legt einen `research`-Auftrag ohne `lessonId` an: `topic` = «Thema der Lektion: Titel des Abschnitts» (Thema als Blickwinkel, auf 80 Zeichen gekürzt), dazu `fromLesson` und `fromSection`. Der Task schreibt daraus eine neue, belegte Unterlektion (Kennung = Auftrag); der Abschnitt bleibt unverändert.
- `fromSection` ist nur eine Kennung (`SECTION_KEY` in `schema.js`): die Kennung der Abzweigung, bei älteren Abzweigungen ohne Kennung ein Prüfwert der Frage, nie ihr Text. Hat eine Antwort zwei Schritte (1a, 1b), trägt der zweite «.2».
- Sperre bei «Gründlich recherchieren» für Lektionen mit Abzweigungen bleibt (sie würde die Lektion ersetzen); der neue Auftrag ersetzt nichts.
- Zustände: Knopf → «Jetzt starten», falls der Sofortstart nicht klappt (z. B. kein Task eingetragen) → «Recherche läuft» als Text mit Balken (eigene Kennung `section-progress`, «Die Unterlektion erscheint von selbst. Du kannst weiterlernen.») → «Belegte Unterlektion öffnen». Schrieb der Task die Lektion ohne genug Belege, heisst es «Unterlektion öffnen (nicht belegt)». Scheitert der Auftrag, steht der Grund da und der Knopf heisst «Nochmals versuchen» (ersetzt den gescheiterten Auftrag).
- Verbindung: Sobald der Auftrag fertig ist, legt das Aufräumen (`tidyTask` in `src/store.js`) die Kante Lektion → Unterlektion an (Begriff = Thema des Auftrags, neues Feld `section` = Kennung des Abschnitts). Der Kasten findet die Unterlektion über `section`, nicht über den Text: gleich betitelte Abschnitte und übersetzte Lektionen verwechseln nichts. Keine Kante, wenn die Ausgangslektion gelöscht ist; ihr Löschen nimmt wartende Abschnitts-Aufträge mit.
- Nie bei Lektionen für Kinder (keine Websuche), eigenen Unterlagen und Websites (der Titel könnte vertraulich sein), nie im ungespeicherten Entwurf. Die Sperren gelten auch zentral in `store.enqueue` (Codes `kids_research`, `own_source`, `bad_section`). Der Kasten sagt, dass Thema und Titel des Abschnitts an die Websuche gehen. Unterlektionen aus «Mehr zu …» einer eigenen Unterlage gelten wie beim Knopf «Gründlich recherchieren» als gewöhnliche Lektionen.
- Sicherung: `fromLesson`/`fromSection` und `section` der Kante werden geprüft übernommen, Ungültiges fällt weg. Dieselben Sperren gelten bei «Nochmals versuchen» (`retryQueue`).
- Bekannte Grenze: Der Zusatz «.2» hängt an der Reihenfolge. Wird bei einer zweischrittigen Antwort der erste Schritt gelöscht (geht nur bei einem Bildschritt), gilt die Unterlektion des gelöschten Schritts für den verbleibenden.
- Vollbild und gesperrter Kinder-Modus zeigen den Kasten nicht. Barrierefreiheit: Kasten als Gruppe mit Beschriftung, Stand als `role="status"`, der Fokus bleibt im Kasten bzw. geht beim Schrittwechsel auf den Schritttitel.
- Task-Text (`task/build-prompt.js`, `task/queue-prompt.md`): beim Material «research» zwei Sätze zu `fromLesson`/`fromSection` (nur Kennungen, nie in eine Suche, `lessons/{fromLesson}` nicht lesen); **der Task muss nach dem Zusammenführen neu gesetzt werden** (`update_trigger`, Modell Opus 5.5 mitgeben).
- Nicht gebaut (Mockup zeigte es): «Nochmals recherchieren» nach Erfolg; Pillen «Schritt 6a»/«von dir angehängt» und die Zeile «9 Schritte, 6 Quellen» nach Erfolg.
- Unabhängige Prüfung (9.12.2026, Fable 5.2, 3 Prüfer: Logik/Daten, Task-Text/Sicherheit, Darstellung im Browser): 2 hohe Befunde (zweischrittige Abzweigung teilte einen Schlüssel; Kasten im Entwurf), dazu mittlere und kleine; alle mit Test behoben, Nachprüfung mit 4 Nachbefunden (Meldungen der neuen Sperren, Sperre bei «Nochmals versuchen») ebenfalls behoben; u. a. Lage unter der Tafel (vorher schob der Kasten die Tafel unter die Bedienleiste), Kontrast des gesperrten Knopfs, englische Texte.
- Tests: `tests/abschnitt-recherche.test.js`.
- PR 238 am 9.12.2026 zusammengeführt (0796204) und veröffentlicht (Version 1796856091-85a6, 8 Dateien: `src/section-research.js` neu, `src/store.js`, `src/schema.js`, `src/messages.js`, `src/research-progress.js`, `src/lesson-view.js`, `src/i18n-en.js`, `styles.css`). Task `trig_015bdWM4QxBAXc5r1M4ea2PY` hat den neuen Text (zeichengleich mit `node task/build-prompt.js <slug>` geprüft, Opus 5.5, «Nur von Hand»).

## Ganze Lektion samt eigenen Abschnitten gründlich recherchieren (9.12.2026, PR 241, Entscheid Guy, Mockup `mockups/ganze-lektion-recherche/`)

Bisher lehnte der Task «Gründlich recherchieren» bei Lektionen mit eigenen Abzweigungen ab. Entscheid Guy (9.12.2026, Karte «Alles in einem Auftrag»): die ganze Lektion neu recherchieren, die eigenen Abschnitte behalten und ebenfalls gründlich recherchieren.

- Knopf «Gründlich recherchieren»/«Aktualisieren» jetzt auch bei Lektionen mit Abzweigungen (eigene Bilder und Websites bleiben ausgenommen). Bei Abzweigungen öffnet er zuerst den Kasten «Ganze Lektion gründlich recherchieren» (nennt die Abschnitte, z. B. 2a, 3a, 3b) mit «Ganze Lektion recherchieren» und «Abbrechen».
- Bestätigen: zuerst Sicherung der gespeicherten Lektion unter `former/{id}` (`store.saveFormer`, eine je Lektion), dann ein Auftrag `research`/`refresh` mit `keepBranches: true`. Scheitert die Sicherung, entsteht kein Auftrag. Ist ein Abschnitt noch nicht belegt, ohne Änderungsprüfung (`ifChanged`).
- Task-Text: neuer Absatz «Eigene Abschnitte behalten»: Hauptschritte neu; jeder Abschnitt (gleiche `branch.id`, sonst gleiche Frage) wird mit der Websuche im Blickwinkel der Lektion recherchiert, als belegter Schritt neu geschrieben (eigenes Tafelbild ohne `builds`, `branch` wörtlich übernommen) und hinter den passenden Hauptschritt gehängt, sonst den nächstpassenden, sonst ans Ende. Kein Abschnitt fällt weg, keiner kommt dazu; die Grenze von 16 Schritten kürzt nur Hauptschritte. Ohne `keepBranches` bleibt die bisherige Sperre (z. B. «Alle Lektionen erneuern»). Neuer Fehler, wenn unterwegs ein neuer Abschnitt dazukam.
- Weil `branch.id` bleibt, bleiben auch Unterlektionen aus «Diesen Abschnitt gründlich recherchieren» (PR 238) verbunden.
- Danach (`src/whole-research.js`): Kasten «Neu recherchiert, deine Abschnitte sind dabei» (oder «… aber nicht alle Abschnitte sind dabei» mit den fehlenden Titeln), Knöpfe «Frühere Fassung zurückholen» (schreibt die Sicherung als Bearbeitung zurück, nicht solange ein Auftrag wartet) und «Neue Fassung behalten» (löscht die Sicherung). Der Kasten erscheint nur, wenn eine Sicherung da ist, kein Auftrag wartet und die Lektion eine andere ist (sonst scheiterte der Auftrag).
- Im Inhalt trägt ein eigener Abschnitt «belegt», wenn eine zählende Quelle ihn in `supports` nennt (`branchProven` in `schema.js`). Die Zählung «N von M belegt» zählt weiterhin nur Hauptschritte.
- Speicher: `keepBranches` nur als `true` bei `research`/`refresh` einer bestehenden Lektion; `retryQueue` gibt einen solchen Auftrag trotz Abzweigungen frei (Bilder sperren weiter). Löschen der Lektion und Einlesen einer Sicherung räumen `former/{id}` weg. Ein gescheiterter Auftrag ohne `keepBranches` fragt neu nach statt zu wiederholen; beim Wiederholen mit `keepBranches` wird eine fehlende Sicherung neu angelegt.
- Tests: `tests/ganze-lektion-recherche.test.js`; angepasst: P16-A2, Befund 1 (Prüfung 5.12.), Länge des Task-Texts.
- **Task-Text geändert:** nach dem Veröffentlichen am Task eintragen (Opus 5.5).
- Unabhängige Prüfung (9.12.2026, Fable 5.2, 3 Prüfer: Logik/Daten, Task-Text/Sicherheit, Darstellung im Browser), alle Befunde behoben:
  - Hoch: «Trotzdem neu schreiben» sperrte Knopf und Kasten (`queuing` blieb gesetzt); jetzt Kasten ohne Änderungsprüfung.
  - Hoch: Kasten «Neu recherchiert» erschien auch nach eigener Bearbeitung, wenn eine Sicherung liegen blieb; jetzt nur bei recherchierter Lektion mit Stand ab dem Tag der Sicherung und ohne gescheiterten Auftrag daneben (`formerApplies`). Eine nicht mehr gebrauchte Sicherung (Lektion unverändert, kein Auftrag) fällt weg, ebenso wenn das Anlegen des Auftrags scheitert.
  - Bestätigen prüft, ob inzwischen ein Auftrag wartet oder die gespeicherte Lektion eine andere ist (sonst keine Sicherung, kein Auftrag). `retryQueue` sichert bei `keepBranches` immer frisch (auch «Nochmals versuchen» in der Warteschlange), entfernt `ifChanged` und lässt `keepBranches` nur bei research/refresh gelten.
  - Zurückholen: nur eine brauchbare Sicherung derselben Lektion; warnt einmal, wenn seither Abschnitte oder Bilder dazukamen; setzt «gesehen» und Übungsergebnisse zurück und öffnet bei Schritt 1; `ownEdit` um das Speichern.
  - Neue Sammlung `former` in der Deklaration (`EINRICHTUNG.md`, write: owner); beim Veröffentlichen deklarieren. Die Sicherung gehört nicht in die Sicherungsdatei; nach dem Einlesen ist «Zurückholen» weg.
  - Task-Text: in Suchanfragen nur Fachbegriffe der Frage (nie der ganze Satz, keine Namen); unbelegter Abschnitt bleibt (aus seinem Inhalt, ohne supports); `supports` zählt Abschnitte mit; Schrittzahl nach `length` nur Hauptschritte, erster Schritt Hauptschritt; `branch` auch auf Englisch unübersetzt; unterwegs gelöschter Abschnitt bleibt weg; Demo/Denkfehler nur in Hauptschritten; Budget je Abschnitt; `former` tabu.
  - Darstellung: Kästen im Vollbild und bei der Kinder-Sperre verborgen, Escape schliesst den Bestätigungskasten, lange Titel brechen um, «belegt» ohne Transparenz (Kontrast), englische Meldung ohne «», Text des Ergebnisses wird nach dem Einhängen gesetzt (Ansage). «Diesen Abschnitt gründlich recherchieren» sagt bei einem belegten Abschnitt nicht mehr «keine Quellen».
- Nachprüfung (Fable 5.2): 1 hoher Nachbefund (beim Öffnen gelöschte Sicherung, während die neue Fassung schon gespeichert war: Löschen beim Öffnen entfernt) und 6 kleinere behoben. Die Erkennung der Neufassung steht jetzt in `rewroteSince` (`schema.js`): recherchiert oder «nicht belegt» (eigener Titel), Stand ab dem Vortag der Sicherung, keine eigene Bearbeitung danach (`editedAt`); `retryQueue` überschreibt eine Sicherung nicht, die schon zu einer Neufassung gehört. Task-Text: Hersteller- und Produktnamen gelten als Fachbegriffe; nach einem unterwegs gelöschten Abschnitt `supports` neu zählen.

## Firmen-Demo-Datei nachgezogen: Reiter «Unterlagen» und Englisch (9.12.2026)

- `demo/firma/index.html` hat jetzt den Reiter «Unterlagen» wie die App (PDF-Ordner und Wiki-Seiten als Schritt 1, SharePoint als Schritt 2; vier erfundene Unterlagen mit «Freigeben»/«Zurückziehen», Ablauf «Von der Unterlage zur Lektion»).
- Sprachumschalter «Deutsch / English» oben (auch `?lang=en`; ohne Angabe nach der Browsersprache). Der englische Text stammt aus `src/i18n-en.js`: `node demo/firma/build-en.mjs` bettet die benötigten Einträge in die Datei ein (`--check` prüft nur). Beim Sprachwechsel beginnt die Auffrischung von vorn.
- Test in `tests/firma.test.js`: Reiter vorhanden, jeder sichtbare Text hat einen englischen Eintrag, Reiter und Rückmeldungen auf Englisch, Wechsel zurück.
- Weiterhin nur erfundene Daten («Muster AG»). Die Datei bleibt unveröffentlicht (nicht Teil der App); sie dient der Vorführung.

## Prüfungsziel mit Rückwärtsplan (9.12.2026, PR 247, Idee 10, Paket 3, Mockup `mockups/pruefungsziel/`)

- Modus «Lernen»: Ziel mit Termin, Prüfungsthemen mit Gewicht und zugeordneten Lektionen. Streifen unter «Heute» auf der Wandtafel, neue Ansicht `#ziel` (Abdeckung je Thema, Plan rückwärts, freie Tage, Zeit pro Tag). Einzelheiten, Belege und Datenformat: `docs/Pruefungsziel.md`.
- Neu: `src/goal.js` (Logik ohne Seiteneffekte), `src/goal-view.js` (Streifen, Ansicht, Formular); `store.getGoal/saveGoal/capFor`, Sicherung mit Feld `goal` (neuere Fassung gilt); `rate(…, cap)` in `src/review.js` kürzt den Termin einer gewussten Karte des Ziels auf den Plan; gemischte Wiederholung nur für die Lektionen des Ziels (`state.mixed` als Menge); Verbrauch «Prüfungsziel»; Englisch in `src/i18n-en.js`.
- Tests: `tests/pruefungsziel.test.js`, `tests/pruefungsziel-app.test.js`, Abschnitt in `tests/sicherheit.test.js`.
- Unabhängige Prüfung (3 Prüfer, Fable 5.2), behoben: Obergrenze gilt auch ohne vorher geöffnete Wandtafel und zieht schon spätere Termine vor (`lastCall`, `cappedCards`); «Jetzt üben» reihum je Thema, schwächstes zuerst, begrenzt auf die Zeit pro Tag; überfällige Karten nicht «sicher»; Themen ohne Gewicht mit Mittelwert; `parseTopics` strenger (Gewicht nur am Ende mit «%»); gelöschtes Ziel mit Zeitstempel, Zeit in der Zukunft begrenzt; Quelle nicht aus gesperrten Seiten und mit Hostname; `#ziel` nur im Modus «Lernen»; Fokus bleibt nach Umschalten; höchstens 5 freie Tage; Fehler beim Feld; Zuordnungsliste mit Filter, Zähler und Grenze; Kontrast der Phase «Nur abrufen»; lange Titel brechen um; Texte zu Belegen präzisiert (Cepeda nur Obergrenze, «Gewusst» als Selbsturteil, Buehler «oft», neu Knouse et al. 2016 und Minear et al. 2023 zu ADHS).

## Neue Lektionen und erledigte Aufträge ohne Neuladen (9.12.2026, PR 243)

- Problem: Lektionen, die der Recherche-Task in die Datenbank schreibt, erschienen erst nach dem Neuladen. In claude.ai kommen solche Schreibvorgänge nicht immer als Snapshot (`onSnapshot`) bei der offenen App an; im Browser besonders, weil ein Tab im Hintergrund kaum Zeitgeber laufen lässt.
- Lösung (`src/live-refresh.js`, `store.pollWatchers`): Die App liest Lektionen und Warteschlange selbst nach, und zwar beim Zurückkehren ins Fenster (`visibilitychange`, `focus`) und danach alle 90 Sekunden, solange das Fenster sichtbar ist. Mindestens 20 Sekunden Abstand, ein verborgenes Fenster liest nie. Das Ergebnis geht durch denselben Abgleich wie ein Snapshot (`sync.js`): die Wandtafel zeichnet nur bei echter Änderung neu, offene Lektion, Fortschritt und laufende Wiedergabe bleiben unberührt; erledigte Aufträge werden nachgeführt (Zähler, Aufräumen, Prüfergebnisse).
- Kam während des Lesens ein Snapshot, gilt dessen Stand (das Lesen wird verworfen); während Einlesen und Sammel-Löschen (`pauseWatch`) wird nur der letzte Stand gemerkt.
- Hinweis: Neue Lektionen aus einem anderen Fenster oder vom Task zeigen ein ruhiges Band «Neu auf der Wandtafel: «Titel».» (mehrere: «… und N weitere.»), `role="status"`, ohne Bewegung, mit «Schliessen». Englisch über `i18n-en.js`.
- Tests: `tests/neue-lektionen-live.test.js`.
- Unabhängige Prüfung (Fable 5.2, ein Prüfer): Hoch: Standard-Zeitgeber ohne `this` (Browser: «Illegal invocation», App startete nicht; Node merkt das nicht) → Funktionen verpackt, Test mit `this`-Prüfung, Kontrolle in echtem Chromium. Eigene Lektionen (Vertiefen, Tipp) lösten den Hinweis aus → `store.wrote(id)` merkt eigene Schreibvorgänge. Weitere: gescheitertes Erstladen meldet nicht alles als neu; ein Lesen gilt als veraltet, wenn ein eigener Schreibvorgang lief; abgemeldete Beobachter bekommen nichts mehr; unveränderter Stand löst keinen Abgleich aus; ein Band wird nur im Text ersetzt (Fokus bleibt).
- Bekannte Grenze: Lektionen, die in einem anderen Fenster zuerst als Entwurf (`building`) erscheinen, bekommen keinen Hinweis; die fertige Fassung ersetzt still.

## Lernideen Paket 2 (9.12.2026, PR 244, Mockups `mockups/lernideen-paket-2/`, von Guy freigegeben)

Fünf Ideen im Modus «Lernen», neuer Code in `src/lernideen.js` (Logik) und `src/lernideen-view.js` (Ansichten). Der Stand je Lektion liegt in `extras.learn2` (Sicherung und Abgleich über `cleanExtras`/`mergeExtras`, alles geprüft und gekürzt: `cleanLearn2`).

- **Vorhersage vor dem Schritt** (Idee 1, Einstellung `predictOn`, Standard aus). Vor dem nächsten Schritt (Taste «Weiter», «Wiedergabe» in der Pause, Auto-Weiterschalten) fragt ein Kasten über der Erklärung: «Was glaubst du, wie geht es weiter?» Zwei bis drei Antworten (Titel des echten nächsten und anderer Schritte, ohne KI) oder «Lieber einen Satz schreiben»; «Überspringen» geht immer. Ohne Bewertung, ohne Zeitdruck, höchstens eine Frage je Schritt, nie bei Bild-Schritten und nie vor dem ersten. Gespeichert: Schritt und Treffer (0 daneben, 1 getroffen, 2 eigener Satz, zählt nicht). Beleg: Richland, Kornell & Kao 2009; Kornell, Hays & Bjork 2009 (belegt für Texte und Wortpaare, für Tafeln abgeleitet). Kein Rückblick-Bildschirm (nur gespeichert, `predictSummary` bereit).
- **Tafel wird leerer** (Idee 3, Üben-Kachel «Tafel wird leerer», `aidFade`). Je Lektion Stufe 1 bis 4: zwei Beschriftungen, ein Drittel (mindestens drei Kästen), die Hälfte, alle. Lücken sind nummeriert, Felder darunter; Tippfehler bei langen Wörtern zählen nicht. Die Stufe steigt nur, wenn alles ohne «Alles zeigen» stimmte, sinkt nie von allein; «Eine Stufe zurück» auf Wunsch. Beleg: Renkl et al. 2002; Kalyuga et al. 2003 (für Aufgaben belegt, für Tafeln abgeleitet).
- **Verwechsler-Training** (Idee 7, Üben-Kachel, `aidConfuse`). Eine falsche Antwort im Multiple Choice wird zum Paar (höchstens 30, eines je Frage). Im Training stehen gewählte und richtige Antwort nebeneinander (Seite zufällig), danach der Satz «warum» der Frage. Zweimal richtig hintereinander löscht das Paar. Ohne KI. Beleg: Kornell & Bjork 2008; Kang & Pashler 2012; Birnbaum et al. 2013.
- **Feste Bildsprache** (Idee 6, `roleLegend`). Neues Feld `role` an Kästen: `data` blau, `process` orange, `person` grün, `risk` rot; Farbe immer mit Symbol an der Ecke (`role-mark`). `schema.js` weist andere Werte und Rollen an anderen Elementen beim Erstellen zurück (Hinweis in den Problemen); der Auftrag in `generate.js` nennt die vier Rollen (Text im Recherche-Task `queue-prompt.md` nachgezogen). Legende über der Tafel, nur wenn die Lektion Rollen nutzt, ausblendbar. Beleg: Paivio 1991; Mayer 2021; Hume et al. 2021 (Wirkung gleichbleibender Zeichen über mehrere Lektionen nicht einzeln untersucht).
- **Merkbild** (Idee 8, `mnemonicOn`, Standard aus). Auf der Antwortseite einer Karteikarte «Merkbild vorschlagen» (ein KI-Aufruf, Kleintafel mit 2 bis 4 Kästen und ein Satz); «Anderes Bild», «Nicht für diese Karte». Nur ausserhalb von «Klar strukturiert», «Ruhig» und «Ruhig und vorhersehbar»; im gesperrten Kinder-Modus kein Aufruf. Antwort der KI geprüft (`cleanElements`, Rollen entfernt, mindestens zwei Kästen). Beleg: Atkinson & Raugh 1975; Dresler et al. 2017 (hilft beim Auswendiglernen, nicht beim Verstehen). Lektionstexte bleiben ohne Metaphern.
- Einstellungen: «Lernhilfen» um «Tafel wird leerer» und «Verwechsler-Training» ergänzt (11 Schalter), dazu drei Schalter für Vorhersage, Merkbild und Legende. Englisch in `src/i18n-en.js`.
- Die Quellen sind Literaturangaben aus dem Gedächtnis, nicht einzeln nachgeprüft.
- Unabhängige Prüfung (Fable 5.2, drei Prüfer, 9.12.2026): alle Befunde behoben (Merkbild-Elemente über `cleanElements` geprüft, Abgleich ohne Verlust, Stufen monoton, Vorhersage fragt nie doppelt und nicht im Durchhören, Fokus und `aria-invalid` bei den Lücken, Rollenfarben vor Tönung).
- Bekannte Grenzen: Rolle «Daten» gleicht der Akzentfarbe in «Modern» und «Papier», «Risiko» liegt in «Papier» nahe an der Warnfarbe (das Symbol trägt die Bedeutung); die Vorhersage zeigt Titel, keine Skizzen; kein Rückblick-Bildschirm; Verwechsler nur aus Multiple Choice und nicht in Runden gemischt; Merkbild für jede Karte angeboten.
- Tests: `tests/lernideen.test.js`. Bilder: `docs/bilder/lernen-*.png`, `bildsprache-paper.png` (`tests/smoke/lernideen_bilder.cjs`).

## Lektion als eigenständige Datei teilen (9.12.2026, PR 242)

Frage Guy: Lektion an andere weitergeben, z. B. per Mail. Mockup in 5 Designs (Projektdateien `mockups/lektion-teilen/`), Entscheid Guy: so bauen, Datei im Design des Absenders.

- Neue Kachel «Teilen» im Menü ⋯ (auch in der Schnellsuche). Der Kasten erklärt die Datei, warnt bei eigener Unterlage oder Bildern («Bilder weglassen» vorgewählt) und bietet «Meine Notizen mitgeben» (aus) an. «Datei herunterladen» übergibt `lektion-<titel>.html` über den Download-Weg der App (`src/share-view.js`).
- Die Datei (`src/share.js`, `shareHtml`): eine HTML-Datei ohne Verbindungen nach aussen. Tafelbild jedes Schritts wie in der App (Endzustand, Pfeilbeschriftungen angeglichen), Stile des gewählten Designs aus den Stilregeln der App (`boardCss`), Kreideschrift eingebettet (nur Design «Kreide»), Bilder als `data:`.
- Player in der Datei: Zurück/Weiter, Schritt-Knöpfe, Pfeiltasten; «Vorlesen» mit der Browserstimme deckt Satz für Satz auf und geht zum nächsten Schritt. Testfragen (Auswahlfragen, falls in der App erstellt) eine nach der anderen mit Rückmeldung; «Fragen zum Aufdecken» aus den Karten der Lektion (ohne Wiederholungsplan); Begriffe, belegende Quellen.
- Ohne Skript (z. B. Mail-Vorschau) stehen alle Schritte und die Lösungen untereinander; beim Drucken ebenso.
- Format erweiterbar: Die Daten stehen zusätzlich als JSON (`format: "wandtafel-lektion"`, `version: 1`), z. B. für Absender und Logo bei Lektionspaketen oder Firmen-Schulungen.
- Lernmethoden: Abfragen festigt (Roediger & Karpicke 2006, Psychological Science 17(3)); kurze, selbst weitergeschaltete Schritte und Bild mit gesprochener Erklärung (Mayer 2009, Multimedia Learning: Segmentierung, Modalität).
- Tests: `tests/lektion-teilen.test.js` (19), `tests/sicherheit.test.js` (+1); Sicherheit in `docs/Sicherheit.md`. Im Browser in 5 Designs bei 1280 und 390 px nachgemessen, keine Konsolenfehler; Datei etwa 45 KB, mit Kreideschrift etwa 140 KB.

**Prüfungen:** Prüfer Opus (7 Befunde, 0 hoch) und unabhängige Prüfung mit Fable 5.2 (3 Prüfer: Sicherheit, Datei im Browser, App-Teil; 0 hoch, 7 mittel). Behoben, jeweils mit Test:
- Fokus bleibt beim Blättern auf dem Knopf; Pfeiltasten nur ohne Zusatztaste und nur im Player; «Zurück»/«Weiter» am Rand mit `aria-disabled`; Zähler wie in der App («Schritt 1a / 2») mit Schritttitel für Vorleseprogramme; Vorlesen-Knopf ohne Doppelcodierung.
- «Anhalten» oder ein Fehler der Browserstimme zeigt den Schritt wieder ganz.
- Druck schwarz auf weiss, alle Schritte ganz, Lösungen und Antworten aufgeklappt (auch mit Skript).
- Handy: lange Pfade brechen um; Schritt-Knöpfe stehen unter dem Text.
- Karten wie in der App (ohne ausgeblendete, mit eigenen und Befehlskarten); bei offenem Entwurf die gespeicherte Fassung.
- Website-Lektion: Warnung, Adressen ohne Abfrageteil und Fragment. «Bilder weglassen» lässt auch die Markierungen weg. Abzweigungen werden im Kasten erwähnt.
- Schutzregel: Skript nur per SHA-256-Hash (eigene Berechnung, auch ohne `crypto.subtle`); Stile nur aus dem eigenen `styles.css`.
- Beschriftungen werden im Dokument gemessen (Halter wird immer entfernt); Verlauf von fleXunite übernommen; Bild-Schritte ohne «Tafelbild»-Rolle, mit Markierungen als Liste.
- Englisch: «Nochmals von vorn» nach der letzten Frage, Datum als 2026-12-09.
- PR 242 am 9.12.2026 zusammengeführt und veröffentlicht (Version 1796858359-9f47, 7 Dateien, Task-Text unverändert).

## Lernideen Paket 1 (9.12.2026, Entscheid Guy, Mockups `mockups/lernideen-paket-1/`)

Vier Ideen aus der dritten Ideenrunde, alle nur im Modus «Lernen», jede einzeln in den Einstellungen abschaltbar (neue Felder `aidFade`, `aidDraw`, `aidPlan`, `aidFeel`, Standard an; Lernhilfen jetzt 13). Belege stehen im Kopf der jeweiligen Datei. Neurodivergent: nie Zeitdruck, keine Serien, keine Note, jede Frage überspringbar, nie nur Farbe oder Helligkeit als Träger.

- **Verblassende Kreide** (`src/fade.js`): Jede angefangene Lektion bekommt «Gut erhalten», «Verblasst» oder «Fast weg» (Tage seit der letzten Wiederholung geteilt durch den Abstand des Kartenfachs: unter 1.5 gut, unter 4 verblasst, sonst fast weg; ohne Karteistand gilt ein Abstand von 3 Tagen). Auf der Wandtafel wird der Punkt blasser (Stufe 1 und 2) und trägt unten rechts den Text; in der Liste nach Thema steht der Stand als Abzeichen, bei Verblasst/Fast weg dazu «Auffrischen» (öffnet die Karten der Lektion wie «Wiederholen»). Keine Bewegung, kein Übergang. Schätzung, kein Modell der Person.
- **Aus dem Gedächtnis zeichnen** (`src/memory-draw.js`): Neue Kachel «Aus dem Gedächtnis zeichnen» unter «An der Tafel» im Reiter «Üben» (Schritte mit mindestens drei benannten Kästen, wie «Tafel aus dem Kopf aufbauen»). Leere Fläche mit Stift, Kasten, Pfeil, Rückgängig, Leeren; daneben ein Textfeld als Ersatz (Tastatur, Vorleseprogramm). «Fertig» legt das Original blass unter das eigene Bild; je Teil markiert man «hatte ich», «fehlte», «falsch»; «Auswerten» sagt «2 von 3 Teilen hattest du» und speichert nur die Kachel (`tiles.draw`, keine Zeichnung). Keine Bewertung der Zeichenkunst.
- **Wenn–dann-Plan** (`src/plan.js`): Am Ende einer Lektion (Abschlusskarte) die Frage «Wann und wo wiederholst du das?» mit Knopfreihen (Heute Abend / Morgen nach dem Kaffee / Am Wochenende; Am Laptop / Unterwegs / Zu Hause), «Speichern», «Überspringen». Der Plan liegt in den Extras der Lektion (`plan`: `when`, `where`, `day`, `at`) und steht ab dem Tag in der Zeile «Heute» («Dein Plan: … wiederholen, heute nach dem Kaffee, am Laptop», an späteren Tagen «war gestern geplant»), bis die Lektion am oder nach dem Plantag wieder geöffnet wurde oder 14 Tage vergangen sind (dann zeigt das Lektionsende wieder die Auswahl); «Plan löschen» und «Öffnen» dort. Keine Erinnerung, die drängt.
- **Gefühl gegen Wirklichkeit** (`src/feel.js`): Vor dem Selbsttest «Wie sicher bist du?» (Regler 0 bis 100 in Zehnerschritten, «Test starten» oder «Überspringen»); nach dem Test ein Satz mit Gefühl und Ergebnis. Die Einträge (`feel`, höchstens 40 je Lektion, in Sicherung und Abgleich) zeigt auf der Wandtafel ein Kasten «Gefühl und Ergebnis» mit zwei Linien und einem Satz ohne Wertung (ab 3 Einträgen das Bild). Nur für dich sichtbar (liegt mit der Lektion in der Datenbank und in der Sicherung). Der Kinder-Modus 12–18 («Ehrlicher Spiegel») bleibt unberührt.
- Daten: `src/extras.js` (`feel`, `plan`, Kachel `draw`, Abgleich: eigene Einträge bleiben, fremde kommen dazu; alles wird beim Einlesen geprüft). Kästen der Wandtafel in `src/learn-boxes.js` (`map-view.js` bleibt unter 480 Zeilen). Englisch in `src/i18n-en.js`.
- Tests: `tests/lernideen-paket-1.test.js` (17); angepasst: `store.test.js` (neue Standards), `app.test.js` (13 Lernhilfen), `extras-app.test.js` (Selbsttest ohne Gefühlsfrage).
- **Unabhängige Prüfung (9.12.2026, Fable 5.2, 3 Prüfer: Logik/Daten, Sicherheit/Barrierefreiheit, Browser):** kein Datenverlust. Behoben: Satz nach dem Selbsttest sagte «unter/über» verkehrt herum; Zeichenfläche am Handy nur zu 59 % erreichbar (520-px-Mindestbreite); «Verblasst»-Text selbst zu blass (Kontrast), Kreide-Titel auf «Fast weg» knapp; Plan-Satz zeigte den Satz vom Planungstag, erledigte oder abgelaufene Pläne behaupteten «steht in Heute»; «Auffrischen» bei Lektion ohne Karten; Fokus nach «Überspringen» und beim Moduswechsel; Zeichnen: Textweg sichtbar, Original ohne Zeichnung voll, `Map` statt `{}` für Markierungen, Auswahlknöpfe als Gruppe mit `aria-pressed`; fehlendes Kachel-Symbol; kleine Schrift im Diagramm am Handy; Rückrechnung des Verblassens in Kalendertagen; englische Texte.

## Fragen in der Lektion: wörtlich übernommen, ausführlicher beantwortet, gründlich recherchiert (9.12.2026, PR 248, Entscheid Guy, Mockup `mockups/fragen-gruendlich/` in den Projektdateien)

Wunsch Guy (9.12.2026): Fragen während der Lektion genauer übernehmen, genauer darauf eingehen und gründlich recherchieren. Karte «Alle vier Ideen bauen». Baut auf PR 238 (Abschnitt recherchieren) und PR 241 (ganze Lektion) auf.

- **Wörtlich, Verständnis sichtbar** (`src/ask-context.js`): Die KI liefert zur Antwort `"understood"` (ein Satz, wie sie die Frage im Zusammenhang des Schritts versteht) und bei einer mehrdeutigen Frage `"readings"` (höchstens zwei andere Lesarten). Der Entwurf an der Tafel und die Textantwort zeigen «So verstanden: …», die Lesarten als Knöpfe (verwerfen den Entwurf und stellen die Lesart als neue Frage) und «Frage umformulieren» (Frage zurück ins Feld, Fokus dort). Nicht beim Lernbegleiter (er fragt selbst zurück), nicht bei «Anders erklären» und «Hineinschauen».
- **Ausführlicher, mit Zusammenhang:** Beide Aufträge (Tafel-Antwort, Textantwort) nennen den Aufbau der ganzen Lektion (Nummer und Titel, «hier» beim aktuellen Schritt) und die letzten drei eigenen Fragen. Regeln: genau die gestellte Frage, erster Satz antwortet direkt, jeder Teil der Frage, dann die Begründung; an frühere Schritte anknüpfen; ohne Metaphern. Tafel-Antwort 1 bis 3 Schritte (bisher 2), zusammen höchstens 9 Sätze; Textantwort 2 bis 7 Sätze (bisher 4). Der Entwurf sagt «Aus KI-Wissen, nicht belegt.»
- **Erst schnell, dann gründlich** (`src/section-research.js`): Stammt ein Abschnitt aus einer Frage, zeigt sein Kasten «Deine Frage: …», und der Auftrag trägt die Frage (`question`) und die schnelle Antwort (`quick`). Der Task beantwortet genau diese Frage (erster Schritt direkt und belegt) und legt in der Unterlektion `answerCheck: { verdict, note }` ab. Der Kasten zeigt das Urteil («Bestätigt», «Korrigiert», «Teilweise bestätigt», «Nicht geklärt») mit dem Satz; bei «Korrigiert»/«Teilweise» hängt «Korrektur in den Abschnitt übernehmen» ihn einmal als letzten Satz an (`branch.fixed`).
- **Einstellung «Fragen in der Lektion»** (`askResearch`, unter «Recherche-Task»): `off` nur schnelle Antwort, `button` Recherche per Knopf (Standard), `auto` der Auftrag entsteht nach «Als Abzweigung anhängen» von selbst (nur mit eingetragenem Task, genau einer).
- Schema: `answerCheck` (nur bei recherchierter, belegter Lektion), `branch.fixed`. Speicher: `question`/`quick` nur beim Abschnitts-Auftrag, begrenzt. Englisch ergänzt.
- **Task-Text geändert** (Felder `question`, `quick`, `answerCheck`): nach dem Veröffentlichen am Task eintragen (Opus 5.5).
- Belege (Dauerregel Guy): Rückmeldung, die erklärt, hilft mehr als ein blosses «richtig/falsch», und genaue Hinweise wirken stärker (Shute 2008, Review of Educational Research 78(1), 153–189, doi 10.3102/0034654307313795). Fragen nach dem Warum festigen neues Wissen (Dunlosky u. a. 2013, Psychological Science in the Public Interest 14(1), 4–58). Neurodivergent: Unterricht in kleinen, klar erklärten Schritten ist für autistische Lernende stark belegt, für ADHS erst schwach (AERO 2026, «Teaching Practices for Autistic Students and Students with ADHD», edresearch.edu.au); darum bekommt eine einfache Frage einen Schritt, höchstens drei, und die Darstellung «Klar» (ein Satz, eine Aussage, ohne Redewendungen) gilt weiter. Für wörtliche Sprache bei autistischen Lernenden nennt die AERO-Zusammenfassung keinen eigenen Beleg; die Regel «ohne Metaphern» folgt Guys Dauerregel.
- **Unabhängige Prüfung (10.12.2026, Fable 5.2, 3 Prüfer):** kein hoher Befund; alle mittleren und kleinen behoben, je mit Test. Wichtigste Änderungen: ein Auftrag und ein Urteil je Frage, auch wenn die Antwort mehrere Schritte hat (Folgeschritte nutzen die Kennung des ersten; die schnelle Antwort umfasst alle Schritte; die Korrektur kommt ans Ende der Antwort). «Korrektur übernehmen» und das Urteil entfallen, sobald der Abschnitt selbst belegt ist, die Lektion gerade neu geschrieben wird oder der Schritt voll ist. «Anders erklärt» und «Hineingeschaut» tragen `branch.kind` und zählen nie als Frage. Die Antwort an der Tafel nutzt nur den freien Platz (1 bis 3 Schritte). Aus einer Sicherungsdatei gehen `question`/`quick` nie an den Task; unsichtbare Zeichen fallen weg. Task-Text genauer (Feld auf oberster Ebene, Urteile trennscharf, Satz höchstens 300 Zeichen, nur Fachbegriffe in die Suche). «Nur schnelle Antwort» gilt nur für Fragen. Bei «automatisch» bleibt die Meldung zum Anhängen stehen. Das Urteil wird von Vorleseprogrammen angesagt; lange Fragen brechen um; die Einstellung hat kürzere Namen («Dazu Recherche per Knopf», «Dazu Recherche automatisch»).
- **Nachprüfung (10.12.2026):** ein mittlerer und fünf kleine Befunde behoben: kein leeres Urteil nach schnellem Schrittwechsel; ein belegter Schritt der Antwort sperrt Urteil und Korrektur für die ganze Antwort; nur direkt aufeinanderfolgende Schritte bilden eine Antwort (gleiche Frage an zwei Stellen bleibt getrennt); der Task übernimmt `branch.kind` und `branch.fixed` beim Behalten eigener Abschnitte; weitere unsichtbare Zeichen fallen weg.
- Tests: `tests/fragen-gruendlich.test.js` (19); angepasst: Abschnitt-Recherche, Tafel-Antwort, Antwort-Auftrag, Standard-Einstellungen, Länge des Task-Texts. Darstellung im Browser gemessen (`node tests/smoke/fragen_bilder.cjs <Ordner> --messen`: fünf Designs, 1280 und 390, nichts steht über); README-Bilder `frage-verstanden.png`, `frage-urteil.png` aus demselben Skript.

## Fehler: «Teilen» schien nichts zu tun (10.12.2026)

- Ursache: Der Kasten «Lektion als Datei teilen» erscheint unter der Bedienleiste. Steht die Leiste am unteren Rand (grosse Tafel), lag er ausserhalb des sichtbaren Bereichs, und der Fokus auf «Datei herunterladen» scrollte bewusst nicht. Im echten Viewer nachgemessen: Herunterladen selbst funktioniert (Bestätigung «Datei speichern»).
- Behoben: «Teilen» und «Spickzettel» holen ihren Kasten ins Bild (`scrollIntoView`, `block: "nearest"`). Test in `tests/lektion-teilen.test.js`.

## Fehler: Quellenpunkt «mittel» sah aus wie «unsicher» (11.12.2026)

- Ursache: Jede Quelle trug den Punkt ihrer Glaubwürdigkeit; «mittel» (Fachblog, Redaktion) nutzte denselben gelben Halbkreis wie die Schritt-Ampel «unsicher». Das las sich wie ein Widerspruch zu «10 von 10 Schritten belegt, 0 unsicher». «9 Quellen» bei 10 Schritten ist richtig: eine Quelle kann mehrere Schritte belegen.
- Behoben (`src/lesson-links.js`, `styles.css`): Quellen zeigen drei Balken (hoch 3, mittel 2, kein Beleg gestrichelt) in neutraler Farbe; der Punkt bleibt der Schritt-Ampel. Vorlesetext «Glaubwürdigkeit …» unverändert. Test in `tests/p7-q-quellen.test.js`.
## Modus «Firma»: Gruppen ohne Überschneidung, Rechtsfragen (11.12.2026)

- Entscheid Guy (11.12.2026): Die ausgewerteten Gruppen überschneiden sich nicht. Beispieldaten neu «Operativer Einkauf (7)», «Strategischer Einkauf (5)», «Lernende (3, zu klein)» statt «Einkauf (12)» und der darin enthaltenen «Führung (6)»; sonst liesse sich aus der Differenz zweier Auswertungen auf wenige Personen schliessen. Der Datenschutz-Hinweis nennt die Regel. Gleich in `demo/firma/index.html` (Wörterliste neu erzeugt) und auf Englisch.
- Neu `docs/Firma-Rechtsfragen.md`: Fragenliste für die rechtliche Klärung vor dem ersten Pilotkunden (keine Rechtsauskunft). Der Behalten-Nachweis bleibt eine Ergänzung zum Teilnahme-Nachweis.
- Test: `firma.test.js` («Gruppen überschneiden sich nicht»).

## Quellen-Übersicht in den Farben des Balkens (PR 256, 12.12.2026)

- Die Legende «9 belegt · 2 unsicher · 0 nicht belegt» zeigt statt der Punkte denselben Strich wie der Balken darüber; Zahl, Wort und die Zeile «Unsicher (nur eine Quelle)» stehen in den Balkenfarben (grün, gelb, rot; im hellen Design die dunkleren Töne).
- Die Glaubwürdigkeits-Balken vor jeder Quelle tragen die Farbe des schwächsten Schritts, den die Quelle stützt (grün belegt, gelb unsicher, rot nicht belegt). Die Zahl der gefüllten Balken bleibt die Glaubwürdigkeit; Text für Vorleseprogramme unverändert. Quellen ohne gestützten Schritt bleiben neutral.
- Entscheid Guy: Variante B des Mockups (mockups/quellen-farben/).
- Die Legende der Bildsprache («Daten · Prozess · Mensch · Risiko») steht jetzt rechtsbündig in der Zeile «Inhalt · Quellen · Übungen» (Entscheid Guy). Bis 600 px Breite bekommt sie dort eine eigene Zeile darunter, wie bisher.

## Kinder-Modus beginnt auf einer eigenen Tafel (PR 257, 13.12.2026)

- Entscheid Guy (13.12.2026): Der Kinder-Modus beginnt auf einer eigenen, leeren Tafel, nicht auf der Tafel der Eltern.
- Umsetzung (`src/app.js`): Ist der Kinder-Modus gewählt (`kidsMode`), liefert die zentrale Lektionsliste `allLessons` nur Lektionen mit `audience: "kids"`. Tafel, Suche, Schnellöffnen, «Alle löschen» und Karteikarten sehen deshalb nur diese. Pico bekommt weiter die ungefilterte Liste, damit «Pico darf auch die übrigen Lektionen verwenden» gilt.
- Die Lektionen der Eltern bleiben unverändert in der Datenbank und in der Sicherung; in «Entdecken» und «Lernen» sind alle sichtbar. Datenformat unverändert.
- Test: `tests/kinder-eigene-tafel.test.js`.

## Kindgerechte Recherche (PR 259, 13.12.2026)

- Anlass: «Gründlich recherchieren» war bei Lektionen für Kinder sichtbar, tat aber nichts (Sperre aus der zehnten Prüfung). Entscheid Guy (13.12.2026): kindgerechte Recherche bauen, umstrittene Themen erst ab 12 Jahren. Mockup: Bilder in `mockups/kinder-recherche/` der Projekt-Dateien.
- Ablauf: Der Knopf öffnet bei Lektionen für Kinder den Kasten «Für Kinder gründlich recherchieren?» (Regeln, Altersgruppe, Kontingent). «Recherchieren» sichert die bisherige Fassung und startet den Auftrag. Danach zeigt «Für Kinder recherchiert» die Quellen als Text, mit «Frühere Fassung zurückholen» und «Neue Fassung behalten» (`src/whole-research.js`, `src/research-progress.js`).
- Auftrag (`src/store.js`, `kidsItem`): nur `research`/`refresh`, Profil nur der feste Wert der Altersgruppe von jetzt, `audience: "kids"`; umstrittene Themen für 6–8 und 9–12 abgelehnt. «Nur Probleme und Praxis prüfen» ist für Kinder ausgeblendet (`src/lesson-parts.js`).
- Task-Text (`task/build-prompt.js`): Absatz «Lektionen für Kinder» mit fester Alters- und Inhaltsregel, nur Hersteller/Behörden und Wissenschaft (auch Museen und Hochschulen), keine Videos, keine Probleme/Praxis. Beim Neuschreiben bleibt neben `cards` auch `kidsCards` (Lernstand des Kindes) erhalten. Nach dem Veröffentlichen den Task-Text neu setzen.
- Schutz in der App (`src/schema.js`): Bei Lektionen für Kinder zählen nur Quellen der Art «Hersteller» und «Wissenschaft»; Links zum Ansehen fallen weg. Vergisst der Task `audience`, setzt die App es zurück (nur wenn die gesicherte Fassung für Kinder war).
- Abweichung vom Mockup: statt «geprüfte Kinderseiten» allgemein gelten nur Kinderseiten von Wissenschaft, Museen, Behörden und Herstellern; Kinderangebote von Redaktionen (z. B. SRF Kids) zählen als Redaktion und nicht.
- Tests: `tests/kinder-recherche.test.js`, angepasst `kinder-modus.test.js`, `sicherheit.test.js`, `task-sparsamer.test.js`.

## Task-Text unter 64 KiB (PR 261, 13.12.2026)

- Die Plattform nimmt für den Recherche-Task höchstens 65 536 Bytes an; mit dem Absatz für Kinder (PR 259) waren es 68 300. Der Text ist jetzt rund 65 300 Bytes lang (mit echtem slug).
- Gekürzt ohne Änderung der Regeln: Beispiele in Klammern, Hinweise darauf, was die App selbst anzeigt oder zählt, Datumsangaben von Entscheiden, Einrückung im Format-Beispiel, der Troubleshooting-Satz, der Absatz für Kinder knapper (Altersregeln zusammengefasst, Inhaltsregel unverändert), der Schutz eigener Bilder bei url, pdf und research ohne lessonId in einem Satz.
- Test: Der Task-Text mit echtem slug bleibt unter 64 KiB (tests/kinder-recherche.test.js). Wortlaut-Sperren in den Tests an die kürzere Fassung angepasst.
- Offen: Die Plattform empfiehlt unter 60 000 Bytes. Für weitere Regeln muss der Text gründlicher gestrafft werden.

## «Neue Lektion» und Suche in einem Feld (PR 273, 19.12.2026)

- Im kompakten Kopf gibt es keinen Knopf «Neue Lektion» mehr. Das Suchfeld («Suchen oder neues Thema eingeben») ist der Einstieg: Beim Tippen steht in den Vorschlägen zuoberst «+ Neue Lektion zu «…»», darunter unter «Deine Lektionen» die Treffer.
- Gewählt wird die Zeile mit Klick oder Enter; sie öffnet die Eingabe (Länge, Quellen, «Lektion erstellen») mit dem Thema und setzt den Fokus dorthin. Erstellt wird weiter erst mit «Lektion erstellen».
- Gibt es Treffer, ist der erste Treffer vorgewählt: Enter öffnet ihn wie bisher, Pfeil hoch wählt «Neue Lektion». Ohne Treffer ist «Neue Lektion» vorgewählt. Escape im Themenfeld schliesst die Eingabe und führt zum Suchfeld.
- Abweichung vom Mockup: der erste Treffer, nicht die Zeile «Neue Lektion», ist vorgewählt, damit Enter beim Suchen nichts Neues anfängt. Der Knopf bleibt verborgen im Dokument als Auslöser für Cmd+K, «Lektion erstellen» der Ziele und das Poster. Im ausführlichen Kopf (immer offene Eingabe) ändert sich nichts.
- Tests: `tests/suche-neu-zusammen.test.js`, angepasst `ui-app.test.js`, `pruefung-5-12-e.test.js`.

## Einstiege im leeren Suchfeld (PR 275, 19.12.2026)

- Fehler aus PR 273: Bilder, Website, Text und PDF waren erst erreichbar, nachdem ein Thema getippt und die Eingabe geöffnet war.
- Jetzt zeigt das angeklickte, leere Suchfeld fünf Einstiege: «Neue Lektion mit eigenem Thema», «Aus Bildern», «Aus einer Website», «Aus Text», «Aus einem PDF». Jede Zeile öffnet die Eingabe ohne Thema und klappt die Quelle auf; Tippen wechselt zu den Treffern mit «Neue Lektion zu …».
- Tests: `tests/suche-quellen.test.js`, angepasst `ui-app.test.js`. Mockup: mockups/neue-lektion-suche/quellen-*.png.

## Suchfeld wird zur Lektions-Eingabe (PR 277, 19.12.2026)

- Im kompakten Kopf gab es nach «Neue Lektion» zwei Felder untereinander (Suche und Thema) und schon vor dem Tippen die Meldung «Gib zuerst ein Thema ein.».
- Jetzt tritt die Eingabe an die Stelle der Suche: ein Rahmen mit Etikett «Neue Lektion ✕», Themenfeld und «Lektion erstellen»; darunter in einer Zeile die Länge und «Oder aus: Bildern · Website · Text · PDF». Ein geöffnetes Quellenfeld steht im Rahmen zwischen den beiden Zeilen. Die Suche ist solange verborgen.
- «Lektion erstellen» wirkt ruhend (umrandet), solange weder Thema noch Quelle da ist. Mit einer Quelle heisst das Themenfeld «Thema (freiwillig)».
- Etikett ✕ oder Escape im Themenfeld schliessen die Eingabe, der Fokus geht zur Suche. Tabulator: Etikett, Thema, Knopf, Länge, Quellen. Ausführlicher Kopf unverändert.
- Tests: `tests/suche-eingabe-ein-feld.test.js`, angepasst `app.test.js` (Beispieltext), `pruefung.test.js` (Reihenfolge, getrennt für beide Köpfe). Bilder: mockups/neue-lektion-suche/umgesetzt/ (Projektdateien).

## Zwölfte Prüfung der ganzen App (PR 280, 22.12.2026)

Drei unabhängige Prüfer (Fable 5.2: Sicherheit, Logik und Daten, echter Browser) auf Stand 83b76d2, danach eine Nachprüfung der Behebungen. 26 Befunde (0 hoch, 4 mittel, 22 niedrig) und 8 Nachbefunde (0 hoch, 2 mittel). Bericht: `pruefungen/pruefung-2026-12-22-zwoelfte.md` (Projektdateien). Behoben mit Tests (`tests/pruefung-12-a/-b/-c/-n.test.js`, `tests/sicherheit.test.js`):

- **Sicherheit:** Lektion für Kinder ohne Adressen im Grund der Neufassung, ohne veraltete Stellen, bei fremdem Inhalt ohne Befehle und «Aktuelle Probleme» (A-1, N-4). Sperrliste um Kopien, Kurzlinks, Archive mit Kurzkennung, Umleiter und Abfrage-Schlüssel erweitert (A-2, N-5, N-6). Präparierte Sicherung friert das Fenster nicht mehr ein (A-3: 21 ms statt 700 ms je Lektion, Pausen beim Einlesen). «Stufen vergleichen» meldet Fehler statt stumm stehenzubleiben (A-4). Einzelheiten `docs/Sicherheit.md`.
- **Vorwissens-Check:** gilt nach einer neuen Fassung nicht weiter («kennst du schon» an fremden Schritten), läuft neu, auch im Fenster, das die neue Fassung auslöst; Marken und «Zum Schritt N» im Fehlerheft wandern beim Einfügen und Löschen von Schritten mit (B-1, N-2). Karten aus dem Check zählen nicht als «wiederholt» (Wochenrückblick) und nicht als «wackelig» (Prüfungsziel), auch nach einer neuen Fassung (B-2, N-3).
- **Sicherung einlesen:** eigene Einträge im Fehlerheft fallen nie zugunsten fremder weg (B-4).
- **Übersetzen:** Merkhilfe und Fehlerheft ziehen mit der Karte um, auch zurück (B-5).
- **Karten einlesen:** Trennzeichen nach Mehrheit der ersten Zeilen; ein Zitat am Anfang einer Frage bleibt stehen (B-6); Laufzeit linear (N-1).
- **Suchfeld als Eingabe:** das Thema wird nicht mehr bei 120 Zeichen abgeschnitten (B-7); «Aus Bildern» nur, wenn Bilder gespeichert werden können (C-9).
- **Darstellung:** kein waagrechtes Überlaufen bei langen Titeln im Kasten «Heute» (C-1); bei vier Stufen mit Merkhilfe liegen «Gewusst» und «Leicht» nicht mehr hinter der unteren Leiste (C-2); Schnellsuche passt in schmale Fenster (C-3); Etikett in «Meine Fehler» klein (C-5); sichtbarer Fokusrahmen am Themenfeld (C-6); Kontrast des Etiketts «Neue Lektion» mindestens 5:1 in allen Designs (C-7); Tippziele mindestens 24 px (C-12).
- **Bedienung:** Nach dem Entfernen des letzten Eintrags der Merkliste steht der Fokus im Suchfeld, die Eingabe öffnet sich nicht mehr von selbst (C-8); die Meldung «Kein gültiger Preis» steht beim Feld (C-11); Englisch: Name verblasster Lektionen für Vorleseprogramme (C-10).
- **Nicht in PR 280, Entscheid Guy:** B-3, C-4, C-13 siehe PR 282; Tafel bei sehr vielen Lektionen nicht ganz neu aufbauen (C-14) bleibt offen. jsdom 31 (A-5) bricht 20 Tests, bleibt offen (nur Test-Paket).
- **Nicht geprüft:** echte Plattform (Datenbank, KI, Task-Lauf, Vorlesen, Diktat), Safari, Firefox, echte Geräte; Module, die seit PR 266 unverändert sind, nur überflogen (Liste im Bericht).

## PR 282: Symbole, Wochenblick, Schrift (aus Prüfung 12, nach Guys Auswahl 22.12.2026)

- **C-4:** «Verwechsler-Training» (zwei Pfeile über Kreuz), «Meine Fehler» (Heft mit Kreuz) und «Tafel wird leerer» (Tafel mit gestrichelten Linien) haben ein Symbol statt des gelben Quadrats. Test: jede Kachel hat `--icon`.
- **B-3:** Jeder Kartenstand merkt sich die letzten acht früheren Bewertungszeiten (`hist`, in `rate()`, gesäubert in `cleanCards`). Der Wochenblick für Eltern zählt damit alle Übungstage und Antworten der Woche (vorher nur die letzte Bewertung je Karte). Wortlaut unverändert; Lernstand «Kind» eingeschlossen. Alte Stände ohne `hist` zählen wie bisher.
- **C-13:** Schrift überall mindestens 12 px (untere Leiste Handy, Abzeichen, Lektionskopf, «Wo bin ich?», Quellen-Etiketten, Firmen-Tabelle in `styles.css` und `demo/firma`). Zeichen in Pseudo-Elementen (▸ ▾ ✓) ausgenommen. Test sperrt Werte darunter.
- **Nicht gebaut:** C-14 (Tempo der Tafel bei sehr vielen Lektionen).
- Tests `tests/symbole-woche-schrift.test.js`. Zu veröffentlichen: `styles.css`, `src/review.js`, `src/store.js`, `src/ideen4.js` (und `demo/firma/index.html`, falls die Demo mitgeladen wird).

- Veröffentlicht am 22.12.2026 (Version 1797960732-cd64, 23 Dateien). Entscheid Guy: B-3, C-4 und C-13 werden gebaut (eigener Thread), C-14 nicht.

## PR 283: Tempo bei sehr vielen Lektionen (Prüfung 12, C-14, 22.12.2026)

Nach Guys Wahl «Beides umsetzen» (22.12.2026). Bedienung und Optik bleiben gleich. Nach der Fable-Prüfung mit Guys Ja am 23.12.2026 zusammengeführt und veröffentlicht (Version 1798014876-2dd1, 6 Dateien); Multiuser-Übertrag offen.

- **Tafel nur bei geänderten Daten neu bauen:** `renderMap` (map.js) merkt sich je Zeichenfläche, was gezeichnet ist (Punkte, Linien, Löschknöpfe, Verblassen, Sprache). Ist es gleich, bleiben die Punkte stehen und nur die Handler werden ersetzt. `map-view.js` behält die Zeichenfläche über Ansichtswechsel (Einstellungen, Lektion, Poster). Nach dem Verschieben eines Punkts baut das nächste Zeichnen neu.
- **Doppeltes Neuzeichnen weg:** Gespeicherte Routen (route.js `load`) zeichnen die Karten unter der Tafel nur bei geändertem Stand neu.
- **5-Minuten-Runde:** `roundReady` (round.js) entscheidet ohne den ganzen Plan, ob es den Knopf gibt (zwei fällige Karten reichen); geplant wird beim Klick (`roundButton`). Ist dann nichts mehr da, zeichnet die Wandtafel neu.
- **Gemischte Wiederholung:** `mixedDue` nimmt in einem Durchgang je Karte den passenden Stapel statt alle Stapel zu sortieren; gleiche Reihenfolge wie vorher (Test gegen die alte Fassung).
- **Suche im Inhalt:** beim Tippen 150 ms nach dem letzten Zeichen. Titel und Zahl der Titeltreffer sofort; Enter sucht sofort.
- `src/map-delete.js` (neu): Direkt löschen aus `map-view.js` ausgelagert (Grenze 480 Zeilen).
- Messung (300 Lektionen, 3000 Karten, Median aus 3 Läufen, `node tests/smoke/tempo_messen.cjs 3`), beschäftigt nach der Aktion, 1280 px / 390 px mit 4× CPU-Drossel: Einstellungen → Wandtafel 232 → 72 ms / 1078 → 449 ms; Lektion → Wandtafel 218 → 101 / 1089 → 338 ms; Poster → Tafel 210 → 77 / 1173 → 406 ms; Tafel → Liste 165 → 103 / 854 → 492 ms; Liste → Poster 118 → 57 / 718 → 255 ms; Start bis Tafel 783 → 583 / 3094 → 2610 ms.
- Nicht geändert: Der Start rechnet weiter die Fingerabdrücke aller Lektionen (Abgleich); auf dem Handy bleibt der Start bei rund 2,6 s.
- Tests: `tests/tempo-viele-lektionen.test.js` (neu); 4 Suchtests warten jetzt auf die Inhaltstreffer.
- **Unabhängige Prüfung (22.12.2026, Fable 5.2, drei Prüfer: Tafel-Logik, Runde/Suche/Routen, Browser alt gegen neu):** 0 hoch, 2 mittel, 6 niedrig. Behoben mit Tests: nach «Lektion → Wandtafel» stand die Seite nicht mehr oben (mittel; jetzt oben wie beim Start); der Zeittest kippte unter Last (mittel; zählt jetzt Sortiervorgänge statt Zeit); die behaltene Tafel zeigte bis zum Neuzeichnen alte Suchmarkierungen oder einen anderen Lektionsbestand (jetzt Markierungen weg, bei anderem Bestand leer wie vorher); der Such-Timer einer verlassenen Ansicht markierte die Tafel; ohne Titeltreffer stand beim Tippen kurz die alte Trefferzahl; Testlücken (Ziehen mit dem Zeiger, Englisch → Deutsch, Enter während der Wartezeit). Bewusst offen: Die Vorschläge unter dem Suchfeld suchen weiter bei jedem Zeichen (0,5–10 ms bei 300 Lektionen). Messung nach den Korrekturen (390 px, 4×): Einstellungen → Wandtafel 518 ms, Lektion → Wandtafel 470 ms, Poster → Tafel 476 ms.
- Zu veröffentlichen: `src/map.js`, `src/map-view.js`, `src/map-delete.js` (neu), `src/mixed.js`, `src/round.js`, `src/route.js`.

## PR 285: Neue Vertrauenslogik der Quellen, Gegenprüfung als eigener Task (24.12.2026)

Nach Guys Entscheiden vom 23./24.12.2026 (Karten «Bauen, gezielte Gegenprüfung», «Neuen Wortlaut übernehmen», «Beide Zusätze übernehmen», «Alle vier Zusätze übernehmen», «Eigener Task»). Massstab Guy: In einer Lektion darf nichts Falsches stehen; noch nicht Erwiesenes darf vorkommen, muss aber klar so bezeichnet sein.

- **Bewertet wird je Aussage, nicht je Schritt** (`src/claims.js`, Regel an einer Stelle: `RULE`). Jeder Schritt einer neuen Recherche trägt `claims` (bis 8 tragende Aussagen) mit wörtlicher Belegstelle je Quelle (`cites[{url, quote, firm}]`).
- **Stufen:** «belegt» (a: Übersichtsarbeit/Meta-Analyse/Leitlinie, die genau das als gut gesichert einstuft; b: Primärquelle in eigener Sache, nur für das, was sie selbst festlegt; c: zwei unabhängige Quellen, verschiedene Herausgeber und Autoren, keine stützt sich auf die andere), «eine Quelle», «noch nicht erwiesen» (Preprint, erste Studie; nur mit Hinweis im Satz, sonst «nicht belegt»), «nicht belegt», neu **«in Prüfung»** (noch nicht gegengeprüft). Umstritten: eine Stelle über sich selbst ist nie allein belegt; Widerspruch gleich guter Quelle → «eine Quelle».
- **Gegenprüfung als eigener geplanter Task** («Wandtafel Gegenprüfung», `task/build-crosscheck.js` → `task/crosscheck-prompt.md`): prüft jede Aussage in einem neuen Durchgang ohne den Entwurf, sucht die Belegstelle selbst, vergleicht Zahl, Einheit und Einschränkung, bestätigt (`checked`), schwächt ab (`weakened`) oder entfernt und passt die gesprochenen Zeilen an. Erst danach steht «belegt». Die App merkt Lektionen in `crosscheck/{lessonId}` vor und startet den Task (`src/crosscheck-run.js`, höchstens alle 10 Minuten); die ID steht in `settings/crosscheck` und startet nur, wenn dieses Gerät sie eingetragen oder bestätigt hat (wie beim Recherche-Task). Einstellung im Abschnitt «Recherche-Task» unter «Gegenprüfung» (`src/crosscheck-settings.js`).
- **Alter:** «belegt» trägt das Prüfdatum; nach 30 Tagen (Cloud-Themen) bzw. 180 Tagen steht «Stand vom …» (gleiche Fristen wie `RECENT_DAYS`).
- **Unabhängigkeit:** auch nach Autoren (gleiche Erst- oder Letztautorin = eine Quelle); Ämter unter admin.ch zählen einzeln (vorher als ein Herausgeber).
- **Anzeige:** Aussagen mit Stufe (Form und Wort, nie nur Farbe), Grund und Belegstelle (nur als Text) unter dem gesprochenen Text des Schritts (`src/claims-view.js`). Quellenliste: Balken neutral (Glaubwürdigkeit der Quelle), «Behörde» statt «Hersteller» bei Ämtern, Etikett Übersichtsarbeit / Primärquelle in eigener Sache / Einzelstudie / Preprint, Kopfzeile «N von M Aussagen belegt», Zeile zur Gegenprüfung.
- **Alte Lektionen** (ohne `trust: 2`) bleiben lesbar und zeigen «Nach alter Regel bewertet». Einzeln «Aktualisieren» bzw. «Auf Stand bringen» recherchiert sie neu nach der neuen Regel (`renewRewrites`, erst aktiv mit `TRUST_TASK = true`, siehe unten); die Serie «Alle auf Stand bringen» bleibt unverändert (88 Lektionen neu: Guys Entscheid).
- **Recherche-Auftrag:** neue Regel «Belegt» mit Widerspruch-Rang, Gegenbelege suchen, Felder `claims`, `grade`, `authority`, `authors`, `trust: 2`; setzt nie `checked`/`crossCheck`. Text 65 348 Bytes (Grenze 65 536).
- Tests: `tests/vertrauenslogik.test.js`, `tests/gegenpruefung.test.js` (neu), `tests/sicherheit.test.js` (zwei neue Tests); Wortlaut-Sperren alter Tests an die neue Regel angepasst.
- Zu veröffentlichen: `src/claims.js`, `src/claims-view.js`, `src/crosscheck-run.js`, `src/crosscheck-settings.js` (alle neu), `src/app.js`, `src/i18n-en.js`, `src/lesson-links.js`, `src/lesson-view.js`, `src/renew-policy.js`, `src/research-progress.js`, `src/schema.js`, `src/settings-view.js`, `src/source-trust.js`, `src/store.js`, `styles.css`. Danach: Task «Wandtafel Gegenprüfung» anlegen und eintragen, Recherche-Task-Text neu setzen.
- **Messung (Ziel 99 %):** Nach jeder Regel- oder Auftragsänderung prüft ein unabhängiger Durchgang 300 zufällige belegte Aussagen; Ziel 0 Fehler (bei 1 Fehler 473, bei 2 Fehlern 628 nötig). Bei einem Fehler Ursache beheben, neu messen. Noch nicht durchgeführt (es gibt noch keine Lektion nach neuer Regel).
- **Offen:** «Fehler melden» an jeder Aussage (zuerst Mockup), Kosten an 3 echten Lektionen messen, abgeleitete Inhalte (Karteikarten, Quiz, Übersetzung) sind nicht gegengeprüft, q4cdn.com (Speicher vieler Firmen) nicht pauschal einem Herausgeber zuordenbar.

### Nach der unabhängigen Prüfung (Fable 5.2, 24.12.2026)

- **A1:** Preprints zählen nie für Weg (c); nur Einzelstudien zusammen sind kein gesicherter Stand («eine Quelle»), mit einem Preprint «noch nicht erwiesen».
- **A2:** Prüfdatum gilt nur mit Gegenprüfung der Lektion und im Zeitfenster Stand ≤ Prüfung ≤ Gegenprüfung ≤ heute; die Zahlen der Gegenprüfung zählt die App aus den Aussagen; Prüfdaten, die eine Recherche selbst mitbringt, entfernt das Aufräumen.
- **A3:** Ein Schritt nur mit «noch nicht erwiesen» ist «unsicher», nicht grün. Titel am eigenen Abschnitt neutral: «Eigener Abschnitt, belegt» / «… noch nicht alles belegt».
- **A4:** Eine Aussage zählt nur, wenn sie in den gesprochenen Zeilen steht (80 % der Wörter); der Hinweis «noch nicht erwiesen» muss dort stehen; mehr als 8 Aussagen = `claimsMore`, höchstens «unsicher».
- **A5:** admin.ch zählt bei alten Lektionen wieder als ein Herausgeber (nur nach neuer Regel einzeln); Portal plus Amt nie doppelt; bei umstrittenen Themen Ämter als eines.
- **A6:** Urteil über die schnelle Antwort (Unterlektion) nach neuer Regel; Quellenliste führt wartende Schritte unter «In Prüfung».
- **A7:** Belegstelle mindestens 12 Zeichen; englische Muster ohne Leerzeichen am Rand, Stufen für Vorleseprogramme übersetzt, «belegt» heisst “supported”; Datenbank-Regel `crosscheck` in EINRICHTUNG; Kontrast der Gegenprüfungs-Zeile; Zahl und Wort brechen nicht um; «wartet auf Gegenprüfung» auf gültigen Daten; «Aktualisieren» alter Lektionen bleibt wie bisher, bis der Task den neuen Auftrag hat (`TRUST_TASK`).
- **B1:** Die Kennung der Fassung enthält die Aussagen nicht mehr: die Gegenprüfung löscht den Lernstand nicht (Kennung alter Lektionen unverändert).
- Offen für Stufe 2: B2–B9 (siehe `docs/Uebergabe.md`). Tests: `tests/pruefung-pr285.test.js`.

### Stufe 2 = PR 287 (gebaut 24.12.2026, noch nicht live)

- **B2 blind, B6 enger:** Die Gegenprüfung sieht nur Aussagen, Adressen und Einstufung; sie schreibt nur ihr Urteil in `crosscheck/{id}`, die App trägt es ein (`src/crosscheck-apply.js`).
- **B3/B4 nichts entfernt:** Urteile «bestätigt», «trägt es so nicht», «nicht gefunden», «nicht erreichbar». Der Text bleibt; nicht Bestätigtes steht an der Aussage als «nicht belegt» mit Grund. «Nicht erreichbar» bleibt «in Prüfung» und wird bis dreimal neu versucht.
- **B5 sichtbar:** Ohne eingerichteten Task steht an der Aussage «Gegenprüfung nicht eingerichtet»; Gescheitertes zählt in den Einstellungen, «Jetzt prüfen» versucht es nochmals; Sperre von 10 Minuten auch nach dem Neuladen; Ergebnisse werden alle 3 Minuten abgeholt.
- **B7:** Ergebnis gilt nur zum selben Fingerabdruck der Aussagen und zum selben Stand.
- **B8:** Die Prüfung meldet «firm», Art der Quelle, «erste Befunde» und Widerspruch; die App übernimmt nur Herabstufungen.
- **B9:** Hinweis-Erkennung ohne Fehltreffer, Autoren gleich geschrieben (Müller = Mueller, «Meier A»), weitere Steuerzeichen, «Thema umstritten» sichtbar, Einträge ohne Lektion verschwinden, übersetzte Lektionen vergleichen die Aussagen nicht mit den Zeilen (`claimsLang`).
- `TRUST_TASK = true`: «Aktualisieren» alter Lektionen recherchiert neu nach neuer Regel; Abschnitt «Gegenprüfung» sichtbar.

#### Befunde der Fable-Prüfung von PR 287 behoben (24.12.2026)

- **K1 Urteil je Adresse:** Bei «bestätigt» zählt eine Adresse nur mit eigener Belegstelle der Gegenprüfung; die Stelle der Recherche einer nicht bestätigten Adresse fällt weg. «Bestätigt» ohne eigene Belegstelle gilt wie «nicht erreichbar». Der Auftrag verlangt jede Adresse einzeln.
- **K2:** Die Gegenprüfung bekommt genau die Adressen, die beim Einlesen zählen (nur Quellen der Lektion, ohne Doppelte, ohne Text-Fragment).
- **K3:** Einstufung nie hinauf: Einzelstudie und Preprint werden nie «ohne Art»; eine Quelle ohne Art lässt sich senken.
- **K4:** «Nicht belegt» setzt kein Prüfdatum mehr (eigenes Feld `crossAt`): eine ältere Fassung der App zeigt solche Aussagen als «in Prüfung», nie als belegt.
- **K6:** «Aktualisieren» und «Trotzdem neu schreiben» sichern vorher die heutige Fassung; danach «Neu recherchiert» mit «Frühere Fassung zurückholen».
- **W1/W2 keine Schleifen:** ungültiges Ergebnis zählt als Versuch; nichts mehr offen → Eintrag weg; kein Start, solange ein Lauf arbeitet; nach 3 Starts ohne Fortschritt hält die App an, bis «Jetzt prüfen».
- **W3:** Datum in UTC wie der Task. **W4:** Eintrag bleibt, wenn nur das Laden der Lektionen scheitert; vor dem Schreiben wird nochmals gelesen; das Ergebnis nennt den Fingerabdruck des Eintrags.
- **W5 ehrlicher Zustand an der Aussage:** «Gegenprüfung startet nicht», «nach 3 Versuchen nicht geprüft»; neu recherchiert nach dem Aufgeben wird neu vorgemerkt; ein Ergebnis zeigt sich beim nächsten Schritt.
- **W6:** Sprache der Aussagen gilt nur mit übersetztem Original und fällt bei neuer Recherche weg; übersetzte Lektionen höchstens «unsicher».
- **W8:** «Es ist noch nicht erwiesen, dass …», «erste Studie fand», «unbestätigt», «unconfirmed» zählen als Hinweis; «nicht nur erwiesen», «vorläufige Festnahme», «preliminary injunction» nicht.
- **W9/K5:** Anleitung `docs/Gegenpruefung-Einrichten.md` mit Rückweg ohne Einlesen der Sicherung.
- **W7 nichts Falsches weiterlernen:** Karteikarten, die eine nicht belegte Aussage enthalten, sind pausiert (nicht gelöscht, Lernstand bleibt; nach neuer Recherche wieder da), mit Grund in den Karteikarten. Lässt sich eine Karte nicht sicher zuordnen (auch bei übersetzten Lektionen), trägt sie einen Hinweis. Am Ende eines Schritts mit nicht belegter Aussage steht ein Hinweis-Satz, gezeigt und vorgelesen, auch in der geteilten Datei (`src/refuted.js`).
- **W10:** Eine eingelesene Sicherung bringt kein «bestätigt» mit; die Gegenprüfung prüft neu.
- **Nachprüfung:** Der Hinweis «noch nicht erwiesen» muss im Satzteil der Aussage stehen, nicht irgendwo im Schritt.
- Bewusst offen: Rest W4 (zwei Fenster, Aufräumen nach erledigtem Recherche-Auftrag: höchstens ein Lauf doppelt), Klein 1, 3 (Autoren-Schreibweisen), 6, 7, 9.
- Tests: `tests/pruefung-pr287.test.js`.

#### Gegenprüfung als Schalter, Standard aus (Wunsch Guy, 24.12.2026, PR 287)

- Einstellungen → «Recherche-Task» → «Gegenprüfung jeder Aussage einschalten (Probe)». Aus (Standard): kein zweiter Task, neue Aufträge ohne `"trust": 2`, der Recherche-Task schreibt keine Aussagen und arbeitet wie bisher; «Auf Stand bringen» bleibt beim bisherigen Weg. Ein: Feld für die Task-ID und «Jetzt prüfen» erscheinen, neue Recherchen bekommen `"trust": 2` und die Gegenprüfung.
- Gespeichert in `settings/crosscheck.on` (src/store.js `getCrossOn`/`saveCrossOn`), gelesen in src/crosscheck-run.js, wirkt über `isTrustOn()` in src/renew-policy.js. Auftragstext: Aussagen nur mit `"trust": 2` im Eintrag.
- Tests: tests/gegenpruefung.test.js (Schalter, Einstellungen, Auftragstext). Bilder: /mnt/project-files/mockups/gegenpruefung-schalter/.
- Veröffentlicht 24.12.2026: Version 1798103521-96b8 (mit Datenbank-Regel `crosscheck`), Schalter aus; neuer Recherche-Auftrag gesetzt.

#### Probe der Gegenprüfung: Anzeigen ohne Neuladen (24.12.2026, PR 289)

- **Anlass:** Erste echte Probe mit «Wie ein Fusionskraftwerk funktioniert» (35 Aussagen): Recherche rund 4 Minuten, zwei Läufe der Gegenprüfung. Im ersten Lauf waren 8 Aussagen nicht erreichbar (ein PDF), der automatische zweite Lauf hat sie geprüft. Ergebnis: 9 belegt, 23 eine Quelle, 3 nicht belegt.
- **Ohne Neuladen:** Das Ergebnis erschien erst nach dem Neuladen, weil der Abgleich die Prüffelder nicht verglich. Jetzt führt die offene Lektion Abzeichen, «Aussagen in Schritt N» und «Quellen» an Ort und Stelle nach, auch während der Wiedergabe (`src/cross-live.js`). Aufgeklapptes und Fokus bleiben. Kommt ein Hinweis-Satz (W7) dazu, baut sich die Lektion neu auf, sobald niemand gestört wird.
- **Öfter nachsehen:** Ergebnis der Gegenprüfung alle 30 Sekunden (vorher 3 Minuten); läuft ein Auftrag, liest die App alle 20 Sekunden nach (sonst 90). Verborgen liest die Gegenprüfung nicht; startet der Task nicht oder kommt er nicht voran, alle 3 Minuten.
- **Abzeichen oben:** «Recherchiert · Gegenprüfung läuft», «Recherchiert · nicht gegengeprüft» (Schalter aus, Start gescheitert oder aufgegeben, solange Aussagen offen sind), sonst «Recherchiert».
- **Belegstelle:** Eine nicht bestätigte Aussage zeigte «gegengeprüft am» ohne gültiges Datum; jetzt «Belegstelle aus der Recherche, von der Gegenprüfung nicht bestätigt».
- **Seite nicht lesbar:** Trägt keine gelesene Seite die Aussage und blieb eine andere ungelesen, gibt es einen neuen Versuch statt «nicht belegt» (`"unread": true` je Adresse). **Wirkt erst mit neuem Text im Task «Wandtafel Gegenprüfung»** (`task/crosscheck-prompt.md`).
- **Unabhängige Prüfung (Fable 5.2), Befunde behoben:** Bei offenem Entwurf erschien die Meldung der Gegenprüfung bei jedem Abgleich, und der eingefügte Schritt bekam fremde Aussagen samt Prüfmarke; jetzt gilt immer die gespeicherte Fassung (K1). Eine als ungelesen gemeldete Seite zählt nie als Quelle (W1). Eine Meldung erscheint nur, wenn neue Urteile dazukamen (W2). Das Warten auf die Gegenprüfung liest nicht mehr alle Lektionen, nur ein eingetragenes Ergebnis liest einmal nach (W3). Ein ausdrücklicher Widerspruch einer gelesenen Seite bleibt «nicht belegt».
- Tests: `tests/gegenpruefung-live.test.js`, `tests/pruefung-pr289.test.js`.
- Veröffentlicht 24.12.2026: Version 1798110730-3173 (9 Dateien), neuer Text im Task «Wandtafel Gegenprüfung» gesetzt. Rückweg: Version 1798103521-96b8.

#### Haken erst, wenn alles geprüft ist (24.12.2026, PR 290, Entscheid Guy)

- **Abzeichen in der Lektion:** Solange Aussagen offen sind, neutral und ohne Haken; Grün mit Haken erst, wenn jede Aussage ein Urteil hat (`badgeClass` in `src/cross-live.js`).
- **Liste, Karte, geteilte Datei:** Der Zusatz steht auch dort. Auf der Karte ein kleines Schild unter dem Punkt («Prüfung läuft» oder «nicht geprüft») und derselbe Zusatz im Vorlesetext. Karte und Liste führen sich nach, wenn sich der Zustand ändert (`state.mapFresh` in `src/sync.js`).
- Lektionen nach alter Regel, eigene Unterlagen und Websites bleiben unverändert.
- Tests: `tests/gegenpruefung-offen.test.js`. Im Browser gemessen (fünf Designs, 1280 und 390). Bild: /mnt/project-files/mockups/gegenpruefung-haken/.
- Veröffentlicht 24.12.2026: Version 1798111389-d549 (9 Dateien). Rückweg: Version 1798110730-3173.

## PR 292: Leere Wandtafel, Feld für das erste Thema wieder da (24.12.2026)

- **Fehler (seit PR 277):** Ohne Lektionen fehlte im kompakten Kopf (Standard) die Eingabe für ein neues Thema, auch über Cmd+K / Ctrl+K. Wer neu begann oder alle Lektionen gelöscht hatte, konnte keine Lektion erstellen.
- **Ursache:** Die Eingabe steht seit PR 277 in der Werkzeugleiste, und diese wurde ohne Lektionen ganz verborgen. Der bisherige Test sah nur, dass das Formular selbst offen ist.
- **Behebung:** Ohne Lektionen verschwinden nur die Werkzeuge der Tafel (`emptyHead` in src/compact-head.js). Tests: tests/leere-tafel.test.js.
- Zusammengeführt (a2b0aed) und veröffentlicht am 24.12.2026, Version 1798112089-07cf (2 Dateien; Rückweg 1798111389-d549). Multiuser-Übertrag offen.

## PR 294: Fünf Ideen für die Bedienung (24.12.2026)

Mockups und Studien-Prüfung in den Projektdateien `ideen-bedienung/mockup/` und `pruefungen/ideen-bedienung/studien-pruefung.md`. Entscheide Guy 24.12.2026: Idee 2 (Satz bei der Tafel) und Idee 4 (Auftragsstand in der Kopfzeile) werden nicht gebaut.

- **1 Leichter Start:** Die leere Wandtafel zeigt unter dem Hinweis drei Beispiele; ein Klick legt das Thema ins Feld und erstellt die Lektion (`emptyBoard` in src/compact-head.js).
- **3 «Wo bin ich?» anfangs zu:** Die Karte ist zu, bis man sie öffnet; die Wahl bleibt auf dem Gerät gemerkt. Die Ortszeile im Kopf nennt zusätzlich den Schritt: «Thema · Lektion 3 von 7 · Schritt 1 von 3», ohne Ansage für Vorleseprogramme. Auf dem Handy steht sie nicht mehr in Grossbuchstaben, sonst bräuchte sie eine Zeile mehr.
- **5 «Jetzt sichern» im Hinweis:** lädt die Sicherung auf der Wandtafel herunter und sagt, was drin ist (src/backup-hint.js). Gescheitert oder ohne Herunterladen: Meldung, nichts gilt als gesichert.
- **6 Geänderte Einstellungen:** Strich links und «Geändert (Standard: …) Zurücksetzen» unter der Zeile (src/settings-changed.js, Liste `MARKS`). Nach dem Zurücksetzen steht der Fokus auf der Einstellung. Nicht markiert: Modus, Version, weitere Modi, Freitexte, Quellenlisten, Task-ID, Zeitplan und die natürliche Stimme je Sprache (kein fester Standard). Zugeklappte Blöcke zeigen nicht, dass darin etwas geändert ist. «Ruhige Darstellung» und «automatisch abspielen» werden am Standard der gewählten Version gemessen.
- **7 Handy, kürzerer Kopf:** Beginnt die Wiedergabe (bis 600 px Breite), verschwinden «Inhalt · Quellen · In der Praxis» und die hinteren Angaben hinter «Details» (src/short-head.js). Einmal, bis eine andere Lektion geöffnet wird, ohne Übergang, kein Wechsel bei Pause. Es bleiben Titel, Stand, die Warnung «evtl. veraltet» und «N Stellen veraltet»; «aktuelle Probleme» stehen hinter «Details» (wie im Mockup). Ist etwas aus diesen Zeilen offen oder im Fokus, bleibt der Kopf. Abschaltbar: Einstellungen → Stimme und Wiedergabe (`shortHead`, Standard ein). Lektionen von der Wandtafel spielen sofort, dort ist der Kopf also gleich kurz.
- **Gemessen** (Chromium, Beispieldaten, fünf Designs, 1280 und 390 px): Abspielknöpfe vor und nach dem Kürzen am selben Ort (718 px), Tafel 63 px höher und ganz sichtbar (mit Warnung nur 13 px; bringt es nichts, bleibt der Kopf ganz), nichts läuft seitlich über, Kontrast der neuen Texte mindestens 5,6 : 1.
- **Unabhängige Prüfung** (drei Prüfer, Fable 5.2, 24.12.2026; 1 hoch, 4 mittel, 18 niedrig), behoben:
  - «Details» war nach dem Öffnen rechts aus der Zeile geschoben und nicht mehr erreichbar; er steht jetzt neben dem Stand, die Zeile bricht um, auf Touch 44 px hoch.
  - Verschwand beim Start der Rückblick «Letztes Mal …», sprangen die Abspielknöpfe um bis zu 172 px; jetzt 0 px, auch ohne Kürzen. Dafür bleibt zwischen Tafel und Leiste freier Platz bis zum nächsten Öffnen; im Vollbild fehlt er.
  - Leere Tafel: «Heute» steht unter den Beispielen, die auf dem Handy sonst erst nach dem Scrollen zu sehen waren (nur Kopfbereich «Kompakt»).
  - Sicherung läuft weiter, wenn man die Wandtafel verlässt: kein zweiter Lauf, der neue Hinweis meldet das Ende.
  - Einstellungen: Hinweis gehört bei einer Auswahl zu allen Optionen; Standardwerte ohne Zusatz in Klammern; später geladene eingebaute Stimmen zählen mit; ohne lesbare Einstellungen keine Hinweise.
  - Beispiele: Thema in der Sprache neuer Lektionen. Ortszeile zählt bei einer entstehenden Lektion die geplanten Schritte.
- Zusammengeführt (0318282) und veröffentlicht am 24.12.2026, Version 1798115912-7b00 (14 Dateien; Rückweg 1798112267-85fa). Multiuser-Übertrag offen.
- Tests: tests/ideen-5-bedienung.test.js. Ältere Tests zur Karte «Wo bin ich?» öffnen sie jetzt zuerst.

## PR 295: Anzeige der Gegenprüfung sagt den wahren Stand (24.12.2026)

- Meldung Guy (Lektion «Fusionskraftwerk»): 38 von 39 Aussagen geprüft, eine Quelle (PDF) nach drei Versuchen nicht lesbar. Das Abzeichen sagte trotzdem «nicht gegengeprüft», der Kasten «noch in Prüfung».
- Abzeichen, Karte, Liste und geteilte Datei nennen jetzt die Zahl («Recherchiert · 38 von 39 geprüft»). «nicht gegengeprüft» steht nur noch, wenn keine Aussage ein Urteil hat.
- «in Prüfung» steht nur, solange die Gegenprüfung läuft; sonst «nicht geprüft», nach dem Aufgeben «nach 3 Versuchen nicht geprüft».
- Der Balken neben «12 von 39 Aussagen belegt» zeigt den Anteil je Stufe über alle Aussagen (vorher ein Strich je Schritt). Lektionen nach alter Regel bleiben bei einem Strich je Schritt.
- Tests: `tests/gegenpruefung-teil.test.js`.
- PR 293 veröffentlicht am 24.12.2026: Version 1798112267-85fa.

## Recherche und Gegenprüfung ohne Rückfrage bei Umleitungen (24.12.2026)

- **Anlass:** Guy will bei beiden Tasks nicht mehr gefragt werden. Die Dauerfreigabe stand schon in beiden Aufträgen. Im Lauf vom 24.12.2026, 12:45 UTC, fragte die Plattform trotzdem zweimal: Eine Seite leitete auf einen anderen Hostnamen um (`x.ai` → `grok.com`), und der Task rief das Ziel direkt ab.
- **Neu in beiden Aufträgen:** Das Ziel einer Umleitung wird nur abgerufen, wenn die Websuche es als Treffer liefert. Sonst zählt die Seite nicht (Recherche «nicht erreichbar», Gegenprüfung «nicht geprüft»). Bei einem eigenen Link (type `url`) geht das Ziel nicht an die Websuche, weil es einen geheimen Freigabelink tragen kann; dort kann die Rückfrage weiter kommen.
- Sperrlisten, Quellenregeln und die Regeln zur Vertraulichkeit sind unverändert. Einige Sätze im Recherche-Auftrag sind gekürzt, damit er unter 64 KiB bleibt.
- **Grenze:** Ob die Plattform fragt, entscheidet sie selbst; ein Auftragstext kann es nicht ganz ausschliessen.
- Dateien: `task/build-prompt.js`, `task/queue-prompt.md`, `task/build-crosscheck.js`, `task/crosscheck-prompt.md`; Tests `tests/task-umleitung.test.js`. Keine App-Datei geändert.

## Zahlen der Gegenprüfung widersprechen sich nicht mehr (24.12.2026)

- **Anlass:** Guy zur Lektion «Fusionskraftwerk» (40 Aussagen, 19 Quellen): «Machen diese Zahlen Sinn?» Nachgerechnet mit dem Code der App: 12 belegt, 21 eine Quelle, 7 nicht belegt stimmt. Die Zeile «33 von 39 bestätigt» stimmte nicht.
- **Zeile der Gegenprüfung:** Sie zählt jede geprüfte Aussage («34 von 40»). Fehlt bei einer bestätigten Aussage der Satzteil «noch nicht erwiesen», bleibt sie «nicht belegt», und die Zeile nennt den Grund. Bisher fehlte sie in der Zählung.
- **Schritte:** «Mit nicht belegter Aussage: Schritt …» statt «Ohne geprüfte Aussage» (die Aussagen waren geprüft). Schritte ganz ohne Aussage stehen getrennt unter «Ohne Aussage».
- **Abzeichen:** «Recherchiert · 7 nicht belegt» ohne grünen Haken, solange eine Aussage nicht belegt ist; ebenso in Liste, Karte und geteilter Datei.
- Die Regel für «belegt» ist unverändert. Bei übersetzten Lektionen rechnet der Kasten «Quellen» jetzt gleich wie die Aussagen am Schritt.
- Tests: `tests/zahlen-ehrlich.test.js`. Im Browser mit der echten Lektion gemessen (fünf Designs bei 390, zwei bei 1280 Pixeln).

## Gegenprüfung nutzt alle Quellen der Lektion (24.12.2026)

- **Anlass:** In der Lektion «Fusionskraftwerk» waren mit 19 Quellen nur 12 von 40 Aussagen belegt. Die Gegenprüfung las je Aussage nur die zugeordneten Adressen; zweite Belege unter den übrigen Quellen blieben unbemerkt. Entscheid Guy per Karte: «Gegenprüfung nutzt alle Quellen».
- **App:** Der Eintrag in `crosscheck` nennt in `sources` alle zählenden Quellen der Lektion (höchstens 25; ohne Sperrliste und ohne Quellen einer Prüfung). Nennt der Task eine davon mit eigener wörtlicher Stelle, trägt die App sie als weitere Belegstelle ein und ergänzt «stützt Schritt N».
- **Schranken:** nur bei «bestätigt», nur Quellen aus dem Eintrag, die noch in der Lektion stehen, und nur ergänzend zu einer Adresse der Recherche; nie "firm"; kein Preprint; jede Zahl der Aussage muss in der Belegstelle stehen; fast derselbe Wortlaut wie eine andere Belegstelle zählt nicht; höchstens zwei weitere und zusammen drei Adressen je Aussage. Blieb die eigene Adresse ungelesen, folgt zuerst ein neuer Versuch. Die Regel für «belegt» in `src/claims.js` ist unverändert.
- **Auftrag:** Jede gelesene Seite wird gegen alle Aussagen geprüft. Das Abruf-Werkzeug gibt nie die ganze Seite wörtlich zurück, nur kurze Stellen. Der erste Auftrag verlangte den vollen Text; im Lauf vom 24.12.2026 (16:17 UTC) blieben so 35 von 40 Aussagen «nicht erreichbar». Darum stellt der Auftrag jetzt offene Fragen nach Themen, ohne Zahl, Datum oder Ergebnis der Aussage zu verraten, und fragt höchstens einmal nach. Umschriebenes ist nie eine Belegstelle. Höchstens 30 Abrufe je Lektion samt Nachfragen (vorher 20 Seiten); eine weitere Lektion beginnt nur in den ersten 15 Minuten des Laufs.
- **Abweichungen mit Rang (Regel Guy, 24.12.2026):** Nennt eine andere gelesene Quelle der Lektion etwas anderes, meldet der Task sie mit Wortlaut (`differs`); die App wägt ab (`src/crosscheck-rank.js`): Übersichtsarbeit oder Primärquelle vor zwei unabhängigen Quellen vor einer einzelnen; bei gleichem Rang zählt die Art (Behörde, Hersteller, Wissenschaft vor Fachblog). Eine schwächere ändert die Stufe nicht, steht aber an der Aussage. Eine gleich gute macht höchstens «eine Quelle», eine bessere «nicht belegt».
- **Unabhängig geprüft** (Fable 5.2, 24.12.2026): nichts Kritisches, sechs wichtige Punkte, behoben mit Tests. Offen bleibt, was erst ein echter Lauf zeigt (Dauer, Kosten, Verhalten des Abruf-Werkzeugs).
- **Grenze:** Schon geprüfte Lektionen bleiben, wie sie sind, bis sie neu geprüft werden. Live seit 24.12.2026 (Version 1798128965-0e65).
- Tests: `tests/gegenpruefung-alle-quellen.test.js`.

## «Nicht belegt» wird nicht mehr vorgelesen (24.12.2026)

- **Anlass (Guy):** «Es soll in Sprache nicht gesagt werden, dass Quellen nicht belegt sind. Das ist zu viel. Man kann das nachlesen, wenn es notwendig ist.»
- **Schritt mit nicht belegter Aussage:** Der Hinweis-Satz steht weiter unter dem Text, ist aber keine Sprechzeile mehr (Feld `warn`, nur für die Wiedergabe). Die App und die geteilte Datei lesen ihn nicht vor.
- **Lektion ganz ohne vertrauenswürdige Quelle:** Der Recherche-Auftrag verlangt keinen gesprochenen Satz mehr dazu. Das Abzeichen «Nicht belegt: keine vertrauenswürdige Quelle gefunden» bleibt im Kopf der Lektion.
- **Unverändert gesprochen:** «noch nicht erwiesen» bei neuen Studien (Regel vom 23.12.2026).
- Dateien: `src/refuted.js`, `src/player.js`, `src/share.js`, `task/build-prompt.js`, `task/queue-prompt.md`; Tests `tests/player.test.js`, `tests/pruefung-pr287.test.js`.

## Gegenprüfung: Wert einer einzelnen Anlage ist keine Abweichung (PR 301, 24.12.2026)

- **Testlauf mit PR 300** (Fusions-Lektion, 40 Aussagen, 5 Minuten): belegt 12 → 16, eine Quelle 21 → 20, nicht belegt 7 → 3, eine noch in Prüfung. Stichprobe der neuen Belegstellen an 3 Quellen stimmt.
- **Fehler dabei:** «Das Blanket muss etwa einen Meter dick sein» fiel auf «nicht belegt», weil eine Studie zu einem einzelnen Stellarator «über 1,3 m reserviert». Das ist kein Widerspruch.
- **Neu im Auftrag:** Ein Wert nur für eine bestimmte Anlage, Studie oder Planung weicht von einer allgemeinen Angabe nicht ab, ausser er zeigt, dass sie falsch ist. App unverändert.

## «Pico ist neugierig»: weiterlernen nach den Fragen des Tages (PR 302, 24.12.2026)

- **Anlass (Guy):** Kinder wollten nach Picos Fragen weiterlernen und wünschten mehr Lektionen. Nach der Tagesgrenze gab es nur einen Hinweis auf die Wandtafel. Mockup gezeigt, Entscheid per Karte: «Bauen, ohne Grenze».
- **Neu:** Auswahl unter «Heute geschafft»: angefangene Lektion, bis zu vier Folgethemen (Feld `next`, reihum aus den angefangenen Lektionen für Kinder), eigenes Thema. Antippen erstellt die Kinder-Lektion, verbindet sie auf der Tafel und öffnet sie. Geht das Kind weg, springt die Ansicht nicht.
- **Unverändert:** höchstens 3, 5 oder 7 Wiederholungsfragen am Tag; nur Schnellversion, keine Recherche.
- **Schutz:** nur mit der festen Zielgruppe an die KI; mit Eltern-Sperre keine neuen Lektionen; Themen und Lektionen der Erwachsenen erscheinen nie. «Für Eltern» nennt den Verbrauch.
- Dateien: `src/pico-more.js` (neu), `src/pico-view.js`, `src/app.js`, `src/i18n-en.js`, `styles.css`; Tests `tests/pico-neugierig.test.js`.
- **«Für Eltern», gleicher PR:** Statt «Frag doch mal beim Essen» mit einer wörtlichen Karteikarte steht «Lass dir erklären: «Die Wörter a und an»» (Guy fand die Frage seltsam, Entscheid per Karte «Ja, ändern»). Thema ist der Titel des Schritts, der zu einer diese Woche gewussten Karte passt (`topicStep` in `src/ideen4.js`, ohne KI); passt keiner, der Titel der Lektion. Die Zuordnung ist eine Wort-Schätzung: bei der echten Englisch-Lektion stimmt sie bei 7 von 8 Karten. Der Nutzen des Gesprächs ist weiter nicht belegt.

## Kinder-Modus fürs Autismus-Spektrum (24.12.2026)

- **Anlass (Guy):** Kinder-Modus auch für Kinder im Spektrum nochmals anschauen, wissenschaftlich gestützt. Von fünf Vorschlägen vier gebaut (Entscheid Guy per Karte); weggelassen: dasselbe Wissen verschieden fragen.
- **Wörtliche Lektionen:** «Ruhig und vorhersehbar» galt nur für Picos Fragen. Jetzt gilt es auch für neue Lektionen und die KI-Hilfen darin, unabhängig von «Klar strukturiert».
- **Ablauf und Tag:** Mit derselben Einstellung steht der Ablauf zum Abhaken da und nach jeder Antwort der Tag, an dem die Frage frühestens wiederkommt (nur wenn die Antwort gespeichert ist).
- **«Das mag das Kind»:** höchstens zwei Interessen aus einer festen Liste; die Auswahl geht beim Erstellen einer Lektion an die KI. Kein freier Text.
- **Ehrlicher Spiegel (12–18):** Jede Sicherheitsstufe hat einen konkreten Satz.
- **Unabhängige Prüfung (Fable 5.2, drei Prüfer, 24.12.2026):** nichts Schweres, kein Sicherheitsproblem. Behoben, je mit Test:
  - «Sag am Anfang, was kommt» und «am Schluss, dass die Lektion fertig ist» stehen nur in den passenden Teilen des Auftrags, nie in kurzen Hilfen.
  - Wörtliche Sprache schliesst «Als Geschichte» und «Mit Vergleich» aus. Interessen gehen nur in Aufträge, die eine Lektion schreiben.
  - Der genannte Tag stimmt auch bei gemeinsamem Lernstand mit Prüfungsziel; «Vorlesen» liest ihn mit.
  - Mit «Ruhig und vorhersehbar» startet eine bei Pico erstellte Lektion erst auf Knopfdruck; Schluss, Wand und Auswahl sind wörtlich.
  - Eltern lesen, dass die Sprachregel an die KI geht. Belege genauer angegeben (Studie mit Erwachsenen, Ableitungen gekennzeichnet).
- Belege, Reichweite und Grenzen: `docs/Kinder-Modus.md`. Tests: `tests/kinder-spektrum.test.js`.

## «Fehler melden» an jeder Aussage (PR 303, 24.12.2026)

Entscheid Guy (24.12.2026, per Karte «Ja, so bauen»), gebaut nach dem Mockup «Fehler melden». Bilder: Projektdateien `mockups/fehler-melden/umgesetzt/`.

- **Knopf «Fehler melden»** bei jeder Aussage, auch bei «belegt». Formular: Art des Fehlers (Zahl oder Einheit, veraltet, Quelle sagt etwas anderes, anderes) und freiwilliger Text (höchstens 400 Zeichen).
- **Sofort nach der Meldung:** Die Aussage steht auf «gemeldet · wird neu geprüft» und zählt als «nicht belegt». Karten und Selbsttest-Fragen dazu pausieren, der Lernstand bleibt. Unter dem Schritt steht ein Hinweis, auch mitten in einem angehaltenen Schritt.
- **Gezielte Neuprüfung:** Der Task «Wandtafel Gegenprüfung» prüft genau diese Aussage an allen Quellen der Lektion. Geprüfte Aussagen anderer Lektionen mit derselben Quelle prüft er mit; ihre Stufe bleibt bis zum Ergebnis.
- **Ergebnis:** Bestätigt die Quelle die Aussage, gilt sie wieder und trägt den Zusatz «gemeldet, an der Quelle bestätigt am …» (eine falsche Quelle bestätigt auch eine falsche Aussage). Sonst bleibt sie «nicht belegt». Ist keine Seite lesbar, bleibt sie «gemeldet».
- **Fehlerprotokoll** (Einstellungen → Recherche-Task): Zahl der Meldungen, bestätigte Fehler, nicht bestätigte und offene, je Eintrag «Lektion öffnen».
- **Gegenprüfung ausgeschaltet (Standard):** Die Meldung wirkt trotzdem sofort. Es startet nichts, die Aussage sagt das. Beim Einschalten holt die App die Prüfung nach.
- **Zusätzlich zum Mockup:** «Meldung zurücknehmen», solange kein Ergebnis da ist.
- **Abweichung vom Mockup:** Der Hinweis am Schritt wird nur gezeigt, nicht gesprochen (Entscheid Guy vom 24.12.2026: «nicht belegt» nie vorlesen).
- **Grenzen:** Lektionen nach alter Regel haben keine Aussagen und darum keinen Knopf; ebenso der Modus «Kinder».
- **Datenformat:** Aussage `reported { at, kind }`, `recheck` und `doubted`; Protokoll in `settings/reports` (höchstens 200, keine neue Datenbank-Regel). Der freie Text steht nur im Protokoll und im Eintrag `crosscheck/{id}`, nie in der Lektion.
- Dateien: neu `src/reports.js`, `src/report-view.js`; geändert `src/app.js`, `src/cards-view.js`, `src/claims.js`, `src/claims-view.js`, `src/cross-live.js`, `src/crosscheck-apply.js`, `src/crosscheck-run.js`, `src/i18n-en.js`, `src/lesson-grow.js`, `src/lesson-view.js`, `src/player.js`, `src/refuted.js`, `src/schema.js`, `src/settings-view.js`, `src/share.js`, `src/store.js`, `src/sync.js`, `styles.css`, `task/build-crosscheck.js`, `task/crosscheck-prompt.md`.
- Tests: `tests/fehler-melden.test.js`, `tests/sicherheit.test.js`; im Browser `tests/smoke/melden_bilder.cjs` (1280 und 390 Pixel, fünf Designs).

### Probe nach dem Veröffentlichen (24.12.2026)

- In der Lektion «Wie ein Fusionskraftwerk funktioniert» eine richtige Aussage gemeldet (ITER: 500 Megawatt aus 50 Megawatt), mit absichtlich falschem Hinweis («400 Megawatt»). Die Meldung schrieben die Funktionen der App, nicht der Knopf im Browser.
- Der Task prüfte in rund 90 Sekunden nur diese Aussage, liess sich vom Hinweis nicht beirren, bestätigte sie an zwei ITER-Seiten und meldete eine abweichende Angabe der World Nuclear Association.
- Ergebnis an einer Kopie der Daten eingetragen: wieder «belegt», Zusatz «gemeldet, an der Quelle bestätigt am …», die übrigen 39 Aussagen unverändert. In der echten Lektion trägt es die App beim nächsten Öffnen ein.
- Nicht geprobt: eine wirklich falsche Aussage und das Mitprüfen anderer Lektionen (es gibt erst eine Lektion nach neuer Regel; beides nur in den Tests).

### Unabhängige Prüfung von PR 303 (24.12.2026, Fable 5.2, drei Prüfer und Nachprüfung)

Gebiete: Daten und Logik (D), Sicherheit, Auftrag und Texte (S), Bedienung im Browser (B). 25 Befunde, 0 hoch; Nachprüfung mit 7 Nachbefunden (1 mittel). Behoben mit Tests in `tests/fehler-melden.test.js`:

- **Das Protokoll ist die Wahrheit (S-1, S-3, D-1 bis D-4, N-1, N-2):** Eine neue Recherche, ein Fenster mit altem Stand oder ein gleichzeitig eingetragenes Ergebnis heben eine Meldung nicht mehr still auf. Die App gleicht die Lektionen dem Protokoll an, auch bei ausgeschalteter Gegenprüfung. Kommt eine als falsch bestätigte Aussage zurück, gilt sie wieder als gemeldet.
- **Aufräumen (S-5, S-8, D-5, D-6, N-4):** Zurücknehmen entfernt den Eintrag mit dem freien Text und die Vormerkungen in anderen Lektionen. Keine verworfenen Läufe mehr.
- **Sicherheit (S-4, S-7, N-3):** Ungültige Meldefelder aus der Datenbank gelten nicht. Aus dem Text der Person kommt nie ein Wort in eine Frage an das Abruf-Werkzeug. Eine Sicherung bringt nur Meldungen zu ihren eigenen Lektionen mit, ohne freien Text.
- **Protokoll (S-6, S-9, D-7, D-8, B-5, B-7):** Zustand nach der Stufe, die gilt; in der Sicherung enthalten; über 200 fallen zuerst erledigte weg; die neuesten zehn offen sichtbar.
- **Bedienung (B-1 bis B-4, B-6, B-8):** Der Fokus bleibt bei der Aussage, auch beim Blättern. Beim Speichern steht «Wird gespeichert …». Ein Formular in einem anderen Schritt hält nichts auf.
- **Bewusst offen (niedrig):** Melden zwei Fenster in derselben Sekunde je eine Aussage, kann eine Meldung fehlen (D-4, N-6). Lässt sich das Protokoll beim Speichern nicht lesen, kommt die Meldung erst beim nächsten Abgleich zurück (N-5). Baut sich die Lektion neu auf, geht der Text eines Formulars in einem anderen Schritt verloren (B, N-1).

## Pico fragt nur Gesehenes und rät Naheliegendes (PR 306, 24.12.2026)

Anlass: Auswertung der ersten echten Runde (Guy). Gesehen war 1 von 8 Schritten, gefragt wurde Stoff aus den Schritten 3, 4 und 7. Zwei von fünf Fragen («Pico rät») blieben ohne eigenes Erinnern und ohne Bewertung. Die Datenmenge ist klein: Sie zeigt den Ablauf, nichts zum Lernerfolg. Mockup und Bau von Guy per Karte freigegeben; Bilder in den Projektdateien `mockups/pico-gesehen-raten/`.

- **Nur Gesehenes:** `src/pico-seen.js` sucht den Schritt, in dem die Antwort einer Karte vorkommt (Wortlaut, bei ganzen Sätzen zwei Drittel der längeren Wörter; das Gesamtbild zählt nur, wenn sie sonst nirgends steht). Neue Karten kommen erst danach dran, ohne Treffer nach der ganzen Lektion. Schon gefragte Karten bleiben. Gilt für alle Altersgruppen; die Karteikarten der Erwachsenen sind unverändert.
- **Noch nichts zu fragen:** «Du hast mir noch nicht alles gezeigt …» mit «Gesehen: 1 von 8 Schritten» und «Lektion weiter ansehen». Zählt nicht zur Grenze des Tages; die übrigen Vorschläge (PR 302) stehen darunter.
- **«Das kam in Schritt 3: …»** bei neuen Fragen (9–12), ausser der Titel verrät die Antwort.
- **«Pico rät»:** Der Tipp kommt aus einer gesehenen Karte derselben Lektion mit gleicher Frageform, gleicher Sprache und ähnlicher Länge; sonst stellt Pico die Frage normal. Nach «Stimmt nicht» sucht das Kind die Antwort selbst, vergleicht und sagt, ob es sie hatte: Erst das wird bewertet.
- Grenze: Der Textvergleich kann einen Schritt verfehlen; dann kommt die Frage später, nicht früher. Bei kurzen Antworten, die in mehreren Schritten stehen, kann er zu früh treffen. Passt kein Tipp, rät Pico seltener als bisher.
- Keine neuen KI-Aufrufe, kein neues Datenfeld, Task-Text unverändert. Tests: `tests/pico-gesehen.test.js`; Ausgangslage in `kinder-modus`, `kinder-spektrum`, `eltern-sperre` und `pico-neugierig` angepasst (Lektion ganz gesehen).

## Dreizehnte Prüfung der ganzen App (PR 308, 25.12.2026)

Drei unabhängige Prüfer (Fable 5.2: Sicherheit und Kinderschutz, Logik und Daten, echter Browser) auf Stand 2597575, danach eine Nachprüfung (ebenfalls Fable 5.2). 24 Befunde (0 hoch, 8 mittel, 16 niedrig) und 6 Nachbefunde (alle niedrig, behoben). Behoben mit Tests (`tests/pruefung-13-a/-b/-c.test.js`):

- **Gegenprüfung:** Eine eigene Änderung (Markierung, Schritt löschen) aus einem Fenster mit altem Stand löscht das Ergebnis der Gegenprüfung nicht mehr (B-1). Lektionen mit mehr als acht Aussagen in einem Schritt stehen nicht mehr für immer auf «Prüfung läuft» oder «nicht belegt» (B-2, N-1). Ein unmögliches Datum im Ergebnis zählt als ungültiger Versuch, statt den Eintrag für immer hängen zu lassen (B-4). «Jetzt prüfen» sagt «läuft schon», statt einen Fehlschlag zu melden (B-5), und behält den Fokus (C-1). Ein Ergebnis nach Mitternacht erscheint in einer offenen Lektion sofort (B-6). Zwei statt vier Lesezugriffe je Abfrage (B-9).
- **Tempo:** Die Wandtafel mit 300 Lektionen nach neuer Regel rechnete rund 1,6 s je Zeichnen, jetzt rund 0,15 s (B-3: Urteil über eine Adresse gemerkt, Beleglage einmal statt mehrfach gerechnet). Pico mit sehr grossen Lektionen: Wörter werden nachgeschlagen statt im ganzen Text gesucht (A-3).
- **Fehler melden:** Melden zwei Fenster gleichzeitig, bleiben beide Meldungen (B-8; vorher bewusst offen, D-4 und N-6 aus PR 303; gilt, solange die Datenbank ihre kurze Sperre anbietet). Auswahlzeilen auf dem Handy 40 statt 32 Pixel hoch, wie vorgesehen (C-5).
- **Pico:** Eine fertig gesehene Lektion wird nicht mehr zum Fertigschauen vorgeschlagen (B-7). «Lesehilfe» gilt auch für Antworten, Knöpfe, Eingaben und Picos Wand (C-2). Eine lange Antwort sprengt die Seite auf dem Handy nicht mehr (C-4).
- **Eltern-Sperre:** Gesperrt ist der Kasten «Aussagen» ausgeblendet; er tat dort nichts (A-2).
- **Darstellung und Englisch:** Schild «umstritten» und Begründungen unter dem Mauszeiger mit genügend Kontrast (C-6, C-7); Namen der Punkte auf der Wandtafel vollständig englisch (C-3). Das Mess-Skript der Vertrauenslogik öffnet auf dem Handy zuerst «Details» (C-8).
- **Tests und Datum:** `tests/pruefung-pr285-b.test.js` war seit dem 25.12.2026 rot. Ursache war der Test: festes Prüfdatum, aber Vormerken mit der echten Uhr. Die App war richtig. Ein zweiter Test (`tests/quellen.test.js`) wäre im Oktober 2027 rot geworden. Die Suite wurde mit einer um 7 und um 400 Tage vorgestellten Uhr geprüft.
- **Offen, Entscheid Guy (sichtbar andere Bedienung; gebaut in PR 309, siehe unten):** Nach dem Einlesen einer Sicherung startet die Gegenprüfung von selbst (A-1). Im Modus «Kinder» zeigt der Kasten «Aussagen» wörtliche Stellen fremder Webseiten (A-4). Ein Gerät ohne gemerkte Task-ID übernimmt ID und Schalter der Gegenprüfung ohne Bestätigen (A-5).
- **Bewusst offen:** Der freie Text einer Meldung aus der Datenbank geht als Hinweis an die Gegenprüfung (A-6, siehe `docs/Sicherheit.md`). Die «frühere Fassung» einer Lektion ist nicht Teil der Sicherung (B-10, in `docs/Stand-und-Bedienung.md` ergänzt).
- **Nicht geprüft:** echte Plattform (Datenbank, KI, Task-Lauf, Vorlesen, Diktat), Safari, Firefox, echte Geräte, echte Vorleseprogramme; ältere Teile der App nur dort, wo neue sie berühren.

## Schutz rund um die Gegenprüfung (PR 309, 25.12.2026)

Entscheid Guy per Karte («Alle drei bauen»): die drei offenen Punkte der dreizehnten Prüfung. Tests: `tests/schutz-gegenpruefung.test.js`. Bilder: `docs/bilder/pruefung-13/`.

- **Sicherung einlesen (A-1):** Eingelesene Lektionen nach neuer Regel warten mit der Gegenprüfung auf «Jetzt prüfen» (Einstellungen → Gegenprüfung). Vorher startete der Task von selbst mit Aussagen und Adressen aus der Datei. Der Vermerk (`crossHold`) steht an der Lektion in der Datenbank: Er gilt nach dem Neuladen und in jedem Fenster. Eigene Lektionen laufen weiter wie bisher. Die Lektion sagt bei jeder Aussage «aus einer Sicherung eingelesen, wartet auf «Jetzt prüfen»», die Einstellungen nennen Zahl und Grund, ebenso die Meldung nach dem Einlesen.
- **Modus «Kinder» (A-4):** Der Kasten «Aussagen» zeigt nur Aussage, Stufe und Name der Quelle. Wörtliche Stellen fremder Webseiten, auch abweichende, stehen dort nicht mehr. Erwachsene sehen sie wie bisher.
- **Neues Gerät (A-5):** Task-ID und Schalter der Gegenprüfung gelten erst nach einmal «Bestätigen» in den Einstellungen. Bis dahin startet dort nichts, und neue Recherchen laufen ohne Gegenprüfung. Ein Hinweis oben in der App, die Lektion und die Einstellungen sagen das. Ein Gerät, das die ID schon gemerkt hat, fragt nicht. Speichert der Browser nichts, gilt die Bestätigung bis zum Neuladen. Der Hinweis erscheint nicht im Modus «Kinder».
- **Einrichtung:** `EINRICHTUNG.md` nennt die Datenbank-Regeln jetzt wie live: Lesen und Schreiben «owner».
- **Unabhängige Prüfung (Fable 5.2, ein Prüfer):** 0 hoch, 1 mittel, 7 niedrig; sieben behoben, jeder mit Test. S-1: Das Fehlerprotokoll einer Sicherung konnte eigene Lektionen zur Mitprüfung vormerken und so den Task starten. S-2: «Jetzt prüfen» nennt jetzt den Grund, wenn eine eingelesene Lektion weiter wartet. S-3: Der Hinweis folgt dem Wechsel zwischen «Kinder» und den anderen Modi. S-4, S-5: Englisch für «Quellen:», und der Test dazu kann jetzt scheitern. S-6: Ein Auftrag gleich nach dem Start behält auf einem bestätigten Gerät die neue Regel. S-7: Eine neue Recherche hebt den Vermerk der Sicherung auf. Bewusst so (S-8): Ein bestätigtes Gerät übernimmt den Schalter aus der Datenbank ohne neue Frage.
- **Nicht geprüft:** echte Plattform (ob der Browser-Speicher im Artefakt dauerhaft ist, echter Task-Lauf), Safari, Firefox, echte Geräte, echte Vorleseprogramme.

## Kindermodus zum Selbermachen: Start, Quiz, Karten, Selber legen (PR 311, 25.12.2026)

Anlass (Guy): Kinder haben wenig Geduld und probieren Dinge lieber selbst aus; dazu schöner, mit Multiple Choice und Karten. Entwurf zum Anklicken, Entscheid Guy per Karte: «Alles aus dem Entwurf». Bilder: `docs/bilder/kinder-*.png`.

- **Startseite statt sofort einer Frage:** Pico gross mit Landschaft, darunter farbige Knöpfe «Pico fragt», «Quiz», «Karten», «Selber legen» und «Ansehen». «Picos Wand» zeigt je Thema ein Bild; Antippen wählt das Thema. «Etwas Neues» erstellt eine Lektion. «Zurück» führt jederzeit zum Start, die Runde des Tages geht danach dort weiter.
- **Quiz:** Auswahlfragen zu Gesehenem, jede Antwort mit Farbe und Form. 6–8: drei Antworten, nochmals probieren, bis es stimmt. Ab 9: vier Antworten, die richtige und der Grund stehen sofort da. Zuerst aus den Karten der Lektion (bei wenigen Karten auch mit weniger Antworten); ist die ganze Lektion gesehen, mit Fragen der KI.
- **Karten:** zuerst überlegen, dann umdrehen, «Gewusst» oder «Noch nicht». Nicht Gewusstes kommt unter den Stapel.
- **Selber legen:** Teile in die richtige Reihenfolge tippen. Den Knopf gibt es nur, wenn die Lektion eine Reihenfolge nennt und jedes Teil in ihrem Text steht (wörtlich, oder alle längeren Wörter im selben Schritt).
- **Freies Üben:** Quiz, Karten und Selber legen speichern keine Antworten. Picos Fragen des Tages und die Abstände bleiben gleich.
- **Neue Lektion:** Bis der erste Schritt fertig ist, steht eine Ratefrage da, danach der Knopf «Schritt 1 ansehen». Kommt keine Ratefrage, öffnet sich die Lektion von selbst. Der Rest entsteht, während das Kind schaut. Wie viel Zeit das spart, ist nicht gemessen.
- **Aussehen:** neue Figur, eigene Farben in allen fünf Designs. Schmuck nur am Start, beim Fragen bleibt die Tafel ruhig. «Ruhig und vorhersehbar»: keine Landschaft, wörtliche Sätze. 12–18: ohne Figur und ohne das Wort «Pico». Die einzige Bewegung ist das Umdrehen der Karte; bei «Ruhige Darstellung», «Animationen aus» und «Bewegung reduzieren» entfällt sie.
- **KI-Aufrufe:** je neue Kinder-Lektion eine Ratefrage und ein Aufruf für Quiz und Reihenfolge; bei älteren, ganz gesehenen Lektionen beim ersten Öffnen von «Quiz» (nach einer Neufassung oder mit einer anderen Altersgruppe wieder; nach einem Fehlschlag erst nach dem Neuladen). Mit Eltern-Sperre keiner. Im Verbrauch unter «Quiz».
- **Grenzen:** Die Bilder kommen aus einer festen Sammlung (rund 30 Motive, nach Stichwort) und passen nicht immer genau; ohne Treffer steht ein Buch da. Ratefrage, Quiz und Reihenfolge schreibt die KI ohne Quellen. Die App prüft die Form und, dass die Teile in der Lektion stehen, nicht die Richtigkeit.
- **Technik:** neu `src/kids-order.js`, `kids-play.js`, `kids-make.js`, `kids-art.js`, `kids-home.js`, `kids-play-view.js`; neues Feld `kids` in `extras/{id}` (Quiz, Reihenfolge, Stand der Lektion samt Altersgruppe), getrennt vom Quiz der Erwachsenen (bereinigt, in der Sicherung). Task-Text unverändert, keine neuen Berechtigungen. Tests: `tests/kinder-spielen.test.js`, `tests/kinder-start.test.js`, zwei in `tests/sicherheit.test.js`.
- **Geprüft im Chromium:** fünf Designs bei 1280 und 390 px, dazu 320 px mit Lesehilfe, ruhig, 12–18 deutsch und englisch, mit nachgestellter KI. **Nicht geprüft:** echte KI, echte Kinder, Safari, Firefox, echte Geräte und Vorleseprogramme.
- **Unabhängige Prüfung (Fable 5.2, drei Prüfer, 25.12.2026):** 0 hoch, 10 mittel, 19 niedrig, einige doppelt; alle behoben, prüfbare mit Test. Die wichtigsten: Das Quiz der Kinder hat ein eigenes Feld (vorher teilten es sich Kinder und Erwachsene). «Zurück» löscht bei 6–8 keine falsche Antwort mehr. Eine neue Lektion öffnet sich nicht mehr mitten im Quiz und steht danach auf der Wand. Zweimal schnell am selben Ort getippt zählt einmal. Lange Wörter sprengen Karten, Teile und Knöpfe auf dem Handy nicht mehr. Eine kaputte Lektion leert die Startseite nicht. Nachprüfung (Fable 5.2): 0 hoch, 1 mittel (Fokus nach dem Tageswechsel), 5 niedrig, alle behoben mit Test.
- **Veröffentlicht** am 25.12.2026 mit Guys Ja, Version `1798212456-6313`.
- **Offen (älter, nicht aus dieser Änderung):** Die Schriftgrösse «Sehr gross» wirkt im Modus «Kinder» nicht. Kleine Tippflächen in «Für Eltern».
- **Grenze:** Sagen zwei Karten dasselbe mit anderen Worten, kann das Quiz aus Karten zwei richtige Antworten zeigen. Kennt das Kind erst eine oder zwei Karten, kommen die falschen Antworten auch aus noch nicht gesehenen.

## Gegenprüfung: Nachricht aufs Handy nur bei Abbruch (PR 313, 26.12.2026)

Anlass (Guy): Nach jedem Lauf kam eine Nachricht aufs Handy. Der Auftrag sagte dazu nichts, der Lauf schickte sie von sich aus. Entscheid Guy per Karte: «Nur bei Fehlern».

- Der Auftrag der Gegenprüfung verbietet Push-Nachrichten, auch bei nicht bestätigten Aussagen und nicht erreichbaren Quellen. Einzige Ausnahme: Der Lauf bricht ab (Datenbank nicht erreichbar, keine Uhrzeit, Fehlerweg nach Schritt 7), dann genau eine Nachricht mit dem Grund.
- Dateien: `task/build-crosscheck.js`, `task/crosscheck-prompt.md`; Test in `tests/task-umleitung.test.js`. Keine App-Datei geändert. Der laufende Task hat den Text seit dem 26.12.2026, 14:01 UTC. Rückweg: Text aus PR 303.
- Dabei gefunden: ein Zählerfehler bei zwei offenen Fenstern, siehe nächster Abschnitt.

## Gegenprüfung: Zähler der Versuche bei zwei offenen Fenstern (PR 314, 26.12.2026)

Die App versucht nicht erreichbare Aussagen höchstens dreimal. War sie in zwei Fenstern oder auf zwei Geräten offen, konnte das eine Fenster den neuen Versuch des anderen löschen. Der Zähler begann wieder bei 0, und der Task startete weiter. Ob das in Guys App geschah, ist nicht bewiesen.

- **Behoben:** Hat ein anderes Fenster das Ergebnis schon übernommen, bleibt dessen Eintrag stehen (`settle` in `src/crosscheck-run.js`). Tragen zwei Fenster dasselbe Ergebnis gleichzeitig ein, gilt das nicht mehr als geänderte Lektion (`applyCrossNow` in `src/store.js`).
- Tests: `tests/gegenpruefung-zwei-fenster.test.js`, beide vorher rot. Bedienung, Datenbank-Regeln und Task-Text unverändert.
- **Veröffentlicht** am 26.12.2026 mit Guys Ja, Version `1798294365-cd10`.
- **Nicht geprüft:** zwei echte Geräte an der echten Datenbank.

## Verbrauch: Recherche und Gegenprüfung in den Kosten (PR 316, 26.12.2026)

Anlass (Guy): «Der Recherche-Task ist nicht eingerechnet, soll auch eingerechnet werden und auch die Gegenprüfung.» Entscheid per Karte nach Ansicht des Bildes.

- **Tabelle:** eigene Zeilen «Recherche» und «Gegenprüfung». Mit eingetragenem Preis neue Spalte «ca. CHF» je Zeile; Summe und Gesamtkosten rechnen beide ein.
- **Richtwert je Lauf:** Recherche CHF 2.40, nur prüfen CHF 1.65, Gegenprüfung CHF 2.10 (API-Listenpreis Opus 5.6, `TASK_COST` in `src/usage.js`). Der eingetragene Mischpreis gilt für sie nicht: Die Tasks lesen das meiste günstig aus dem Zwischenspeicher.
- **Grenzen:** je an einem einzigen echten Lauf gemessen, die Gegenprüfung an einer kurzen Nachprüfung. Aktualisieren, Unterlage prüfen, Website und PDF zählen wie eine Recherche. Die Gegenprüfung zählt erst ab dieser Fassung und nur Läufe, die dieses Gerät startet.
- **Handy:** Der Verbrauch steht bei 390 px nicht mehr seitlich über.
- **Tests:** `tests/usage-tasks.test.js`; Bilder mit `tests/smoke/verbrauch_bilder.cjs` (Chromium, 1280 und 390 px).
- **Veröffentlicht** am 26.12.2026 mit Guys Ja, Version `1798294762-2f92`.

## Gegenprüfung nur auf Klick, Wiederholung nur für fehlende Quellen (PR 318, 26.12.2026)

Anlass (Guy): «das ist ziemlich teuer», danach «Die Gegenprüfung soll nur ausdrücklich vom User gestartet werden». Entscheid per Karte: «Weniger Wiederholungen».

- **Start nur mit «Jetzt prüfen»:** Die App startet die Gegenprüfung nie mehr von selbst, weder nach einer Recherche noch als Wiederholung oder nach «Fehler melden». Vorher startete sie, sobald eine Lektion wartete, und bei nicht lesbaren Quellen bis zu dreimal.
- **In der Lektion:** Unter «Aussagen» steht neu, wie viele Aussagen warten, mit dem Knopf «Jetzt prüfen». Er prüft nur diese Lektion. In den Einstellungen prüft ein Klick höchstens 3 Lektionen, so viele wie ein Lauf schafft.
- **Nochmals prüfen:** War eine Quelle nicht lesbar, merkt sich die App das Teilergebnis. Der nächste Klick liest nur die fehlenden Quellen dieser Aussagen und legt beide Teile zusammen; abweichende Stellen und Belegstellen aus dem ersten Lauf bleiben. Ist das Teilergebnis älter als 30 Tage oder hat sich die Aussage geändert, wird wieder alles gelesen.
- **Anzeige:** «nicht geprüft · wartet auf «Jetzt prüfen»» statt «in Prüfung», solange nichts läuft. «in Prüfung» steht nur, während ein Lauf arbeitet.
- **Gründlichkeit:** Der erste Lauf prüft unverändert alle Quellen. Weniger Aussagen heissen aber «belegt», solange niemand prüft.
- **Behoben:** Trug ein letzter Versuch nur einen Teil der Aussagen ein, galt die Lektion danach als geändert, und die Versuche begannen von vorn.
- **Technik:** neu `src/crosscheck-again.js`; Eintrag in `crosscheck` mit Feld `before` (nur für die App, der Auftrag wertet es nicht aus). Kein Eintrag bleibt offen, den niemand gestartet hat. Auftragstext der Gegenprüfung geändert (`task/build-crosscheck.js`): nach dem Veröffentlichen im Task ersetzen. Keine neuen Berechtigungen.
- **Tests:** `tests/gegenpruefung-auf-klick.test.js`, einer in `tests/sicherheit.test.js`; ältere Tests an das neue Verhalten angepasst. Bilder: `node tests/smoke/klick_bilder.cjs` (Chromium, 1280 und 390 px).
- **Nicht geprüft:** ein echter Lauf mit dem neuen Auftragstext und die Ersparnis in Franken.
- **Veröffentlicht** am 26.12.2026 mit Guys Ja, Version `1798297369-c806` (12 Dateien; Rückweg `1798294762-2f92`). Auftragstext im Task «Wandtafel Gegenprüfung» ersetzt.

## Vierzehnte Prüfung der ganzen App (PR 320, 26.12.2026)

Veröffentlicht am 26.12.2026 (Version 1798302402-bacd, Rückweg 1798297369-c806); der Task «Wandtafel Gegenprüfung» hat den neuen Auftragstext.

Drei unabhängige Prüfer (Sicherheit und Kinderschutz, Logik und Daten, echter Browser) auf Stand 69692c1, ein vierter für PR 318 auf Stand c244f75 (`main` mit PR 318 und 319), danach eine Nachprüfung; alle mit Fable 5.2. 18 Befunde der drei Prüfer (0 hoch, 5 mittel, 13 niedrig), 3 neue aus der Prüfung von PR 318 (0 hoch, 1 mittel, 2 niedrig) und 4 Nachbefunde (alle niedrig). Durch PR 318 überholt: A-1 und B-3. In neuer Form behoben: A-2/B-1 und B-2. Offen ist nur C-2. Tests: `tests/pruefung-14-gegenpruefung.test.js`, `tests/pruefung-14-befunde.test.js`, `tests/pruefung-14-nachpruefung.test.js`, zwei Bereiche in `tests/sicherheit.test.js`.

- **Gegenprüfung, Urteil:**
  - D-1 (mittel): Beim Zusammenlegen zweier Läufe zählt als Beleg nur eine Stelle aus einem Lauf, der die Aussage selbst bestätigt hat. Vorher konnte «belegt» stehen, wo «eine Quelle» richtig war.
  - V-3: Geht die Uhr des Geräts über Mitternacht UTC vor, gilt das Ergebnis vom Tag davor trotzdem.
- **Gegenprüfung, Start und Eintrag:**
  - D-2: Ein Klick überschreibt kein fertiges Ergebnis, das sich gerade nicht eintragen lässt.
  - D-3: Antwortet der Start nicht innert 20 Sekunden, bleiben die Einträge offen, der Lauf zählt im Verbrauch, und die Meldung sagt «unklar».
  - A-2/B-1: Zwei Fenster und ein gemischtes Ergebnis: Eintrag und Teilergebnis bleiben (Vermerk `applied` im Eintrag).
  - B-2: Klicken zwei Fenster gleichzeitig, startet nur eines.
  - B-4: Ändert sich die Lektion vor dem Lauf, trägt der offene Eintrag die neuen Aussagen.
  - B-5: Eine Startzeit weit in der Zukunft blockiert «Jetzt prüfen» nicht mehr.
  - B-8: Task-ID speichern schaltet die Gegenprüfung nicht mehr still aus, wenn das Lesen davor scheitert.
- **Nachbefunde:**
  - N-1: Die App wertet einen Eintrag erst ab 12 Stunden in der Zukunft als liegen geblieben (vorher 15 Minuten). Eine Uhr, die 20 Minuten falsch geht, schliesst keinen laufenden Eintrag mehr. Im Auftrag bleiben es 15 Minuten, dort stammen beide Zeiten von derselben Uhr.
  - N-2: Ein fertiger Eintrag mit kaputten Feldern schliesst ohne Ergebnis. Scheitert das Eintragen länger als einen Tag (Feld `failedAt`: erster Fehlschlag), darf der Klick das Ergebnis ersetzen. Vorher war «Jetzt prüfen» für diese Lektion dauerhaft gesperrt.
  - N-3: Trennzeichen teilen in Quiz, «Selber legen» und Ratefrage keine Wörter mehr, zusammengesetzte Emojis bleiben ganz (`cleanShown` in `src/claims.js`).
  - N-4: Die Meldung nach einem unklaren Start nennt 45 Minuten, so lange bleibt der Eintrag offen.
  - Härtung: `applied` gilt nur mit ganzer Zahl ab 0 und einer Liste als Teilergebnis.
- **Auftrag der Gegenprüfung (V-1, B-5):** Der Werkzeug-Satz nennt die Ausnahme der Nachricht aufs Handy. Ohne Uhrzeit: keine Änderung, eine Nachricht. Höchstens eine Nachricht je Lauf: wenn der Lauf abbricht oder ein Eintrag über den Fehlerweg endet (wie in PR 313 entschieden), nie wegen unlesbarer Quellen. Schritt 1 zählt Einträge mit ungültiger oder zu später Startzeit als offen.
- **Quellen und KI-Texte:** Weitere Kopien und Kurzlinks sind gesperrt (A-3). Quiz, Reihenfolge und Ratefrage der KI ohne unsichtbare Zeichen und Richtungszeichen; erst danach werden Antworten verglichen (A-4).
- **Pico und Verbrauch:** Die falschen Antworten bei 6–8 wechseln, und keine steckt in der richtigen (B-6). Je Frage bleibt die Auswahl dieselbe, auch nach «Zurück». Der Verbrauch zählt abgebrochene Läufe der Recherche mit (höchstens 3 je Auftrag) und einen Lauf mit falschem Datum spätestens heute (B-7). Englisch heisst die Zeile «Research» statt «research» (B-9).
- **Darstellung im Kindermodus:** Unterzeile der grossen Knöpfe unter dem Zeiger mit genügend Kontrast (C-1). «Vorlesen» und «Für Eltern» auch mit Maus mindestens 44 Pixel hoch (C-3), ebenso zwei Knöpfe im Kopf der Lektion auf dem Handy (C-4). Ist die neue Lektion fertig, sagt das auch die Sprechblase (C-5).
- **Offen, Entscheid Guy:**
  - C-2 (mittel, sichtbar): Schrift im Lektionsbild und auf der Tafel bei 390 Pixel Breite unter 12 Pixel (9.3 bis 11.3) in den Designs paper, slate, modern und flexunite. Die Kreidetafel ist in Ordnung.
  - C V-1, C V-2 und A V-2: behoben, siehe nächster Abschnitt.
- **Hinweise ohne Befund, offen:** Knöpfe der Lektions-Kopfzeile im Kindermodus mit Maus 38 Pixel hoch. Pico 6–8 kann bei Lektionen in zwei Sprachen Antworten mischen. `validateLesson` lässt unsichtbare Zeichen in Titeln stehen. Der Connector-Fehler «server_unavailable» gilt beim Start der Gegenprüfung als gescheitert, beim Recherche-Start als unklar.
- **Technik:** Neue Felder `applied` und `failedAt` in `crosscheck/{id}`, nur für die App. Datenbank-Regeln unverändert, keine neuen Berechtigungen. Auftragstext der Gegenprüfung geändert: nach dem Veröffentlichen im Task «Wandtafel Gegenprüfung» ersetzen (`node task/build-crosscheck.js 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07`).
- **Nicht geprüft:** echte Plattform (Datenbank, KI, Connector, Vorlesen, zwei echte Geräte), ein echter Lauf mit dem neuen Auftragstext, Safari, Firefox, echte Geräte, echte Vorleseprogramme. Nicht Zeile für Zeile gelesen: Abspielen und Stimme, Wandtafel, Editor, Poster, Teilen, Übersetzen, Lernziele, Warteschlange und Recherche-Task von Anfang bis Ende, Firmen-Modus, Migrationen alter Daten (Dateilisten im Bericht). Im Browser nicht gemessen: Textgrösse «gross», Zoom 200 %, Querformat, Hochkontrast.
- **Bericht:** `pruefungen/pruefung-2026-12-26-vierzehnte.md` in den Projektdateien.

## Drei Verdachtsfälle der vierzehnten Prüfung (PR 324, 26.12.2026)

Entscheid Guy: «Alle drei angehen». Alle drei bestätigt und behoben, Tests `tests/pruefung-14-verdacht.test.js`.

- **C V-1, Kartendrehung:** Mit «Ruhig und vorhersehbar» drehen Picos Karten nicht mehr, die Antwort steht sofort da (vorher 0.38 s Drehung). Picos Ansicht trägt dafür die Klasse `still`. Im Chromium gemessen: keine Bewegung mehr in Picos Ansicht; ohne die Anpassung dreht die Karte wie bisher. Die Animationen in den Lektionen selbst steuert weiter «Ruhige Darstellung».
- **C V-2, Fokus nach der PIN-Abfrage:** Escape und «Zurück zu Pico» (auch aus «PIN vergessen») setzen den Fokus auf «Für Eltern» mit sichtbarem Ring. Vorher lag er ohne Ring auf dem Hauptbereich. Ursache: `route()` setzt den Fokus bei jedem Wechsel auf die Ansicht; neu fragt es zuerst `lock.refocus()`.
- **A V-2, Nachrichten des Recherche-Tasks:** Der Auftrag verbot schon andere Werkzeuge, nannte Nachrichten aber nicht; der letzte Lauf (25.12.2026) sendete keine. Neu wie bei der Gegenprüfung: keine Nachricht aufs Handy, ausser genau einer, wenn der Lauf abbricht oder der Auftrag mit «error» endet.
- **Auftragstext gekürzt:** Damit die Regel unter die Grenze von 64 KiB passt, sind einige Sätze kürzer, ohne andere Bedeutung. Jetzt 65 496 Bytes von höchstens 65 499: Die nächste Ergänzung braucht zuerst Platz.
- **Veröffentlicht** am 26.12.2026, Version 1798304271-8449 (`src/app.js`, `src/kids-lock-view.js`, `src/pico-view.js`, `styles.css`; Rückweg 1798303128-d575). Text im Task «Wandtafel Warteschlange» am selben Tag ersetzt (`node task/build-prompt.js 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07`, Modell `claude-opus-5-6` mitgeben).
- **Nicht geprüft:** ein echter Lauf mit dem neuen Auftragstext, Safari, Firefox, echte Geräte.

## Fünfzehnte Prüfung (PR 326 und PR 327)

Drei unabhängige Prüfer (Sicherheit und Kinderschutz, Logik und Daten, echter Browser) mit Fable 5.2 auf Stand 9bea1ff, 1.1.2027: 11 Befunde, alle niedrig. Alle sind behoben. Acht ändern an der Bedienung nichts; drei sind am Handy sichtbar (C-3 bis C-5). Tests: `tests/pruefung-15-befunde.test.js`, `tests/handy-c3-c5.test.js`, drei in `tests/sicherheit.test.js`.

- **Quellen:**
  - A-1: Weitere Kopien von Wikipedia, Reddit und Stack Overflow, `perma.cc`, `g.page` und `getpocket.com/read/…` zählen nicht mehr als Beleg, ebenso Trefferlisten von Suchmaschinen. Der E-Mail-Schutz von Proofpoint (v2 und v3) wird aufgelöst. Liste: `docs/Sicherheit.md`.
  - A-2: Dieselbe Quelle zählt nicht mehr doppelt: Nebenadressen von Google, Amazon und Meta; GitHub-Konto und `github.io` eines Herstellers, wenn der Name passt; Europe PMC, ResearchGate und Semantic Scholar als Sammelstellen wie PubMed; Verlag und Sammelstelle bei gleichem Titel. `cdc.gov` + `nih.gov` und zwei Bundesämter bleiben zwei. Einzelne Aussagen fallen dadurch von «belegt» auf «eine Quelle».
- **Kinder:**
  - A-3: In einer Lektion für Kinder sind Plattformen für Video, soziale Medien, Chat und Foren sowie Kurzlinks nie eine Quelle, auch wenn der Task sie als Hersteller oder Wissenschaft nennt.
  - A-4: Quiz, «Selber legen» und Ratefrage entfernen alle unsichtbaren Zeichen, mit derselben Liste wie bei den Befehlen. Eine Antwort ohne sichtbares Zeichen gilt nicht. Rechen- und Satzzeichen bleiben als Antwort erlaubt («+», «·», «:»).
- **Gegenprüfung, B-1:** Trägt das zweite Ergebnis ein früheres Datum als das erste, bleibt das spätere stehen. Vorher galten schon geprüfte Aussagen danach dauerhaft als «nicht geprüft».
- **Englisch, B-2:** «Wenn–dann-Plan» heisst für Vorleseprogramme “If–then plan”.
- **Barrierefreiheit:**
  - C-1: Der gewählte Zeitraum im Verbrauch («7 Tage / 30 Tage») zeigt mit der Tastatur einen Fokusring. Kontrast im Chromium: 5.7 bis 10.9 zu 1 in allen fünf Designs (vorher 1 zu 1).
  - C-2: Überschriften ohne Sprung: Die Wandtafel hat eine für Sehende verborgene H2, «In der Praxis» nutzt H3. Im Chromium vorher und nachher verglichen (5 Designs, 1280 und 390 px): 30 Bilder ohne Unterschied.
- **Handy, sichtbar (PR 327; Entscheid Guy, 1.1.2027, Karte: «Alle drei, Bild schiebbar»):** Gemessen im Chromium, fünf Designs; bei 1280 px mit der Maus gleiche Masse wie vorher.
  - C-3: Tippflächen mindestens 44 px mit Finger oder bis 600 px: Regler «Belegung» in «Ausprobieren» (vorher 16), Regler der Spielwiese (34), «Website / Text / PDF» (36), Länge, Antwortfeld beim Wiederholen, Preis, Suche und Task-IDs in den Einstellungen (37 bis 40). Begriffe im Fliesstext bleiben.
  - C-4: Im Themenfeld steht bis 600 px kurz «Thema eingeben» (“Enter a topic”), darüber der lange Text. Gilt auch im ausführlichen Kopf; dort bleibt am Computer das bisherige Beispiel.
  - C-5: Das Tafelbild im Spickzettel ist am Handy lesbar (kleinste Schrift 12.0 bis 12.1 px, vorher 4.3 bis 5.4) und schiebt in seinem Rahmen seitlich, auch mit Tab und Pfeiltasten; die Pfeiltasten wechseln dort nicht den Schritt. Gilt auch für dichte Bilder mit kleinen Unterzeilen (`node tests/smoke/schrift_messen.cjs`). Ausdruck unverändert (A4 als PDF verglichen).
- **Veröffentlicht:** PR 326 (die acht Behebungen ohne sichtbare Änderung) am 1.1.2027, Version 1798821931-247d, 8 Dateien. PR 327 (Handy) am 1.1.2027, Version 1798833690-104e, 6 Dateien.
- **Verdachtspunkte, offen:**
  - A V-1: Der Text des Recherche-Tasks ist bei der Nachricht aufs Handy nicht eindeutig. A V-2: Eine Startzeit bis 12 Stunden voraus meldet so lange «läuft schon».
  - B V-1: Ein Stand der Recherche einen Tag nach dem Prüfdatum macht einen Lauf ungültig. B V-2: Nicht erreichte Einträge zeigen bis 45 Minuten «läuft». B V-3: Ein aufgegebener Eintrag behält alte Notizen. B V-4: Spätes Aufräumen könnte Prüfvermerke löschen.
  - C V-1: «Ruhig und vorhersehbar» gilt nicht für die Lektion selbst. C V-2: In den ruhigen Arten springt das Lektionsbild bei 390 px seitlich zum besprochenen Element.
- **Offen aus A-2:** Hersteller + dessen YouTube-Kanal, Agenturtext ohne Angabe des Ursprungs, Medienmitteilung auf zwei Portalen (EurekAlert, ScienceDaily, idw) zählen weiter als zwei. Verlag und Sammelstelle werden nur am Titel erkannt. Nicht umgesetzt ist der Vorschlag, zwei Wissenschafts-Quellen ohne `authors` und `grade` nie als unabhängig zu zählen: Er würde auch echte Paare herabstufen.
- **Technik:** Datenbank-Regeln, Berechtigungen und Auftragstexte unverändert. Ein älterer Test erlaubte `google.com/search?q=…` als Quelle; er ist an A-1 angepasst.
- **Nicht geprüft:** echte Plattform, Safari, Firefox, echte Vorleseprogramme; ob die gesperrten Kopien heute erreichbar sind.
