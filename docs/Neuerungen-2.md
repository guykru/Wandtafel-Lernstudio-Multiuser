# Wandtafel Lernstudio – Neuerungen 2

Stand: 2.12.2026 (zuletzt: Grenzen behoben, Einstellungen aufgeräumt). Fortsetzung von «Wandtafel Lernstudio – Neuerungen» (am 2.12.2026 abgetrennt, damit beide Dokumente in einem Stück lesbar bleiben). Wo dieses Dokument älteren widerspricht, gilt dieses. Kopie im Repository unter `docs/Neuerungen-2.md`.

## Recherche-Task nur von Hand (2.12.2026, PR 78)

- **Entscheid Guy:** Der geplante Task läuft nicht mehr automatisch, weil jeder Lauf viel Nutzung braucht. Standard ist «Nur von Hand». Sein Zeitplan steht seit 2.12.2026 auf `CRON_TZ=Europe/Zurich 0 0 29 2 *` (nächster Termin 29.2.2028). Ganz abschalten geht nicht, ohne den Start von Hand zu gefährden. Modell bleibt Opus 5.5.
- **Einstellungen → «Recherche-Task»** (neuer Abschnitt, Mockup vom 2.12.2026):
  - Wahl «Nur von Hand» oder «Automatisch alle 3 Stunden» (7, 10, 13, 16, 19 und 22 Uhr).
  - Unter der Wahl: «Nächster automatischer Lauf: keiner» bzw. «heute/morgen kurz nach HH:MM».
  - Zähler der Warteschlange (wartet, in Arbeit, mit Fehler) und «Jetzt abarbeiten» (arbeitet wie auf der Wandtafel die ganze Warteschlange ab; gesperrt, wenn nichts wartet).
  - Scheitert das Umstellen (Freigabe, Connector), bleibt die bisherige Wahl und eine Meldung sagt warum. Nach einem Zeitlimit heisst es «Unklar, ob der Zeitplan umgestellt wurde»: dann die gewünschte Wahl später nochmals treffen.
- **Anderswo:** Ein wartender Auftrag zeigt bei «Nur von Hand» «Wartet auf «Jetzt abarbeiten»» statt «nächster Lauf kurz nach …». Meldungen nennen dann keinen nächsten Lauf. «Gründlich recherchieren» startet den Task wie bisher sofort.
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
