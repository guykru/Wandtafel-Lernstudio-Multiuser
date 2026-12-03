# Wandtafel Lernstudio – Neuerungen 2

Stand: 3.12.2026 (zuletzt: eigene Unterlagen mit Bildern und Abzweigungen prüfen, PR 110). Fortsetzung von «Wandtafel Lernstudio – Neuerungen» (am 2.12.2026 abgetrennt, damit beide Dokumente in einem Stück lesbar bleiben). Wo dieses Dokument älteren widerspricht, gilt dieses. Kopie im Repository unter `docs/Neuerungen-2.md`.

## Recherche-Task nur von Hand (2.12.2026, PR 78)

- **Entscheid Guy:** Der geplante Task läuft nicht mehr automatisch, weil jeder Lauf viel Nutzung braucht. Standard ist «Nur von Hand». Sein Zeitplan steht seit 2.12.2026 auf `CRON_TZ=Europe/Zurich 0 0 29 2 *` (nächster Termin 29.2.2028). Ganz abschalten geht nicht, ohne den Start von Hand zu gefährden. Modell bleibt Opus 5.5.
- **Einstellungen → «Recherche-Task»** (neuer Abschnitt, Mockup vom 2.12.2026):
  - Wahl «Nur von Hand» oder «Automatisch alle 3 Stunden» (7, 10, 13, 16, 19 und 22 Uhr).
  - Unter der Wahl: «Nächster automatischer Lauf: keiner» bzw. «heute/morgen kurz nach HH:MM».
  - Zähler der Warteschlange (wartet, in Arbeit, mit Fehler) und «Jetzt abarbeiten» (arbeitet wie auf der Wandtafel die ganze Warteschlange ab; gesperrt, wenn nichts wartet).
  - Scheitert das Umstellen (Freigabe, Connector), bleibt die bisherige Wahl und eine Meldung sagt warum. Nach einem Zeitlimit heisst es «Unklar, ob der Zeitplan umgestellt wurde»: dann die gewünschte Wahl später nochmals treffen.
- **Anderswo:** Ein wartender Auftrag zeigt bei «Nur von Hand» «Wartet auf «Jetzt abarbeiten»» statt «nächster Lauf kurz nach …» (in der Lektion seit Prüfung 12 «Jetzt starten», siehe unten). Meldungen nennen dann keinen nächsten Lauf. «Gründlich recherchieren» startet den Task wie bisher sofort.
- **Technik:** Die App hat zusätzlich die Berechtigung `update_trigger` (Connector «Claude Code Remote»). Sie schickt nur Task-ID, Zeitplan und Modell, nie den Auftragstext, und nur für eine auf dem Gerät bestätigte Task-ID. Die Wahl steht in `settings.taskAuto` (Standard `false`; die Sicherung enthält sie, beim Einlesen wird sie aber nicht übernommen). Der Task wird zum Anzeigen nicht abgefragt (die Abfrage liefert jedes Mal den ganzen Auftragstext); die Zeit rechnet die App aus den festen Zeiten. Dateien: `src/task-schedule.js`, `src/task-box.js`. Tests: `tests/task-schedule.test.js`, Recherche-Task-Tests in `tests/app.test.js`.
- «Alle Lektionen erneuern → Über die Warteschlange» verweist für den Rest nach einem Limit auf «Jetzt abarbeiten».
- EINRICHTUNG.md: neue Tasks werden «nur von Hand» angelegt.
- Nachgeführt (PR 79): Der Block geht mit, solange die Einstellungen offen sind. Die Zähler ändern sich, sobald sich die Warteschlange ändert, die Zeile zum nächsten Lauf jede Minute. Der Zeitgeber endet, sobald der Block nicht mehr angezeigt wird. Tests: zwei weitere Recherche-Task-Tests in `tests/app.test.js`.
- Zwei gleichzeitig offene Einstellungen konnten parallel umstellen (mit PR 83 behoben, siehe unten).

## Prüfung 11 (2.12.2026, PR 80)

Drei unabhängige Prüfer (Funktion und Daten; Stimme, Wiedergabe und Tafel; Oberfläche). Alle wichtigen und kleinen Befunde sind behoben, jeder mit einem Test, der den Fehler zuerst zeigte (`tests/pruefung11.test.js`). Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Recherche-Task**
- **Gescheiterter Sofortstart bei «Nur von Hand»:** Bisher blieb der Auftrag mit «Als Nächstes an der Reihe» stehen, der Knopf war gesperrt, und kein Lauf holte ihn mehr ab. Jetzt heisst der Knopf in der Lektion «Jetzt starten» und startet nochmals; die Meldung endet mit «Der Auftrag wartet, bis du «Jetzt starten» drückst.». Läuft gerade ein anderer Auftrag, nimmt der Lauf ihn ohnehin mit; dann bleibt es bei «Als Nächstes an der Reihe».
- **Wahl aus einem anderen Fenster:** Beim Öffnen der Einstellungen liest die App die Wahl «Nur von Hand / Automatisch» frisch (vorher zeigte ein zweites Fenster weiter die alte). Lässt sich die Wahl nicht speichern, sagt die Meldung das.
- **«Jetzt abarbeiten» in den Einstellungen** meldet den wirklichen Stand wie auf der Wandtafel (z. B. «Arbeitet alles ab: Lauf 1, noch 3 offen …» oder die Freigabe-Meldung), nicht mehr fest «Abarbeiten läuft».
- **Fehlende Berechtigung:** Fehlt `update_trigger` im Manifest, heisst es «Die App hat keine Berechtigung, den Zeitplan des Tasks zu ändern (update_trigger, siehe EINRICHTUNG.md).» statt einer Freigabe-Meldung. EINRICHTUNG.md nennt das Werkzeug im Manifest.
- **Zeit des nächsten Laufs:** Meldet der Task beim Umstellen seinen nächsten Lauf, zeigt die App diese Zeit («heute um 13:08»; der Server legt den Lauf auf eine Minute nach eigener Wahl). Ist sie vorbei, rechnet sie wieder selbst («kurz nach 16:00»).
- **Block «Recherche-Task»:** Texte stimmen mit dem Verhalten überein (der Task startet auch über «Nur Probleme und Praxis prüfen», Website und «Alle Lektionen erneuern»), «Claude-Kontingent» statt «Nutzung», Radios mit kurzem Namen und Beschreibung, Fokus bleibt nach Umstellen und «Jetzt abarbeiten» (aria-disabled statt disabled). Die Anleitung nennt den Abschnitt.

**Stimme und Tafel**
- **Abzweigung (1a):** Der Schritt danach zeigte die geerbte Tafel erst am Schrittende. Jetzt zeichnet ein gewöhnlicher Schritt auf der Tafel des letzten gewöhnlichen weiter und überspringt Abzweigungen (wie Bildschritte); beim Anhängen wird nichts mehr flachgelegt.
- **Claude-Stimme:** Eine verspätete Positionsmeldung der abgelösten Lesung schiebt die Sätze der neuen nicht mehr vor (Positionen zählen erst, wenn der neue Text zu hören ist). Bricht die Lesung kurz nach einem geschätzten Satzanfang ab, beginnt die Wiederholung beim Satz davor. Die Ersatzstimme übernimmt ein während der Lesung geändertes Tempo.
- **Kreide:** dreht auf dem kürzesten Weg (vorher bis 310° im Kreis). Pause hält auch die Fahrt zu einem Kasten an, fliegende Wörter landen sofort.
- **Leck:** Jede neue Tafel räumt die Dokument-Lauscher alter Tafeln weg, auch wenn dort nie etwas den Fokus hatte.

**Oberfläche und Texte**
- «Karte aufräumen», «Ganze Karte», «Als Karte», «Karte verkleinern/vergrössern» heissen jetzt «Tafel …» (Verwechslung mit Karteikarten).
- Englisch: Zähler «1 wartet …», neue Meldungen, «Data and system» als Verweis, “” statt «» in drei Texten. Zusammengesetzte Meldungen werden an bis zu drei Satzgrenzen übersetzt.

**Tests:** Feste Wartezeiten in fünf Testdateien durch Warten auf das Ergebnis ersetzt (unter Last scheiterten sie gelegentlich); Zeitgrenze eines Laufzeit-Tests auf 1,2 s. Zwei volle Läufe hintereinander grün (1660).

**Nachprüfung (unabhängig):** behoben:
- **Kritisch, durch die Korrektur der Abzweigung entstanden:** Beim Neueinlesen (jedes Öffnen) nahm die Prüfung der Lektion für den Schritt nach einer Abzweigung noch die Tafel der Abzweigung. Pfeile auf geerbte Elemente oder Elemente mit gleicher id fielen weg. Jetzt führt `validateLesson` wie `sceneOf` eine eigene Tafel für gewöhnliche Schritte.
- Nach «Jetzt abarbeiten» überschrieb dessen Stand jede spätere Meldung im Block.
- «Jetzt starten» erscheint nur nach einem hier gescheiterten Start (Freigabe, Connector, Fenster) oder wenn der Auftrag schon über 5 Minuten wartet; sonst könnte ein eben anderswo gestarteter Lauf doppelt angestossen werden. Der Hinweis «… wartet, bis du «Jetzt starten» drückst» steht nur, wo ein neuer Start hilft. Ein zweiter Versuch heisst «Neuer Startversuch.».
- Während des Umstellens übernimmt das Nachlesen der Einstellungen die alte Wahl nicht.
- Mit `aria-disabled` gesperrte Knöpfe sehen gesperrt aus.
- Nach einer Pause mitten in der Fahrt setzt sich die Kreide am Ziel ab und tippt nicht in der Luft.
- «Stand und Bedienung» nennt die neuen Namen «Tafel …».

**Bekannte Grenze (mit PR 83 behoben, siehe unten):** Positionsmeldungen der Claude-Stimme tragen keine Kennung der Lesung.

## Grenzen behoben, Einstellungen aufgeräumt (2.12.2026, PR 83)

- **Claude-Stimme, verspätete Positionen:** Die Plattform nennt bei einer Positionsmeldung keine Lesung. Die App nimmt eine Position nur an, wenn sie plausibel ist: Gehörte Zeit wächst höchstens so schnell wie die Uhr (Faktor 1,2, plus 1 s Spiel). Eine Meldung der abgelösten Lesung springt weiter, als seither Zeit vergangen ist, und fällt weg – auch wenn die neue Lesung schon zu hören ist. Restgrenzen (klein): Wird eine Lesung schon nach weniger als rund 1 s abgelöst, kann deren späte Meldung die neue um höchstens etwa 1 s vorschieben. Meldet die Stimme den ersten Satz erst deutlich nach dem Tonbeginn, erscheinen die Kästen am Anfang bis etwa 1–2 s später.
- **Zwei Fenster stellen gleichzeitig um:** Wer den Zeitplan umstellt, hält eine kurze Sperre der Datenbank (5 s, jede Sekunde verlängert), bis Umstellen und Speichern fertig sind. Ein zweites Fenster meldet «Ein anderes Fenster stellt gerade um. Versuch es in ein paar Sekunden nochmals.». Hat ein anderes Fenster die gewünschte Wahl schon eingestellt, schickt dieses nichts an den Task und zeigt «Das ist schon so eingestellt (in einem anderen Fenster umgestellt).». Scheiterte hier zuletzt das Speichern, gibt es diese Abkürzung nicht (sonst bliebe der Task falsch eingestellt). Lesen und Speichern haben Zeitlimits (3 s bzw. 5 s); ein hängendes Lesen hält das Umstellen nicht auf.
- **Einstellungen aufgeräumt (Bild Guy: Lücke unter «Neue Lektionen»):** zwei Spalten, jede für sich gestapelt. Links Aussehen, Neue Lektionen, Recherche-Task; rechts Lernen, Stimme und Wiedergabe; darunter Daten und Technik. Sprungmarken in dieser Reihenfolge. Die Task-ID steht oben im Block «Recherche-Task» (vorher unter «Daten und Technik»); Meldungen und EINRICHTUNG.md verweisen dorthin. Leere Zeilen nehmen keinen Platz mehr ein, «Warteschlange» ist ein kleiner Zwischentitel.
- Unabhängig geprüft; behoben: falsche Abkürzung «schon so» nach gescheitertem Speichern, hängendes Lesen, Sperre zu kurz für Fenster im Hintergrund, Statuszeile bleibt für Vorleseprogramme im Dokument, Task-ID weiter oben, einheitliche Verweise.
- Technik: `voice.js` (`MAX_SPEED`, `POS_SLACK`, `lastAt`), `store.js` (`switchTask`, `taskUnsaved`), `task-box.js` (`idField`), `settings-view.js` (`.set-col`). Tests: `tests/grenzen.test.js`.

## Prüfung 12 (2.12.2026, PR 84)

Drei unabhängige Prüfer (Daten, Speicher und Erzeugen; Lernen und Üben; Lektion und Oberfläche). Alle wichtigen und kleinen Befunde sind behoben, jeder mit einem Test (`tests/pruefung12.test.js`, dazu angepasste ältere Tests). Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Abzweigungen («Die Frage wird zur Tafel»)**
- Eine zweite Frage beim selben Schritt kam vor die erste Abzweigung (Nummern vertauscht, Elemente fielen weg). Jetzt steht sie danach (2a, dann 2b) und baut auf dem Schritt selbst auf, nicht auf der ersten Antwort. Das gilt auch, wenn man gerade die Abzweigung ansieht.
- Tafel-Regel je Glied: Eine Abzweigung zeichnet auf der Abzweigung derselben Frage direkt davor weiter, sonst auf dem gewöhnlichen Schritt; ein gewöhnlicher Schritt überspringt alle Abzweigungen davor. `sceneOf` und `validateLesson` rechnen gleich (vorher doppelte Elemente, wenn später eine weitere Abzweigung folgte).
- «Verwerfen» behält die im Entwurf gesehenen Schritte der Lektion (vorher löschte das nächste «Anhängen» sie auch im Speicher).
- Notizen springen nach einer Abzweigung oder einem gelöschten Bildschritt zum richtigen Schritt (über den Titel gesucht). Notizen, «Zu Schritt …», «Schritt … nochmals ansehen» und die Schrittwahl beim Aufbauen nennen die Nummer wie im Inhalt (z. B. «2a»).

**Daten und mehrere Fenster**
- Eine Bearbeitung aus einem anderen Fenster unterbricht nicht mehr, wer zuhört oder tippt: «Die Lektion wurde in einem anderen Fenster bearbeitet. Die Änderung erscheint, sobald du fertig bist.»
- Wartet eine neue Fassung (Task, «Neu erzeugen»), beginnt der Fortschritt sofort neu (und beim Erscheinen nochmals); vorher blieb der alte, wenn man zuerst eine andere Lektion öffnete.
- Einstellungen und die Prüfung «Aktuelle Probleme» schreiben nur die geänderten Felder (`update`); eine gleichzeitige Änderung in einem anderen Fenster geht nicht mehr verloren.
- Einlesen einer Sicherung: Ein Fortschritt ohne Kartenstand löscht den eigenen Kartenstand nicht mehr. Eine unbrauchbare Lektion in der Datei ersetzt die eigene nicht durch den Platzhalter, sie zählt als übersprungen.
- Eine entstehende Lektion, die ein anderes Fenster löscht, entsteht hier nicht wieder.
- «Alle Lektionen erneuern» übergeht hängengebliebene Entwürfe (älter als 15 Minuten) nicht mehr still, sondern erneuert sie.
- Sicherung: Bilder zusammen höchstens 80 MiB (als Text rund 107 MiB, Platz für die Lektionen bis zur Einlese-Grenze 150 MiB). Was darüber liegt, heisst «zu gross für die Sicherung», nicht «liess sich nicht lesen».

**Lernen und Üben**
- Selbsttest im Modus «Lernen»: «Gewusst» zählt nur bei einer fälligen Karte, «Nochmals» immer (vorher stieg eine Karte an einem Tag bis Fach 5).
- Doppelklick: Der zweite Klick auf «Antwort zeigen» bzw. «Auflösen» bewertet nicht und überspringt keine Lösung (Wiederholen, Selbsttest, Fehlersuche). In der Fünf-Minuten-Runde zählt «Gewusst» nur einmal und keine Karte wird übersprungen.
- Fälligkeit in Kalendertagen zur selben Uhrzeit (die Sommerzeitumstellung verschob sie um einen Tag).
- Ein Störfall zu einer älteren Fassung kommt nicht in die Runde; in der Lektion steht «Die Lektion wurde seither geändert. Der Störfall passt vielleicht nicht mehr ganz.».
- «Roter Faden»: Eine unbrauchbare Antwort von Claude ergibt keine Route mehr.
- «Als Karteikarte merken»: zu lange Rückseiten enden an einer Satzgrenze (sonst mit «…»), nicht mitten im Wort.
- Im Modus «Entdecken» verschwindet «Heute fällig» auch während einer laufenden Wiederholung.

**Lektion und Oberfläche**
- Ein wartender Auftrag, den ein Klick sofort startet («Nur von Hand»), heisst in der Lektion «Jetzt starten»; der Tooltip nennt «braucht Claude-Kontingent». Vorher klang «Wartet auf «Jetzt abarbeiten»» nach einem blossen Zustand.
- Wandtafel auf schmalen Fenstern: Beim ersten Zeichnen steht die zuletzt besuchte Lektion in der Mitte (vorher am rechten Rand abgeschnitten).
- Vollbild: Die Hinweise zu Erzählmodus und Stimme sind ausgeblendet; die Bedienleiste verdeckt die Tafel nicht mehr.
- Nach «Erzählmodus einschalten» liegt der Fokus auf der Wiedergabe (vorher auf der Seite).
- «Stumm» ist gedrückt nur farbig, nicht mehr durchgestrichen.
- Englisch: durchgehend “” statt «», «Practise» tab, «Learning» mode, «Recreate»; fehlende Texte ergänzt.

**Tests:** Weitere feste Wartezeiten durch Warten auf das Ergebnis ersetzt; Zeitgrenze des Laufzeit-Tests auf 2,5 s (der alte Fehler brauchte rund 3,4 s). Nach der Nachprüfung zwei volle Läufe hintereinander grün (1688).

**Nachprüfung (unabhängig):** behoben:
- **Kritisch, durch den neuen Wartepfad und schon vorher bei wartenden neuen Fassungen:** Wartete eine Änderung aus einem anderen Fenster (oder eine neue Fassung), konnte «Als Abzweigung anhängen» (oder eine Bildmarkierung) die alte Fassung speichern und die fremde Änderung überschreiben. Jetzt merkt sich die Ansicht die gezeigte Fassung beim ersten Aufbau; ist die gespeicherte inzwischen eine andere, wird nichts überschrieben («Die Lektion wurde inzwischen geändert …»). Ein offener Entwurf zählt als «nicht stören»; die wartende Änderung erscheint danach. Solange eine neue Fassung wartet, schreibt die alte keinen Fortschritt mehr.
- Zweimal dieselbe Frage beim selben Schritt: Jede Antwort trägt eine eigene Kennung (`branch.id`), die zweite verliert ihre Elemente nicht mehr. Ältere Abzweigungen ohne Kennung gelten wie bisher über den Fragetext als zusammengehörig.
- «Verwerfen» und «Als Notiz speichern» beziehen sich auf den Schritt, bei dem gefragt wurde (nicht auf die letzte Abzweigung davor). Notizen an verschobenen Abzweigungen werden ebenfalls über den Titel gefunden.
- Fünf-Minuten-Runde: Ein Doppelklick auf «Umdrehen» bewertet nicht.
- Ein Lesefehler beim Prüfen, ob eine entstehende Lektion noch existiert, verhindert das Speichern nicht.
- Wandtafel auf schmalen Fenstern: zentriert wird nach dem Zoom.
- Prüfung «Aktuelle Probleme»: schreibt in «In der Praxis» nur Voraussetzungen und häufige Fehler; die Anleitung bleibt unberührt.

## Arbeitsweise: CLAUDE.md und ein Chat pro Vorhaben (2.12.2026, PR 85)

- **Entscheid Guy:** Die App wird weiter in Chats im Projekt «Learning Tool» entwickelt, nicht in Claude Code. Grund: Claude Code kann diese App laut Dokumentation nicht veröffentlichen (mehrere Dateien, Datenbank, Claude-Aufrufe, Vorlesen); Programmieren ginge dort, Veröffentlichen und Projekt-Dokumente blieben hier.
- **CLAUDE.md** im Repository: Arbeitsweise (Superpowers), Befehle, Veröffentlichen, feste Regeln der App, Dokumentation. Jeder Chat liest sie zu Beginn.
- **Ein Chat pro grösserem Vorhaben:** Claude schreibt am Ende eine Übergabe ins Projekt-Dokument «Wandtafel Lernstudio – Übergabe» und gibt Guy einen Einstiegstext für den neuen Chat (Claude kann Chats nicht selbst anlegen).

## Prüfung 13 (2.12.2026, PR 87)

Drei unabhängige Prüfer (Daten, Speicher und Erzeugen; Lernen und Üben; Lektion, Oberfläche und Kreide im echten Browser), danach ein unabhängiger Nachprüfer über den ganzen Branch. Kein kritischer Befund. Alle wichtigen und kleinen Befunde sind behoben, jeder mit einem Test (`tests/pruefung13.test.js`, 38 Tests; dazu drei angepasste ältere). Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Kreide (vier bekannte Befunde und was der Browser zusätzlich zeigte)**
- Die Kreide fährt, statt zu springen: Die Dauer der Fahrt (`--hop`) wird gesetzt, bevor etwas das Layout liest (`pointAt(…, { scroll: false })`, danach `keepVisible`). Vor einem Pfeil steht sie nicht mehr zuerst beim Zielkasten.
- Pause im Anflug zum Pfeilanfang: Die Kreide hält unterwegs an; nach der Pause fährt sie zuerst den Rest des Anflugs und zieht dann mit dem Strich (vorher sprang sie an den Pfeilanfang und lief dem Strich voraus).
- Pause mitten in einer Fahrt zwischen Kästen: Die Lage wird gemessen statt geschätzt, der Bogen («Im Bogen») hält mit an statt abzufallen, und nach «Wiedergabe» fährt die Kreide den Rest des Wegs in der restlichen Zeit (vorher sprang sie ans Ziel). Das Antippen und das Aufleuchten des Kastens kommen beim Ankommen, auch nach einer langen Pause.
- Eine in der Pause angehaltene Fahrt gilt nach Schrittwechsel, Wiederholen, Tempo oder Stumm nicht mehr (kein Sprung zu einem alten Ziel). Wird die Wiedergabe in der Pause von aussen beendet, ruht die Kreide am Ziel.
- **Schmale Fenster (390 px): Der Rahmen folgt der Kreide.** Solange sie fährt oder schreibt, rollt die Tafel so wenig wie nötig mit; am Schluss liegt das Ziel im Bild. Vorher rollte die Tafel sofort zum Ziel, die Kreide flog von ausserhalb herein und schrieb lange Pfeile ausserhalb. In der Pause folgt nichts; wer die Tafel von Hand rollt, behält sie dort. Ohne Bewegung (Ruhig) rückt das Ziel wie bisher sofort in die Mitte.
- Hineingezoomt rollt nichts, und die Kreide geht nicht zu erwähnten Kästen ausserhalb des Ausschnitts.
- Gemessen im echten Browser (Chrome, 1280 und 390 px, «Weich» und «Im Bogen», ganze Lektion mit geerbter Tafel, Abzweigung, Vorher/Nachher, Bildschritt, Zoom): keine Sprünge. Bei 390 px war die Kreide vorher rund 8,5 s je Durchlauf ausserhalb des Bildes, jetzt ein Bild lang (17 ms). «Ruhige Darstellung», Animationen aus und «Bewegung reduzieren»: in keinem Bild eine laufende Animation oder ein Übergang.

**Daten und mehrere Fenster**
- Wartet eine neue Fassung und trifft danach das Ergebnis der Prüfung «Aktuelle Probleme» ein, gehört es beim Tausch dazu (vorher fehlte es, und die nächste eigene Änderung löschte es).
- Eigene Änderungen an den Schritten (Abzweigung, Markierung, Bildschritt) behalten, was ein anderes Fenster oder der Task daneben geschrieben hat: Anleitung «In der Praxis», aktuelle Probleme, Quellen (`store.saveEdit`). Eine Anleitung aus einem anderen Fenster erscheint in der offenen Lektion («Die Anleitung unter «In der Praxis» wurde in einem anderen Fenster erzeugt.»). «Neu erzeugen» und «Alle Lektionen erneuern» nehmen die Anleitung aus dem gespeicherten Stand.
- Gesehene Schritte: Beim Speichern einer eigenen Änderung wird der gespeicherte Fortschritt unter der Sperre umgerechnet (`store.remapSeen`); was ein anderes Fenster inzwischen gesehen hat, bleibt.
- Wartet eine Änderung aus einem anderen Fenster, schreibt die alte Ansicht keinen Fortschritt mit alten Schrittnummern mehr. Beim Erscheinen werden Position und inzwischen Gesehenes über Titel und Abzweigung dem richtigen Schritt zugeordnet (`stepMap`).
- **«Alle Lektionen erneuern» lässt Lektionen mit eigenen Abzweigungen aus** (wie Lektionen mit eigenen Bildern) und sagt es in der Rückfrage. Vorher gingen angehängte Antworten ohne Hinweis verloren.
- Einstellungen bei der ersten Nutzung (Dokument fehlt noch): Zwei Fenster überschreiben sich nicht mehr.
- Sperrliste für Quellen: auch Kurzadressen (w.wiki, qr.ae), stackoverflow.co, die Übersetzungs-Umleitung von Google (…-wikipedia-org.translate.goog) und archivierte Kopien (web.archive.org) der gesperrten Seiten zählen nie als Beleg.
- Tests: Die Test-Datenbank meldet eine Änderung nur noch der betroffenen Sammlung (wie die echte); vorher verdeckte sie Fehler im Abgleich.

**Lernen und Üben**
- Doppelklick: Der zweite Klick wählt im Störfall nicht in der nächsten Runde mit, verwirft bei «Tafel erklären» die Rückmeldung von Claude nicht, überspringt in der Fünf-Minuten-Runde keine zweite Aufgabe und deckt die nächste Antwort nicht auf (Wiederholen, Selbsttest, Fehlersuche, Runde).
- Fokus bleibt nach «Lage neu beginnen», «Neuen Störfall erzeugen», «Nochmals versuchen», «Vergleichen», «Neu beginnen» und «Fertig» (auch solange Claude prüft); er wird niemandem weggenommen, der inzwischen anderswo tippt.
- Solange «Als Abzweigung anhängen» speichert, sind «Verwerfen» und «Als Notiz speichern» gesperrt (vorher hiess es «verworfen», gespeichert war die Antwort trotzdem).
- Karteikarten bei offenem Entwurf: «Zu Schritt …» zählt nach der gespeicherten Lektion.
- «Bild hinzufügen» oder «Markierungen speichern» bei offener Antwort an der Tafel zeigt die passende Meldung («Häng die Antwort an der Tafel zuerst an oder verwirf sie.»), auch auf Englisch.
- Fünf-Minuten-Runde auf Englisch: die Tafeln sind übersetzt. Englische Vergleichs-Karteikarte mit “” statt «».
- **Abschlusskarte, Text geändert:** «Die … Karten dieser Lektion sind jetzt in der Wiederholung.» bzw. «Sollen die … Karten dieser Lektion in die Wiederholung kommen? (Modus «Lernen»)». Vorher stand «ab morgen», die Karten sind im Modus «Lernen» aber sofort fällig. Sollen neue Karten wirklich erst ab morgen kommen, wäre das eine Änderung des Verhaltens (Entscheid Guy offen).

**Lektion und Oberfläche**
- Lektionsende: kein Text «null» mehr; Zahl und Nummern der Schritte wie im Inhalt («Das waren die 5 Schritte», Abzweigung als «2a»).
- Bildschritt: Nach «Weiter» auf einer Markierung oder → geht der Fokus zum Schritttitel statt verloren.
- Zifferntasten 1–9 springen zur Nummer im Inhalt; Abzweigungen («2a») zählen nicht mit.

**Nachprüfung (unabhängig):** kein kritischer Befund; behoben:
- Schmale Fenster: In der Pause hielt der neue Folger die Tafel bei der Kreide fest (von Hand rollen ging nicht) und lief ohne Ende. Jetzt endet er in der Pause und nach einem Rollen von Hand; «Wiedergabe» nimmt ihn wieder auf.
- Nach einer längeren Pause leuchtete der angetippte Kasten nicht mehr auf (der Zeitgeber lief in der Pause weiter). Er hält jetzt mit an.
- Ein während des Wartens gesehener Schritt war gespeichert, die neu geöffnete Ansicht zeigte ihn aber als ungesehen. Jetzt wird zuerst gespeichert, dann geöffnet.
- Tests: ein Test ohne Aussage korrigiert, feste Wartezeiten durch Warten auf das Ergebnis ersetzt.

**Tests:** 1726 grün, zwei volle Läufe hintereinander.

**Nicht gemessen:** echtes Browser-Vollbild, Systemstimme, Ablauf am Schrittende («Ablauf abspielen»), echte Touch-Geräte.

## Arbeitsteilung: Prüfungen in Claude Code (2.12.2026, PR 88)

- **Entscheid Guy:** Die Weiterentwicklung bleibt vorerst in Chats im Projekt «Learning Tool». Prüfungen übernimmt Claude Code: prüfen, alle Befunde mit Tests beheben, nachprüfen, per PR zusammenführen. Veröffentlicht wird weiterhin nur aus einem Chat («Veröffentliche PR N»), weil Claude Code diese App nicht veröffentlichen kann.
- Die Übergabe liegt neu auch im Repository (`docs/Uebergabe.md`), weil Claude Code die Projekt-Dokumente nicht erreicht. Der veröffentlichende Chat gleicht das Projekt-Dokument «Übergabe» daran an.
- Ersetzt die Regel «Prüfungen immer in einem neuen Chat» (PR 86).

## Prüfung 14 (2.12.2026, PR 89)

In Claude Code: drei unabhängige Prüfer (Daten, Speicher und Erzeugen; Lernen und Üben; Lektion, Tafel und Oberfläche), danach ein unabhängiger Nachprüfer. Kein kritischer Befund. Alle wichtigen und kleinen Befunde sind behoben, jeder mit einem Test, der den Fehler zuerst zeigte (`tests/pruefung14.test.js`, `tests/pruefung14-ui.test.js`, dazu P14-Tests in älteren Dateien). Lief parallel zu Prüfung 13; wo beide denselben Fehler fanden (Fokus im Störfall und bei «Fertig», englische Vergleichskarte, Schlusskarte, Zifferntasten), gilt die Lösung aus PR 87. Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Quellen und Prüfung «Aktuelle Probleme»**
- Eine Prüfung verdrängt die ursprünglichen Quellen nicht mehr. Ihre Quellen tragen die Kennung `check`, nehmen nur freie Plätze (Grenze 30, Belege zuerst) und ersetzen bei der nächsten Prüfung die der vorigen. Nur wenn schon 30 ursprüngliche da sind, weicht die letzte für einen neuen Beleg.
- Website-Lektionen: Wikipedia, Reddit, Stack Overflow/Stack Exchange und Quora aus einer Prüfung zählen nie als Beleg («kein Beleg»); die eingelesene Seite selbst bleibt Quelle.
- «Nur Probleme und Praxis prüfen» fehlt bei «nicht belegten» Lektionen (ihr Ergebnis wurde immer verworfen und kostete trotzdem Kontingent).
- **«Echt ansehen» (Entscheid Guy, Mockup):** Links von den gesperrten Seiten bleiben zum Anschauen, tragen aber «kein Beleg · nur zum Anschauen» (Tooltip: «Wikipedia, Reddit, Stack Overflow und Quora zählen nicht als Quelle.») statt «✓ aus der Recherche».

**Lernen und Üben**
- Karten der Lektion mit mehr als 400 Zeichen wurden beim Bearbeiten still gekürzt und verloren ihren Stand. Jetzt gilt wie in der Lektion die Grenze 1000 (auch im Editor); der Stand bleibt beim Schlüssel.
- «Gewusst» zählt am selben Tag nur einmal, auch beim Wiederholen, in der gemischten Wiederholung, in der Fünf-Minuten-Runde und aus einem zweiten Fenster mit altem Stand (vorher nur im Selbsttest). «Nochmals» zählt immer.
- «Heute fällig» in den Karteikarten geht nach jeder Bewertung mit (vorher blieb die alte Zahl stehen).
- Die Suche nennt Abzweigungen «Schritt 2a».

**Fokus nach Aktionen (Barrierefreiheit)**
- Der Fokus bleibt nach: einer Aktion im Menü «Mehr» (auf dem Menü), «Für später merken», «Als Lektion vertiefen» und «Kurz erklären» in «Mehr zu …», Ja/Nein/«Nicht mehr fragen» auf der Schlusskarte, «Abbrechen» im Karteneditor, im Markierungseditor und in der Rückfrage zum Löschen, dem Löschen der letzten Markierung, «Neu anordnen» auf der Wandtafel und Taste F in der Schrittliste.
- Knöpfe, die während der Arbeit gesperrt sind, nutzen `aria-disabled` statt `disabled` (der Fokus bleibt): «Anleitung erzeugen», «Rückmeldung holen», «Als Karteikarte merken», «Als Notiz speichern», «Als Lernpfad speichern», «Nächstes Thema».

**Lektion, Wandtafel und Spickzettel**
- Schrittnummern bei Abzweigungen wie im Inhalt: «Weiterlernen» auf der Wandtafel («Schritt 2a von 3», gezählt ohne Abzweigungen), Spickzettel (Abzweigungen als Unterliste beim Schritt, Befehle mit «Schritt 2a»), «Gesamtbild aus Schritt …».

**Recherche-Task**
- Ein Fenster, dessen Einstellungen schon offen waren, zeigt die Wahl eines anderen Fensters, sobald man in den Block «Recherche-Task» kommt oder sich die Warteschlange ändert (vorher liess sich dort nicht zurück auf «Nur von Hand» stellen).

**Englisch**
- Vollständig übersetzt: «… sobald du fertig bist.», App-eigene Fehlertexte in «Recherche/Prüfung fehlgeschlagen: …» und «Fehler: …» (Muster übersetzen die eingefügte Meldung mit, Titel bleiben), die Fortschrittszeile von «Alle Lektionen erneuern → Sofort».

**Nachprüfung (unabhängig):** kein kritischer Befund; behoben:
- «Schritt 2a von 5» und «Gesamtbild aus Schritt 2a» blieben auf Englisch deutsch.
- Ein langsames Nachlesen der Einstellungen, das vor dem Umstellen begann, konnte die alte Wahl zurückschreiben (Weg «schon so eingestellt»). Jetzt zählt die App die Umstellungen und verwirft ein älteres Lesen.
- «Heute fällig»: Ein älteres Neuzeichnen, das später ankam, zeigte wieder die alte Zahl.
- Bewusst gelassen: Jede Bewertung liest den Fortschritt für «Heute fällig» einmal frisch (nötig für eine richtige Zahl).

**Tests:** 1757 grün, zwei volle Läufe hintereinander. Im echten Chrome nachgemessen: Fokus nach «Gesamtbild zeigen» (Menü), Taste F (Wiedergabe), Taste 3, Darstellung von «Echt ansehen».

## Prüfung 15 (2.12.2026, PR 92)

In Claude Code: drei unabhängige Prüfer (Daten, Speicher und Erzeugen; Lernen und Üben; Lektion, Tafel, Kreide und Oberfläche im echten Chrome), danach ein unabhängiger Nachprüfer über den ganzen Branch. Kein kritischer Befund. Alle Befunde sind behoben, jeder mit einem Test, der den Fehler zuerst zeigte (`tests/pruefung15.test.js`, dazu P15-Tests in älteren Dateien). Erstmals im Browser gemessen: echtes Browser-Vollbild (Knopf, F, Escape, Verlassen von aussen, schnelles Umschalten: alles in Ordnung) und «Ablauf abspielen». Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Daten und Speicher**
- Ein hängendes Lesen der Einstellungen blockierte jedes spätere Speichern in diesem Fenster (Design, Tempo, Recherche-Task …). Das Lesen gibt seine Reihe jetzt nach 3 s frei.
- Quellen einer Prüfung «Aktuelle Probleme» (Kennung `check`) machen eine herabgestufte Lektion (Schritte nur auf Wikipedia/Reddit gestützt) nicht mehr wieder zu «recherchiert»; sie belegen nur Probleme und Praxis.
- Eigene Änderungen (Abzweigung, Markierung, Bildschritt) und «Neu erzeugen» prüfen vor dem Schreiben den gespeicherten Stand: Wurde die Lektion inzwischen anderswo geändert oder gelöscht, wird nichts überschrieben bzw. nichts neu angelegt («Die Lektion wurde inzwischen geändert/gelöscht …»).
- Gleichnamige Bildschritte («Bild») werden beim Abgleich über ihr Bild zugeordnet (Position und Gesehenes landeten sonst beim falschen Schritt).
- Sperrliste: auch stackapps.com, wikipedia.de, Wikidata, Wikimedia Commons, Wikiversity u. a., Kopien bei archive.today (auch mit mehreren Pfadteilen und www.) und im Google-Cache (auch kodiert).
- Englisch: «Du siehst sie, sobald du die Lektion neu öffnest.»; der Hinweis «Möglicherweise war das Nutzungslimit erreicht.» erscheint auch bei englischen Lektionen («Aborted several times.»).
- Sicherung einlesen: Nach «Einlesen» und «Abbrechen» bleibt der Fokus beim Feld der Sicherung.

**Lernen und Üben**
- Nach «Für heute ist alles wiederholt» tun Leertaste, G und N nichts mehr (vorher Absturz und ein falscher Kartenstand in der Datenbank).
- Ein Doppelklick überspringt «Wirklich löschen» nicht mehr (eigene Karte, Notiz), beantwortet in Multiple Choice nicht die nächste Frage und verlässt den Abschluss der Fünf-Minuten-Runde nicht.
- Karteneditor: Bearbeiten in mehrzeiligen Feldern; Zeilenumbrüche bleiben (vorher klebten Wörter zusammen und der Kartenstand ging verloren).
- Fokus bleibt nach «Wiederholen» in «Heute fällig» und am Ende einer Wiederholung nach dem Wechsel zu «Entdecken»; «Troubleshooting-Weg erklären» und «Nur Probleme und Praxis prüfen» behalten den Fokus (aria-disabled).

**Lektion, Tafel und Oberfläche**
- Menü «Mehr» ragte bei rund 760–820 px Breite (iPad hochkant) links aus dem Fenster. Jetzt öffnet es dann nach rechts, auch nach Drehen des Geräts; im Browser bei 600–1300 px gemessen.
- Taste F auf einem Bedienelement, das der Vollbildmodus verbirgt (Inhalt, Kopfzeile, Lektion löschen …): Der Fokus geht auf «Vollbild beenden».
- Ablauf am Schrittende und «Ablauf abspielen» auf schmalen Fenstern: Der Rahmen folgt dem Punkt wie der Kreide (höchstens 40 px je Bild, kein Sprung); wer von Hand rollt, behält den Rahmen. Gemessen bei 390 px: «Ablauf abspielen» vorher 89 von 180 Bildern ausserhalb, jetzt 0; am Schrittende 8 von 180 (während der Rahmen zur ersten Station rollt).
- Kommt eine Antwort als Entwurf an die Tafel, liegt der Fokus auf der Wiedergabe (vorher auf der Seite).
- «Ablauf abspielen» während des Ablaufs am Schrittende: «Wiedergabe» geht danach zum nächsten Schritt, wenn es ohnehin weiterginge (vorher begann derselbe Schritt von vorn).
- Pause: Die Kreide bleibt auch in ihrer Drehung stehen und dreht danach weiter (gemessen: Pause bei 72° auf dem Weg zu 145°, keine laufende Bewegung).
- «Ruhige Darstellung», Animationen aus und «Bewegung reduzieren»: über eine ganze Lektion bei 1200 und 390 px keine einzige laufende Animation.

**Nachprüfung (unabhängig):** behoben:
- Die erste Korrektur der Kreiden-Drehung wirkte nicht (der Winkel wurde erst nach dem Anhalten gemessen und zeigte schon das Ziel).
- Das Folgen des Ablauf-Punkts zog den Rahmen zurück, wenn man von Hand rollte.
- «Wiedergabe» nach «Ablauf abspielen» ging auch ohne Autoplay und «am Stück» zum nächsten Schritt.
- Weitere Umwege an der Sperrliste vorbei; Richtung des Menüs «Mehr» beim Drehen.

**Offen (Entscheid Guy):** Die Pause hält den Ablauf am Schrittende nicht an (so seit Prüfung 8 gewollt und getestet; die Kreide dagegen hält an). Soll auch der Ablauf anhalten?

**Tests:** 1781 grün, zwei volle Läufe hintereinander.

## Wahl der Claude-Stimme (2.12.2026, PR 94)

Auftrag Guy: Die Claude-Stimme liest deutsche Lektionen mit englischem Akzent. Nach Mockup und Entscheiden im Gespräch gebaut wurde nur die Wahl der Claude-Stimme. Guy will immer die Claude-Stimme hören; die eingebaute Stimme springt nur ein, wenn die Claude-Stimme nicht verfügbar ist (wie bisher).

- **Einstellungen → «Stimme und Wiedergabe»:** neue Auswahl «Claude-Stimme» mit Weich (Standard), Luftig, Klar und Rund (Plattform: `buttery`, `airy`, `glassy`, `rounded`) und Knopf «Probehören». Er liest immer Deutsch: «Der Host Pool verteilt die Sitzungen auf die Session Hosts.», auch mit englischer Oberfläche und auch, wenn sonst die eingebaute Stimme spricht. Was beim Probehören gewählt ist, gilt nur dafür; gespeichert wird beim Wechsel der Auswahl.
- **Jede Lesung** der Claude-Stimme nennt die gewählte Stimme: Lektion, «Am Stück anhören», Karteikarten, Wiederholung, Antworten, zweiter Versuch nach einem Aussetzer. Welche Stimme Deutsch ohne Akzent liest, entscheidet Guy beim Probehören (laut Plattform klingen sie in anderen Sprachen oft gleich).
- **Probehören bei Limit oder Ausfall:** keine Ersatzstimme (man soll die Claude-Stimme hören) und keine Sperre, die danach Lektionen trifft. Ein Hinweis oben sagt «Die Claude-Stimme ist gerade nicht erreichbar oder am Limit. Probehören geht später wieder.»
- **Englische Oberfläche:** Wer die Oberfläche auf Englisch stellt, stellt damit auch «Sprache» für neue Lektionen auf Englisch; die Claude-Stimme liest sie englisch. Zurück auf Deutsch ebenso. Danach lässt sich die Sprache neuer Lektionen weiter einzeln wählen. Bestehende Lektionen bleiben in ihrer Sprache.
- **Nicht gebaut (Entscheid Guy):** kein Schalter «Deutsche Lektionen mit der eingebauten deutschen Stimme lesen», keine Anzeige in der Lektion, welche Stimme liest.
- **Technik:** Einstellung `claudeVoice` (Standard `"buttery"`, in der Sicherung nur erlaubte Werte), `CLAUDE_VOICES` und `claudeVoiceOf` in `src/voice.js`, Option `claudeVoice` und `probe` bei `voice.speak`. Namen in `src/messages.js` (`CLAUDE_VOICE_LABEL`), englische Texte in `src/i18n-en.js`.
- **Wackliger Test behoben** (beim Veröffentlichen von PR 92 gefunden): «Schmale Fenster – der Rahmen folgt der Kreide» (`tests/pruefung13.test.js`). Erzähler und Kreide rechnen Fahrten in Uhrzeit. Der Test liess nach der Fahrt a → c kaum Zeit verstreichen; ohne Millisekundenwechsel war der Weg zurück zu a genau 0, der Rahmen zentrierte sofort («actual 0»). Unter Last dauerten vier Bilder länger als die Fahrt («actual 8»). Die App rechnet richtig. `createNarrator`, `createBoard` und `createMotion` haben jetzt eine Uhr `now` (Standard `Date.now`); der Test steuert sie. Belege in der Übergabe.
- **Prüfung:** Tests zuerst (`tests/stimme-deutsch.test.js`, dazu `tests/store.test.js`), im Browser nachgesehen (Namen Deutsch und Englisch, Probehören, Fokus, Lektion, «Ruhige Darstellung» ohne Bewegung), unabhängiger Nachprüfer (zwei niedrige Befunde, beide mit Test behoben).

**Tests:** 1797 grün, drei volle Läufe hintereinander.

## Wackliger Test unabhängig nachgeprüft (2.12.2026, PR 95)

- In Claude Code parallel zu PR 94 untersucht (Auftrag Übergabe, «Wackliger Test»); PR 94 wurde zuerst zusammengeführt (Entscheid Guy), seine Lösung (steuerbare Uhr `now`) gilt.
- Bestätigt: Die App springt nicht. Im echten Chrome bleibt die Kreide bei 390 px in allen Bildern im Rahmen, auch mit 6-fach gedrosselter CPU (grösster Rollschritt 45 px wie ungedrosselt). Die Fassung aus PR 94 ist unter Last 20 von 20 und ohne Last 20 von 20 grün.
- Last-Werkzeug `tests/tools/last.mjs` misst neu mit `performance.now()` statt `Date.now()`: Hält ein Test die Uhr über ein `await` hinweg an, endete die Last-Schleife sonst nie (der Lauf hing). Heute tut das kein Test; vorbeugend. Keine Änderung in `src/`, nichts zu veröffentlichen.

## PDF-Import repariert (3.12.2026, PR 98)

- **Fehler:** Jedes PDF scheiterte mit «Die PDF-Bibliothek konnte nicht geladen werden».
- **Ursache** (im echten Chrome mit derselben CSP bestätigt): Die Artefakt-Seite erlaubt fetch nur zur eigenen Herkunft (`connect-src 'self' blob: data:`). Die App holte den pdf.js-Worker per fetch von cdnjs; das blockierte die Seite.
- **Behebung:** `vendor/pdfjs/pdf.min.js` und `vendor/pdfjs/pdf.worker.min.js` (pdfjs-dist@3.11.174, Apache-2.0, Prüfsummen wie bisher) liegen im Repository und werden relativ zu `src/sources.js` geladen. Der Worker läuft weiter als blob:-Adresse aus der eigenen Datei, mit Prüfsumme; kein eval, kein fremder Host. Herkunft und Prüfsummen: `vendor/pdfjs/README.md`.
- **Meldung:** «Die PDF-Bibliothek konnte nicht geladen werden. Lade die Seite neu und versuch es nochmals.» (statt «Prüf die Verbindung»), auch englisch.
- **Belege:** `tests/pdf-csp.test.js` bildet die CSP nach (vorher rot, jetzt grün). Im Chrome mit der CSP: ein echtes zweiseitiges PDF eingelesen, der Text erreicht den Auftrag an Claude, keine CSP-Meldung. Suite 1803 grün (zwei Läufe), Lint sauber.
- **Weitere Netzzugriffe geprüft:** Keine anderen fetch-, XHR-, Worker- oder import-Zugriffe auf fremde Hosts. Eigene Herkunft: Module, `/_blob/`-Bilder und -Abrufe. Links zu YouTube und Quellen sind nur Navigation. Website- und Recherche-Aufträge laufen im Task. Nicht im Browser geprüft: das Google-Fonts-Stylesheet in `index.html` (die CSP nennt keine style- oder font-Regel).
- **Veröffentlichen:** Die Dateien in `vendor/` müssen mit hochgeladen werden, sonst kommt der Fehler zurück (CLAUDE.md, Abschnitt «Veröffentlichen», ergänzt).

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
