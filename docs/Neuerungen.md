# Wandtafel Lernstudio – Neuerungen

Stand: 2.12.2026 (zuletzt: Prüfung 11). Fortsetzung von «Wandtafel Lernstudio – Stand und Bedienung» (am 1.12.2026 abgetrennt, damit beide Dokumente in einem Stück lesbar bleiben): Erzählmodus, Quellenregeln und alle Änderungen seit dem 30.11.2026. Wo dieses Dokument dem älteren widerspricht, gilt dieses. Kopie im Repository unter `docs/Neuerungen.md`.

## Erzählmodus (30.11.2026)

Die Tafel folgt dem gesprochenen Wort statt dem ganzen Satz, und Text und Tafel sind sichtbar verknüpft. Mockups: `docs/mockups/` (D = Erzählmodus, C mit A = ruhig).

**Einstellung:** Einstellungen → «Stimme und Wiedergabe» → «Schrift, Stimme und Tafel»:
- «Erzählmodus (mit Bewegung)» – Standard.
- «Ruhig: Satz am Kasten».
- «Wie bisher (pro Satz)».
Ist «Ruhige Darstellung» an (Standard in «Klar strukturiert»), ist «Animationen in Lektionen» aus oder meldet das System «Bewegung reduzieren», gilt statt des Erzählmodus automatisch «Ruhig»; ein Satz im Block sagt das. Die Einstellung geht in die Sicherung.

**Hinweis in der Lektion (einmalig):** Verhindert «Ruhige Darstellung» den Erzählmodus, steht oben in der Lektion «Neu: Erzählmodus – die Tafel zeichnet im Takt der Stimme. Er braucht Bewegung; «Ruhige Darstellung» ist eingeschaltet.» mit «Erzählmodus einschalten» (schaltet «Ruhige Darstellung» aus und wählt den Erzählmodus) und «Ruhig bleiben». Beide Knöpfe schliessen den Hinweis für immer (Feld `narrationHint`). Er erscheint nicht, wenn das System «Bewegung reduzieren» meldet, die Animationen aus sind oder «Ruhig» bzw. «Wie bisher» gewählt ist.

**In beiden Modi:**
- Ein Kasten erscheint, wenn sein Wort gesprochen wird (Beschriftung oder ihr erstes Wort ab 4 Zeichen, Wortanfang genügt: «Benutzers» passt zu «Benutzer»). Ein Wort gehört nur einem Element; ganze und genaue Treffer gehen vor. Ohne passendes Wort erscheint er wie bisher am Satzanfang; Pfeile, sobald Anfang und Ziel dastehen.
- Verknüpfte Wörter im Erklärtext sind farbig und unterstrichen, im selben Farbton wie ihr Element. Maus oder Tastaturfokus auf dem Wort hebt das Element hervor und umgekehrt. Das gesprochene Wort ist fett.
- Spulen, Satzleiste, Sprung zu einem Schritt, Gesamtbild und Spickzettel zeigen wie bisher sofort alles des Satzes.
- Genauigkeit: Die eingebaute Stimme meldet Wortgrenzen (wortgenau, wo der Browser sie liefert). Bei der Claude-Stimme und ohne Stimme ist der Takt geschätzt (aus Satzlänge und Tempo; bei der Claude-Stimme nach jedem Satz an ihr wirkliches Tempo angepasst). Pause hält ihn an.

**Erzählmodus (mit Bewegung):** Rahmen werden mit Kreide gezeichnet, Pfeile zügig nachgezogen (seit 1.12.2026 in 0,3 bis 0,9 s, siehe unten); das gesprochene Wort fliegt aus dem Text zur Beschriftung (nicht, wenn der Text nicht sichtbar ist, z. B. im Vollbild ohne Text); der Zeiger ist ein Kreidestück und gleitet (Kamera am 30.11.2026 entfernt, siehe unten). Der Datenfluss auf Pfeilen läuft über den Rest des Satzes.

**Ruhig (ohne jede Bewegung):** Der aktuelle Satz steht als Notiz auf der Tafel beim Element, von dem er handelt, mit gestrichelter Linie; ist darunter kein Platz, am nächsten freien Rand (auf vollen Tafeln dort, wo sie am wenigsten verdeckt, notfalls schmaler und gekürzt). Vorleseprogramme lesen weiterhin den Erklärtext. Klick oder Enter auf ein Element spricht seinen Satz nochmals; bei Kästen erscheint zusätzlich wie bisher «Mehr zu …».

## Quellen und Aktualität (30.11.2026)

- Die gründliche Recherche (geplanter Task) verwendet nur vertrauenswürdige Quellen: zuerst den Hersteller, dann wissenschaftlich belegte Quellen (begutachtete Artikel, Übersichtsarbeiten, Leitlinien; massgebend bei Themen ausserhalb der IT), ergänzend renommierte Fachblogs. Ob ein Blog renommiert ist, beurteilt der Task selbst (Entscheid Guy). Keine Foren, Frage-Antwort-Seiten, Seiten ohne Autor oder Datum, Inhaltsfarmen.
- Immer der neueste Stand: neuere vertrauenswürdige Quelle gilt; Widersprüche werden in der Lektion genannt; bei Cloud-Themen eine Quelle älter als 12 Monate nur, wenn es keine neuere gibt.
- Ohne Beleg keine Aussage; findet der Task zum Kern eines Themas keine vertrauenswürdige Quelle, schreibt er trotzdem eine Lektion aus Claude-Wissen, aber gekennzeichnet: Abzeichen «Nicht belegt: keine vertrauenswürdige Quelle gefunden», Stand «Schnellversion» (nicht «Recherchiert»), ohne Quellen, und der erste Satz sagt es (Entscheid Guy, 30.11.2026). Als Hersteller gelten auch Open-Source-Projekte, Normungsgremien und Behörden. Nur für aktuelle Ereignisse zählen ergänzend anerkannte Redaktionen (mindestens zwei unabhängige; von Guy bestätigt). Wikipedia ist kein Beleg.
- Die Regeln gelten, sobald der geplante Task den neuen Text hat (am 30.11.2026 aktualisiert).
- Unter «Quellen» stehen neu Art (Hersteller, Wissenschaft, Fachblog) und Datum jeder Quelle; bei Cloud-Themen ist eine Quelle älter als 12 Monate als «evtl. veraltet» markiert. Gilt für neu recherchierte Lektionen; bestehende zeigen ihre Quellen wie bisher ohne Zusatz.


## Änderungen vom 30.11.2026 (Rückmeldungen nach dem ersten Test des Erzählmodus)

- **«Gründlich recherchieren» / «Aktualisieren»** steht hervorgehoben in der Kopfzeile der Lektion, nicht mehr im Menü «Mehr».
- **Am Stück abspielen ist Standard:** «Wiedergabe» läuft bis zum Schluss der Lektion, auch über Demos und Bilder hinweg. Abschaltbar unter Einstellungen → Stimme und Wiedergabe («Lektionen am Stück abspielen»); dann gelten wieder «Schritte automatisch nacheinander abspielen» und «wartet nach Demo oder Bild».
- **Aktive Kreide (Erzählmodus mit Bewegung):** Nennt ein Satz ein Element, das schon an der Tafel steht, fliegt die Kreide beim Wort dorthin und tippt es an. Einen neuen Pfeil zieht sie vom Anfang zum Ende nach. Im ruhigen Modus bewegt sich weiterhin nichts.
- **Kein Hineinzoomen mehr:** Die Kamera des Erzählmodus ist entfernt (sie schnitt Elemente am Rand ab). Die eigene Zoom-Animation einzelner Lektionen bleibt und ist wie bisher abschaltbar.
- **Keine Nummern mehr** an den Elementen (waren nicht selbsterklärend).
- **«Inhalt» (Schrittübersicht) ist anfangs zugeklappt;** aufgeklappt bleibt sie offen (Einstellung `tocShown`).
- **Stumm-Knopf** in der Bedienleiste (neben «Weiter», Taste M): schaltet die Stimme aus und wieder auf die vorherige. Die Auswahl der Stimme im Menü «Mehr» bleibt.
- **Am Stück, Einzelheiten:** Gilt nur mit hörbarer Stimme. Ist die Stimme aus oder stumm, bleibt es beim eigenen Lesetempo (dann gelten «Schritte automatisch nacheinander abspielen» und «wartet nach Demo oder Bild» wie früher). «Weiter», «Zurück», die Schrittübersicht und «Schritt wiederholen» springen nur; die Wiedergabe läuft von dort weiter bis zum Schluss. Nur «Pause» hält an. Das gilt in beiden Versionen, auch in «Klar strukturiert».
- Ältere Stellen in diesem Dokument, die Auto-Play, den Halt nach Demo oder Bild, das Stehenbleiben in «Klar strukturiert» oder einen offenen «Inhalt» als Standard beschreiben, gelten nur noch mit ausgeschaltetem «am Stück» bzw. sind durch diesen Abschnitt ersetzt.
- Erwähnungen für die Kreide: nur ganze Wörter und Namen ab 4 Zeichen; Sätze mit eigenem Zeigeziel (`focus`) behalten dieses.

## Änderungen vom 1.12.2026

- **Anleitung (Info-Knopf)** beschreibt «am Stück», «Stumm» und den Recherche-Knopf in der Kopfzeile.
- **Landkarte:** zeigt als Standard immer die ganze Karte, auch nach «Karte aufräumen» und wenn Lektionen dazukommen. Wer von Hand zoomt, behält den Zoom, bis «Ganze Karte» gedrückt wird.
- **«Gründlich recherchieren», «Aktualisieren» und «Nur Probleme und Praxis prüfen» aus einer Lektion haben Vorrang** (Feld `first`): Der Task wird wie bisher sofort gestartet und nimmt diese Aufträge vor allen anderen wartenden (z. B. aus «Alle Lektionen erneuern»). Der Knopf zeigt «Als Nächstes an der Reihe» statt «Wartet – nächster Lauf …». Läuft schon ein Lauf mit einem anderen Eintrag, kommt der Auftrag danach bzw. in einem zweiten Lauf an die Reihe; ist das Nutzungslimit aufgebraucht, wartet auch er.
- Vorrang im Einzelnen: gilt nur für Recherche, Aktualisieren und Prüfen, nie für Website- oder PDF-Aufträge (die bleiben zuletzt). «Als Nächstes an der Reihe» steht auch, wenn der Sofortstart nicht möglich war; dann sagt die Meldung daneben, wann der nächste Lauf kommt. Eine eingelesene Sicherung übernimmt den Vorrang nicht.
- **Hängender Auftrag:** Bricht ein Lauf mitten in einem Eintrag ab (z. B. Nutzungslimit), gilt der Eintrag nach 45 Minuten wieder als offen (vorher 6 Stunden) und wird vom nächsten Lauf übernommen, der danach startet. «Jetzt abarbeiten» startet dann selbst einen neuen Lauf (vorher: nach 30 Minuten ein nutzloser Start). Der Task liest die Zeit jetzt mit einem Werkzeug ab und prüft vor dem Speichern, ob der Eintrag noch ihm gehört.
- **Stumm und Stimmwechsel gelten sofort:** Der laufende Satz verstummt bzw. beginnt mit der gewählten Stimme neu. Ohne Ton läuft der Schritt still zu Ende und hält dann (eigenes Lesetempo); ein Hinweis sagt das. Vorher galt die Wahl erst ab dem nächsten Satz.

## Prüfung 8 (1.12.2026)

- **Erzählmodus:** Was ein «Vorher / Nachher» ausgeblendet hat, bleibt auch nach Spulen, «Schritt zeigen» und Stumm ausgeblendet. Die Kreide bleibt nicht auf einem ausgeblendeten Element stehen. In der Pause stehen Kreidestrich, Paket und Kreide still und laufen mit «Wiedergabe» weiter.
- **Abschlusskarte** bleibt stehen, auch wenn bei einer neuen Lektion der Anhang erst am Schluss eingebaut wird. Der Hinweis lautet «Er erscheint, sobald die Wiedergabe anhält».
- **Stumm** bringt jede Stimme zum Schweigen (auch eine vorgelesene Antwort). «Ton ein» nimmt die zuletzt gehörte Stimme, auch nach einem Lektionswechsel.
- **Am Stück** gilt, sobald eine Stimme gewählt ist, auch wenn die Claude-Stimme gerade aussetzt (dann läuft es ohne Ton weiter). Wer gerade eine Demo bedient, wird nicht weggeblättert: die Wiedergabe hält am Ende des Schritts, sagt das, und «Wiedergabe» geht zum nächsten Schritt. Ist in einem Fenster gar keine Stimme verfügbar, gilt das eigene Lesetempo.
- **Einstellungen:** «Schritte automatisch nacheinander» und «wartet nach Demo oder Bild» sind nur gesperrt, wenn «am Stück» an und eine Stimme gewählt ist.
- **Schmale Fenster:** «Schritt 2 / 5» steht in der Bedienleiste, solange «Inhalt» zugeklappt ist.
- **Vorrang nachträglich:** Wartet eine Lektion schon in der Warteschlange (z. B. aus «Alle Lektionen erneuern»), gibt ihr ein Klick auf «Wartet – …» in der Kopfzeile den Vorrang und startet den Lauf.
- **Hängender Eintrag:** Landkarte und Lektionsknopf zeigen ihn nach 45 Minuten von selbst wieder als wartend, und «Jetzt abarbeiten» erscheint, ohne dass man die Ansicht wechseln muss.
- **Prüfauftrag einer Website-Lektion** hat keinen Vorrang vor eigenen Aufträgen.
- **Geplanter Task:** strengere Regeln (siehe «Technik und Verlauf», Prüfung 8). Findet er für eine schon recherchierte Lektion keine vertrauenswürdige Quelle oder fällt die Websuche aus, bleibt die bisherige Lektion und der Eintrag zeigt einen Fehler.
- Eine überfüllte Lektion (mehr als 60 Elemente oder 20 Sätze in einem Schritt) wird gekürzt; die Lektion meldet das als «unvollständig».

## Prüfung 9 (1.12.2026)

- **Pause:** Nach dem letzten Satz eines Schritts friert die Tafel nicht mehr ein (Zählbalken und Puls laufen zu Ende). Die Beschriftung eines eben gezeichneten Kastens bleibt in der Pause lesbar. Ohne Stimme läuft nach einer langen Pause mitten im Satz der Rest des Satzes noch ab.
- **Ruhiger Modus:** Zwei Klicks kurz nacheinander auf Elemente («Satz nochmals») verlieren die Stelle der Wiedergabe nicht mehr. Ein Tempowechsel dabei startet nicht die normale Wiedergabe. Der Ablaufpunkt am Schrittende und der Knopf «Ablauf abspielen» ruhen auch, wenn «Ruhig: Satz am Kasten» von Hand gewählt ist. Ein sehr langes Wort (Pfad, Adresse) wird in der Notiz geteilt.
- **Animationen aus = keine Bewegung an der Tafel**, auch im Modus «Wie bisher (pro Satz)».
- **Entstehende Lektion:** Kommt ein Schritt dazu, während du die Demo bedienst oder im Ablauf pausiert hast, wird nicht weggeblättert. Der Hinweis lautet «Die Wiedergabe wartet, solange du die Demo bedienst. Weiter mit «Wiedergabe».»
- **Einstellungen:** «Schritte automatisch nacheinander» und «wartet nach Demo oder Bild» sind nie mehr gesperrt; ein Hinweis sagt, dass sie ohne Ton oder ohne «am Stück» gelten. Scheitert ein Speichern, nimmt die nächste Änderung das Gescheiterte wieder mit. «Alle Lektionen erneuern → Sofort» zeigt sein Ergebnis auch, wenn der Lauf in einer anderen Ansicht endete.
- **Landkarte:** «Nicht belegt» zählt auf Karte, Legende und Liste nie als «recherchiert». Nach einer neuen Fassung verschwindet «✓ fertig» sofort.
- **Warteschlange:** Ein hängender Auftrag lässt sich in der Lektion per Klick auf «Wartet – …» vorziehen. Bei Website-Aufträgen steht die Adresse neben dem Thema (wichtig bei Aufträgen aus einer Sicherung). Der Tastaturfokus bleibt beim Neuzeichnen der Liste.
- **Mehrfach abgebrochen:** Bricht ein Auftrag den Lauf zweimal ab, setzt ihn der Task auf Fehler «Mehrfach abgebrochen.» statt ihn endlos neu zu versuchen. «Nochmals versuchen» gibt ihm zwei neue Versuche.
- **Befehle:** Die Warnung «Achtung: …» erkennt mehr Schreibweisen (z. B. `| /bin/bash`, `| sudo -u root bash`, `powershell /enc`, herunterladen und danach starten, `mshta`, `certutil -urlcache`).
- **Lektionen:** «Recherchiert» gilt bei einer Recherche nur mit mindestens einer Quelle. Überlange Texte und überfüllte Demos werden gekürzt; mehr als 16 Schritte meldet die Lektion als «unvollständig».
- **Bekannte Grenze:** Geht die Uhr des Geräts mehr als 15 Minuten nach oder mehr als 45 Minuten vor, zeigt die Warteschlange laufende Einträge falsch an («Wartet» statt «In Arbeit») und «Jetzt abarbeiten» startet zu früh neu oder meldet Stillstand. Doppelte Arbeit entsteht nicht.

## Kreide weicher (1.12.2026)

- **Einstellung:** Einstellungen → «Stimme und Wiedergabe» → «Bewegung der Kreide (Erzählmodus)» (Feld `chalkMotion`, geht in die Sicherung).
  - **«Weich»** (Standard, Variante A): gerader Weg, Dauer nach Weglänge (0,4 bis 0,9 s), sanft anfahren und abbremsen, weiches Antippen.
  - **«Im Bogen»** (Variante B): wie «Weich», zusätzlich hebt die Kreide leicht ab und neigt sich in Fahrtrichtung, wie eine Hand.
- Gilt nur im Erzählmodus mit Bewegung. Bei «Ruhiger Darstellung», ausgeschalteten Animationen und «Bewegung reduzieren» bewegt sich weiterhin nichts. Eine geänderte Wahl gilt ab dem nächsten Schritt.
- **Behobener Fehler:** Bisher sprang die Kreide in Chrome ans Ziel, statt zu fahren. `pointAt()` hängte den Zeiger bei jedem Zeigen neu in die Tafel ein, dabei verwirft der Browser den alten Stil und startet keine Fahrt. Der Zeiger wird jetzt nur noch eingehängt, wenn er fehlt. Geprüft in Chrome (headless): Fahrten von 0,51 s und 0,9 s laufen, Antippen bei Ankunft, Bogen synchron.
- Mockup mit den vier verglichenen Varianten: https://claude.ai/artifact/RL5nZNyZTMFyKvxNGZYBGt (`docs/mockups/kreide-bewegung.html`). Die Spalte «Heute» zeigt dort eine Fahrt, die es in der App wegen des Fehlers gar nicht gab.
- Technik: `narrate-motion.js` setzt `--hop` (Dauer), `--lift` und `--tilt` am Zeiger und `--hop` am angetippten Element; die Kreide liegt in `g.pointer > g.lift > g.hand`. `styles.css`: Regeln mit `[data-chalk]`, Keyframes `chalk-tap-soft` und `chalk-lift`. Bei einer Umkehr mitten in der Fahrt zählt der geschätzte wirkliche Standort (`trip`); in der Pause endet der Bogen. Tests: `tests/kreide-weich.test.js`.
- Nicht geprüft: Safari, Firefox und die ganze App im echten Fenster.

## Linien schneller, Ladebalken, eigene Unterlagen (1.12.2026)

- **Linien schneller:** Die Kreide zieht einen neuen Pfeil in 0,3 bis 0,9 s nach, je nach Länge, in beiden Varianten (vorher lief der Strich bis zum Satzende, bis 6 s). Der Strich wartet den Anflug der Kreide ab (0,22 s) und endet mit ihr. Rahmen der Kästen zeichnen sich wie bisher in 0,9 s.
- **«Wird jetzt recherchiert»:** Sobald der Lauf für eine Lektion gestartet ist oder der Task sie bearbeitet, zeigt der Knopf in der Kopfzeile «Wird jetzt recherchiert» (bei «Nur Probleme und Praxis prüfen»: «Wird jetzt geprüft») statt «Als Nächstes an der Reihe» bzw. «In Arbeit». Ohne möglichen Sofortstart bleibt es bei «Als Nächstes an der Reihe» mit der Erklärung daneben.
- **Ladebalken:** Darunter steht ein Balken mit «Wird jetzt recherchiert – dauert einige Minuten (seit 3 Min.). Die neue Fassung erscheint von selbst.» Der Task meldet keinen Fortschritt: Der Balken ist eine Schätzung aus der Laufzeit (rund 63 % nach 4 Minuten, höchstens 95 %), wird alle 10 Sekunden gesetzt und bewegt sich nicht gleitend. Übernimmt der Task einen eben gestarteten Auftrag nicht innert 3 Minuten, verschwindet der Balken und der Knopf zeigt wieder «Als Nächstes an der Reihe».
- **Eigene Unterlagen:** Lektionen aus einer eigenen Unterlage (PDF, Text, Bilder) tragen auf der Landkarte unten links ein Dokument-Symbol; die Legende zeigt «Eigene Unterlage (n)», die Liste «Nach Thema» ein Abzeichen, die flache Liste «· eigene Unterlage». Vorleseprogramme hören «– eigene Unterlage». Lektionen aus einer Website sind nicht markiert.
- Technik: `strokeMs` und `--draw-wait` in `narrate-motion.js`; `src/research-progress.js` (`estimate`, `researchProgress`), `state.kicked` und `state.lastStart` (Ergebnis des letzten Sofortstarts); `own` am Kartenpunkt in `map.js`. Tests: `tests/kreide-weich.test.js`, `tests/research-progress.test.js`, `tests/eigene-unterlage.test.js`. Strich und Kreide in Chrome (headless) nachgemessen, Landkarte als Bild angesehen.

## Prüfung 10 (1.12.2026)

Drei unabhängige Prüfer (Funktion, Recherche, Oberfläche), danach ein Nachprüfer für die Korrekturen. Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Recherche und Quellen**
- **Sperrliste (Entscheid Guy):** Adressen von Wikipedia (samt Wiktionary, Wikibooks, Wikiwand), Reddit, Stack Overflow, Stack Exchange (samt Super User, Server Fault, Ask Ubuntu, MathOverflow) und Quora zählen in der App nie als Beleg, was immer der Task einträgt. Sie bleiben in der Quellenliste sichtbar, mit «kein Beleg».
- **«Recherchiert»** gilt nur noch, wenn die Lektion Schritte hat, nicht «nicht belegt» ist und entweder aus einer eigenen Unterlage stammt oder mindestens eine Quelle hat, die als Beleg zählt. Das gilt auch, wenn der Task die Art der Lektion falsch oder gar nicht angibt. Karte, Liste und Lektion verwenden dieselbe Regel.
- **Herabgestuft:** Eine früher «recherchierte» Lektion ohne gültige Quelle zeigt «Keine gültige Quelle: gilt als Schnellversion». Ihr Inhalt bleibt; «Sofort» und «Neu erzeugen» ersetzen sie nicht aus Claude-Wissen. «Gründlich recherchieren» holt den Beleg nach.
- **Website-Lektionen (Entscheid Guy):** Abzeichen «Aus Website (ungeprüft)» statt «Recherchiert»; auf Karte und in Listen zählen sie als Schnellversion (flache Liste: «· aus Website»).
- **«Nur Probleme und Praxis prüfen»:** Ein Ergebnis ohne neue Quelle, die als Beleg zählt, wird abgelehnt (Fehler «Das Ergebnis der Prüfung war unbrauchbar.»); die Lektion bleibt. Bisherige Quellen fallen nicht mehr still weg (Grenze 30 statt 12). Eine «nicht belegte» Lektion wird nicht teilweise geprüft.
- **Datum:** Stand und Prüfdatum müssen echte Kalendertage sein und dürfen nicht in der Zukunft liegen. «evtl. veraltet» misst an heute statt am Stand der Lektion; eine Quelle nur mit Jahr gilt als Januar. Neue Art «Redaktion» (`press`).
- **Website-Auftrag:** nur öffentliche https-Adressen (kein Benutzerteil, keine IP, kein interner Name, höchstens 2000 Zeichen); die App lehnt sofort ab, nicht erst der Task.
- **Unterlagen:** höchstens 240'000 Zeichen (12 Textteile, rund 120 Seiten; vorher 600'000). Mehr liest der Task nicht in einem Lauf.
- **Task-Text:** «Aktuelle Probleme» und «In der Praxis» nur, was eine Quelle belegt (vorher: «was du sicher weisst»). Als Quelle zählen nur Seiten, die der Task im Lauf abgerufen und gelesen hat. Bei eigener Unterlage keine Websuche; bei Website und Unterlage nur deren Inhalt. Jeder Eintrag pro Lauf höchstens einmal. Vor dem Speichern zählt er die Schritte (1 bis 16). Der geplante Task hat den neuen Text am 1.12.2026 erhalten.

**In der Lektion**
- **Gescheiterte Recherche:** Der Grund steht unter dem Kopf («Recherche fehlgeschlagen: …», bei «Mehrfach abgebrochen.» mit Hinweis auf das Nutzungslimit). Der Knopf heisst dann «Nochmals versuchen» und nimmt denselben Auftrag. Ein neuer Auftrag löst gescheiterte derselben Lektion ab.
- **Neue Fassung während du tippst oder zuhörst:** Sie wartet («Die neue Fassung ist da. Sie erscheint, sobald du fertig bist.»); Eingabe, Fokus und Fortschritt bleiben bis dahin. Eine unbrauchbare neue Fassung meldet die Lektion als solche, eine gekürzte nennt die Kürzung auf 16 Schritte.
- **Ladebalken:** zeigt die Dauer des laufenden Laufs (ein früherer Sofortstart verfälscht sie nicht), sagt «Als Nächstes an der Reihe: Der Task bearbeitet gerade einen anderen Auftrag.», wenn es so ist, und ist im Vollbild verborgen. Die Ansage «Wird jetzt recherchiert.» verschwindet, sobald sie nicht mehr stimmt.
- **Keine Bewegung:** «Animationen aus» stoppt jede Animation und jeden Übergang der ganzen Oberfläche (vorher nur an der Tafel). Von Hand gewähltes «Ruhig: Satz am Kasten» stoppt auch den Puls an Bildschritten und den Demo-Schalter.

**Oberfläche**
- **Handy:** Die Liste «Nach Thema» bricht nach Wörtern um (Titel, darunter Abzeichen, dann Balken und Zähler). Der Kopf der Lektion ist eine Zeile zum Schieben, die Tafel ist beim Öffnen sichtbar. Die Tafel rollt ohne Gleiten zum besprochenen Element. Lange Wörter sprengen die Seite nicht.
- **Löschmodus der Karte:** Markierte Lektionen sind rot, gestrichelt und durchgestrichen; die Legende ruht.
- **Legende:** «Eigene Unterlage» als Scheibe mit Blatt, «fertig» als gelbe Scheibe mit Haken, wie auf der Karte. Das Dokument-Symbol sitzt auf der Ecke des Kastens. Die Anleitung erklärt Rahmen und Symbole.
- Platzhaltertext lesbar (Kontrast über 4,5:1), Fokusrahmen auch an Links und aufklappbaren Zeilen, Kästchen in der Akzentfarbe und 18 px, Fehlerband mit rotem Rand, Ziele von 44 px bei Bedienung mit dem Finger.

**Bewusst nicht umgesetzt**
- «Wird jetzt recherchiert» steht weiter an Knopf und Balken (Text so bestellt).
- Linien der Karte können weiterhin durch fremde Kästen laufen; «Karte aufräumen» hilft.
- Überschriftenebenen, einheitliche Abzeichen in beiden Listen, kleine englische Unschärfen.
- Keine Zuordnung einzelner Aussagen zu ihrer Quelle, keine Prüfung toter Links; Datum und Art einer Quelle stammen weiterhin vom Task.

**Technik:** `schema.js` (`isProof`, `blockedSource`, `publicHttps`, `realDay`, Feld `downgraded`), `research-progress.js` (`runningSince`, `researchButton`; `state.kicked` ist eine Map), `sync.js` (`freshSwap`), `scene.js` (`keepVisible`), Klasse `narr-calm` am Wurzelelement. Tests: `tests/pruefung10a.test.js`, `pruefung10b.test.js`, `pruefung10c.test.js`. In Chrome (headless) an Bildschirmfotos kontrolliert: Listen und Lektion auf 390 px, Tafel-Rollen, Löschmodus, Legende. Nicht geprüft: echter Task mit dem neuen Text, echte Touch-Geräte, Safari, Firefox, Kästchengrösse im Bild.

## Beschriftungen passen in die Kästen (1.12.2026)

- **Fehler:** Ein langes Wort wie «Energieverbrauch» ragte über den Rand seines Kastens. Ein einzelnes Wort wurde nie umbrochen und erst ab 17 Zeichen gekürzt; der Kasten fasst in der Grundgrösse rund 12.
- **Jetzt:** Eine zu breite Beschriftung wird kleiner gesetzt, bis sie mit 8 px Abstand zum Rand passt (höchstens auf 55 % der Grundgrösse; reicht das nicht, wird die Zeile gestaucht). Kurze Beschriftungen bleiben unverändert. Gilt für Kästen (auch mit Symbol und Unterzeile), freistehende Symbole, Rahmen und Notizen, in allen Designs.
- Der Text bleibt ganz lesbar; gekürzt mit «…» wird wie bisher erst ab 17 Zeichen ohne Leerzeichen.
- Technik: `scene.js` schätzt die Breite beim Zeichnen (`estWidth`, `fitFactor`) und misst im Browser nach, sobald die Schrift geladen ist (`fitLabels`, über eine Zeichenfläche, damit auch verborgene Elemente stimmen). Die Grösse steht als `--fit` am Text; `styles.css` rechnet `calc(24px * var(--fit, 1))`. Tests: `tests/beschriftung.test.js`. In Chrome (headless) in der Kreideschrift und im Design «Hell» nachgemessen: alle Beschriftungen innerhalb des Kastens.

## Entdecken und Lernen (Mockups umgesetzt, 1.12.2026)

Alle acht Ideen aus dem Mockup-Canvas «Entdecken und Lernen» sind eingebaut. Ideen 1–4 gelten in beiden Modi, 5–8 nur im Modus «Lernen». Die vier Lernhilfen 5–8 sind unter Einstellungen → Lernhilfen einzeln abschaltbar (Standard: ein). Keine neue Bewegung: alle Hervorhebungen sind Farben, Strichelungen und Notizen.

**Entdecken**
1. **Frage wird zur Tafel:** Eine Frage unter «Fragen und Notizen» beantwortet Claude, wo es passt, mit 1–2 Zusatzschritten an der Tafel (sonst wie bisher als Text). Sie laufen als Entwurf ab; die Leiste darunter bietet «Als Abzweigung anhängen» (erscheint in «Inhalt» als Schritt 1a, 1b …) und «Verwerfen». Ein Entwurf schreibt keinen Fortschritt. Nicht beim Lernbegleiter und nicht bei Lektionen mit mehr als 14 Schritten.
2. **«Was wäre, wenn … ausfällt?»:** Klick auf einen Kasten → «Mehr zu …» → neuer Knopf. Rot = fällt aus, gestrichelt = betroffen, unverändert = bleibt heil; ein Satz erklärt die Folge, «Zurücksetzen» stellt die Tafel wieder her.
3. **Zwei Dinge nebeneinander:** Lektion → «Mehr» → «Vergleichen mit …» (andere Lektion oder freier Begriff). Drei Spalten (eigenes / gemeinsam / anderes) und ein Satz zum Kernunterschied; «Nur Unterschiede zeigen» blendet Gemeinsames ab.
4. **Roter Faden:** Landkarte → «Weg zeigen», Von/Nach wählen. Die Stationen stehen auf einer kleinen Tafel im Feld; ein fehlendes Zwischenstück steht rot gestrichelt als «fehlt: …» mit «Fehlende Lektion erzeugen». Auf der Karte sind die Stationen hervorgehoben. «Als Lernpfad speichern» legt den Weg unter «Lernpfade» ab (geht in die Sicherung); bei einer Lücke erst nach dem Erzeugen.

**Lernen** (Reiter «Üben» bzw. Landkarte)
5. **Tafel aus dem Kopf aufbauen:** leere Tafel, Kästen in der richtigen Reihenfolge setzen; danach «stimmt» oder «hier stand: …». Keine Note.
6. **Störfall üben:** Claude erzeugt einmal pro Lektion einen Fall (1–3 Runden, 2–4 Möglichkeiten); gespeichert mit der Lektion. «Lage neu beginnen» und «Neuer Fall».
7. **«Erklär es mir»:** per Stimme oder Text erklären; Genanntes wird hell, Ausgelassenes bleibt blass mit «Genannt: n von m. Ausgelassen: …».
8. **Fünf-Minuten-Runde:** Knopf in der Zeile «Heute» der Landkarte. Bis 4 fällige Karten, 1 Tafel, 1 Fall, gemischt aus mehreren Lektionen; Karten zählen wie im Kartenstapel. Kein Punktestand.

**Kosten:** Ideen 1, 2, 3, 4 und 6 rufen Claude auf (Ergebnisse von 2, 3 und 6 werden zwischengespeichert); 5, 7 und 8 laufen ohne Claude.

**Nachprüfung (unabhängiger Prüfer):** behoben: Antwort erschien nach einem Bildschritt im folgenden Tafelschritt; Antwort-Kästen auf belegten Feldern; bei offenem Entwurf konnten «Markierungen speichern», «Bildschritt löschen» und «Bild hinzufügen» den Entwurf mitspeichern (jetzt Hinweis «Häng die Antwort an der Tafel zuerst an oder verwirf sie.»); Notizen und Lernhilfen zählten im Entwurf falsche Schrittnummern; Färbung von «Was wäre, wenn» blieb beim Klick auf einen anderen Kasten; Roter Faden markierte die Karte nach dem Schliessen; fehlende englische Texte. Nachgezogen (Nachschliff, gleicher Tag): Der Fokus bleibt nach «Schliessen» (Vergleich → Menü «Mehr», Roter Faden → «Weg zeigen»), «Zurücksetzen» (→ der Kasten), «Fertig»/«Neu» bei «Erklär es mir» und «Anhängen»/«Verwerfen» (→ «Wiedergabe») an sinnvoller Stelle. Zähler, «Als Nächstes» und «Schritt … fertig» nennen Abzweigungen «1a» und zählen nur Hauptschritte. «Was wäre, wenn» fragt bei Doppelklick nur einmal. Zwischengespeicherte Vergleiche und «Was wäre, wenn» fragen nach einer neuen Fassung der Lektion neu. Beim Einlesen einer Sicherung bleiben die eingelesenen Lernpfade erhalten; bei mehr als 12 fallen die ältesten eigenen weg.

**Abweichungen vom Mockup:** Das fehlende Zwischenstück steht auf der Routen-Tafel, nicht als Phantomknoten auf der Landkarte. Der Vergleich sitzt im Menü «Mehr» der Lektion.

**Technik:** neue Module `board-mini.js`, `rebuild.js`, `explain-board.js`, `board-answer.js`, `branch-view.js`, `what-if.js`, `incident.js`, `route.js`, `compare.js`, `round.js`; `schema.js` behält `branch.question`; `extras.js` speichert `incident`; `store.js` `getRoutes`/`saveRoutes` (in Sicherung und Import). Tests: `tests/ueben-tafel.test.js`, `entdecken-tafel.test.js`, `faden-vergleich-runde.test.js`. In Chrome (headless) mit einem Ersatz für Claude an Bildschirmfotos kontrolliert. Nicht geprüft: echte Claude-Antworten, Diktat mit echtem Mikrofon, Touch-Geräte, Safari, Firefox.

## Unterzeile und Auswahlfelder (1.12.2026)

- **Unterzeile:** Hat ein Kasten Symbol, zweizeilige Beschriftung und Unterzeile (z. B. «Defender portal» / «Attack surface reduction»), rückt die Beschriftung auf eine kleiner gesetzte Zeile (nur wenn sie dabei mindestens 70 % der Grundgrösse behält); die Unterzeile steht dann ganz auf zwei Zeilen. Was trotzdem mit «…» gekürzt wird, steht ganz im Tooltip des Kastens. Technik: `scene.js` (Kästen mit Unterzeile), Tests in `tests/beschriftung.test.js`.
- **«Vergleichen mit …» und «Roter Faden»:** Beschriftung über dem Feld, Felder nebeneinander in einem Raster (höchstens 680 px breit, auf dem Handy untereinander), Knöpfe darunter. Die Auswahl zeigt «Lektion wählen …» statt «–», das Begriffsfeld «z. B. NTLM». Gilt auch für die Schrittwahl in «Tafel aus dem Kopf aufbauen» und «Erklär es mir» (Klasse `label.field`, Raster `.pick`).

## Menü «Mehr» als Kacheln, ganze Unterzeile, lesbare Namen (1.12.2026)

- **Menü «Mehr» (Variante B, Entscheid Guy):** oben Stimme und Sprechtempo nebeneinander; darunter Kacheln mit Symbol: «Am Stück anhören», «Ablauf abspielen» (nur mit Ablauf), «Gesamtbild», «Spickzettel», «Karteikarten»; darunter unter «Ruft Claude auf» als Zeilen «Vergleichen mit …», «Nur Probleme und Praxis prüfen», «Neu erzeugen» (nur wo möglich). Ohne Bewegung; Kacheln 76 px, Zeilen 44 px hoch; Symbole per CSS-Maske (folgen der Textfarbe). Mockup: https://claude.ai/artifact/JegyJirKb1WeFbKSe1P5aT
- **Unterzeile ganz:** Reicht auch die einzeilige Beschriftung nicht, wird der Kasten kompakt gesetzt (Symbol 22 px, Unterzeile kleiner, bis zu drei Zeilen), z. B. «Attack simulation training». Nur wenn alles innerhalb des Kastens bleibt; sonst gekürzt mit «…» und ganzer Text im Tooltip. Tooltip auch bei gekürzter Beschriftung.
- **«Was wäre, wenn»:** Claude soll keine internen Kürzel (a1, n2) nennen; verbliebene ersetzt die App: Kästen durch ihre Beschriftung, Pfeile durch ihre Beschriftung oder «A» → «B». Kürzel nur aus Buchstaben werden nur in Klammern oder nach «Pfeil»/«Kasten» ersetzt (sonst träfe es gewöhnliche Wörter).
- Unabhängig geprüft (alle mittleren Befunde behoben: Text über dem Kastenrand, fehlender Tooltip, doppelte Ersetzung, Fokusrahmen der Karteikarten-Kachel).

## Lerntest umgesetzt (1.12.2026)

Ein unabhängiger Lerntest prüfte, ob die neuen Funktionen beim Verstehen helfen. Umgesetzt (Mockup für 2 und 3 von Guy freigegeben: https://claude.ai/artifact/P5pCtH97LbUPEySWvW1RVp):

1. **Jeder Satz nennt seinen Kasten.** Der Lektions-Auftrag verlangt es, und Pfeile tragen eine Beschriftung (was läuft, wozu nötig). Zusätzlich richtet die App beim Laden jeder Lektion aus: Nennt ein anderer Satz desselben Schritts einen Kasten beim Namen, erscheint er dort; ein Pfeil wartet, bis beide Enden stehen. Nicht verschoben wird, was Fokus oder Animation des eigenen Satzes braucht. Erkannt werden die ganze Beschriftung, Teile, die nur ein Kasten hat (z. B. «VDA», nicht «Citrix» bei zwei Citrix-Kästen), und Beugungen («Hosts»), aber keine längeren Wörter («Hosting» ≠ «Host»).
2. **«Was wäre, wenn» mit eigener Vorhersage.** Eine kleine Tafel steht neben der Erklärung; man tippt an (Maus oder Tab und Enter), was betroffen ist, dann «Auflösen» oder «Ohne Tipp auflösen». Danach: grün erkannt, gelb übersehen, durchgestrichen nicht betroffen; je Kasten «direkt» oder «indirekt» mit Begründung; «Als Karteikarte merken». Claude erfährt, was ein Pfeil bedeutet.
3. **«Tafel erklären»** (bisher «Erklär es mir»): Es zählen die Beziehungen. Ein Pfeil gilt als erklärt, wenn ein Satz beide Enden nennt und etwas dazu sagt (eine blosse Aufzählung zählt nicht); eindeutige Synonyme gelten (User, Host, Freigabe, VHDX …). Mit «Fertig» gibt Claude je Beziehung eine kurze Rückmeldung und einen Tipp (ein Aufruf; ohne Claude bleibt die Auswertung der Tafel). «Fehlendes ergänzen» behält den Text.
4. **«Aufbauen» fehlertolerant:** Kästen aus demselben Satz dürfen in beliebiger Reihenfolge kommen; das nächste Feld ist markiert; keine verräterische Hervorhebung; «stimmt» ist nicht mehr gelb wie ein Fehler.
5. **Gezielt wiederholen:** Ergebnisse von «Aufbauen», «Tafel erklären» und «Störfall» werden bei der Lektion gespeichert (geht in die Sicherung). Die Fünf-Minuten-Runde nimmt zuerst eine Tafel mit Fehlern bzw. einen Störfall mit falschen Spuren. Abschluss ohne festes «morgen»; wer alles überspringt, liest «Alles übersprungen».
6. **Störfall:** falsche Spuren mit Begründung; am Schluss Behebung und kürzester Prüfweg; mehrere Befunde am selben Kasten untereinander.
7. **Kleinere Punkte:** Vergleich mit «Nimm A, wenn …» und «Als Karteikarte merken»; Roter Faden mit Begründung je Station (Claude sieht dazu die Schritte der Lektionen); neue Kästen bei «Frage wird zur Tafel» hängen mit einem Pfeil an Bestehendem.

**Geplanter Task:** Auftragstext neu (Regeln zu Satz und Pfeil), am 1.12.2026 aktualisiert, Modell Opus 5.5.

**Nachprüfung (unabhängiger Prüfer):** behoben: Pfeil erschien vor seinem Ziel; falsche Zuordnung über gemeinsame Namensteile und längere Wörter; Synonym-Fehltreffer; früher Fehler von Claude ging bei «Was wäre, wenn» verloren; Doppelpunkt trennte Sätze; alte Rückmeldung nach Diktat; Übungsstand beim Import nur ganz oder gar nicht; Karteikarten in englischen Lektionen deutsch. Nachgezogen (gleicher Tag): Jedes Ergebnis von «Aufbauen» und «Tafel erklären» trägt einen Fingerabdruck des Schritts (Titel und Beschriftungen der Tafel). Nach «Neu erzeugen» gilt es nur noch für dieselbe Tafel – steht sie jetzt an anderer Stelle, wiederholt die Runde sie dort; eine andere Tafel an der alten Stelle übernimmt kein fremdes Ergebnis. Ältere Ergebnisse ohne Fingerabdruck gelten wie bisher an ihrer Stelle (`stepSig`, `drillFor` in `extras.js`).

**Technik:** neu `reveal-align.js`, `name-match.js`; `explain-board.js` neu geschrieben; `extras.js` Feld `drill` (`setDrill`); Tests `tests/lerngewinn.test.js`. Nicht geprüft: echte Claude-Antworten, Diktat, Touch-Geräte, Safari, Firefox.

## Blauer Rahmen beim Klick auf die Tafel behoben (1.12.2026, PR 68)

- **Ursache:** Chromium (und damit die Desktop-App) macht eine SVG-Zeichnung fokussierbar, sobald Fokus-Lauscher an ihr hängen. Der Erzählmodus hatte seine Lauscher (Wort und Kasten gemeinsam hervorheben, auch per Tastatur) direkt an die Tafel gehängt. Ein Klick fokussierte deshalb die ganze Tafel, und das System zeichnete seinen blauen Rahmen.
- **Behebung:** Die Fokus-Lauscher hängen jetzt am Dokument und reagieren nur auf Elemente der Tafel. Das Hervorheben per Tastatur funktioniert weiter. Test `tests/board-focus.test.js`, im Chrome nachgeprüft.

## Deutsche Stimme, Meldung beim Anhängen, «Schritt für Schritt anhören» (1.12.2026, PR 69)

- **Claude-Stimme bleibt deutsch:** Die App gab die Sprache bisher nur pro Zeile mit; bei Sätzen voller englischer Fachbegriffe rät die Stimme dann manchmal Englisch. Jetzt nennt jeder Aufruf die Sprache zusätzlich als Ganzes, und ein Wechsel der Sprache (z. B. eine englische Lektion) beginnt einen eigenen Aufruf. Nicht am echten Ton geprüft: Kippt die Stimme weiterhin, bitte Satz und Lektion melden.
- **Meldung nach «Als Abzweigung anhängen»:** «Die Antwort ist jetzt fester Teil der Lektion: Schritt 4a «Titel», gleich nach Schritt 4. Du findest ihn unter «Inhalt».» (bei zwei Schritten: «Schritte 4a und 4b, … Du findest sie unter «Inhalt».»).
- **Kachel im Menü «Mehr»:** Ist «am Stück» eingeschaltet (Standard), heisst sie «Schritt für Schritt anhören». Ein Klick schaltet um (Kachel hervorgehoben): die Wiedergabe hält am Ende jedes Schritts, «Wiedergabe» spielt den nächsten. Ein zweiter Klick: wieder am Stück. Ein laufender Schritt beginnt dabei nicht von vorn. Gilt, bis die Lektion neu geöffnet wird. Ist «am Stück» ausgeschaltet, steht wie bisher «Am Stück anhören».
- Unabhängig geprüft. Die zwei kleinen offenen Punkte sind mit PR 74 behoben (siehe unten).
- Technik: `voice.js` (`speakClaude`), `branch-view.js` (`attachedText`), `player.js` (`stepByStep`, `stepping`), Kachel `data-act="step-wise"`. Tests: `tests/stimme-schritt.test.js`.

## Claude-Stimme: jeder Satz einzeln (1.12.2026, PR 70)

- **Anlass:** Trotz deutscher Angabe las die Stimme «Die Microsoft Graph API liefert die Daten an ein eigenes Tool.» englisch und behielt den Akzent für die folgenden Sätze (von Guy nach PR 69 nochmals bestätigt).
- **Jetzt:** Jeder Satz geht als eigener Aufruf mit Sprache Deutsch an die Stimme. Ein englisch gelesener Satz färbt so nicht mehr auf die nächsten ab; den Satz selbst kann der Sprachdienst weiterhin englisch lesen (dann bleibt nur die eingebaute Stimme).
- **Preis (Entscheid Guy):** kurze Pausen zwischen den Sätzen und mehr Aufrufe an den Sprachdienst, damit früher «Limit erreicht».
- Unabhängig geprüft. Kleine offene Punkte: Die Tempo-Schätzung für das Mitlesen zählt die Pausen mit und läuft dadurch etwas langsam.

## «Nächstes Thema»: Rückmeldung beim Knopf (1.12.2026, PR 71)

- **Anlass:** Guy klickte am Schluss von «Attack Simulation Training» auf «Nächstes Thema: Advanced delivery …» und sah keine neue Unterlektion. Sie war entstanden (20:29, auf der Landkarte verknüpft), wurde aber nie geöffnet: Die Meldung «wird vorbereitet» stand nur oben in der Lektion, unten beim Knopf passierte nichts sichtbar, und wer die Lektion in der Wartezeit (bis zu einer Minute) verliess, bekam die neue nicht mehr geöffnet.
- **Jetzt:** Unter dem Knopf steht «… wird vorbereitet … Das dauert bis zu einer Minute.» (mit Fortschritt), der Knopf ist so lange gesperrt, ein Fehler steht ebenfalls dort. Ist die Lektion fertig, öffnet sie sich wie bisher.
- Test: `tests/paket-b.test.js` (letzter Test).

## Claude-Stimme: ganzer Schritt als ein Text (1.12.2026, PR 72)

- **Hörtest statt Vermutung:** Eine Testseite (https://claude.ai/artifact/8xeDgJyrQd9tGGrTpu9Nmy) spielte den Problemsatz in zehn Varianten ab. Ergebnis Guy: Nur Variante D bleibt deutsch – der ganze Schritt als EIN zusammenhängender Text. Einzelne Sätze (PR 70) und mehrere Zeilen in einem Aufruf (bis PR 69) kippen ins Englische.
- **Jetzt:** Aufeinanderfolgende Sätze derselben Sprache gehen als ein Text (bis 2000 Zeichen) an die Stimme. PR 70 ist zurückgenommen: keine Pausen zwischen den Sätzen mehr, wieder rund ein Aufruf pro Schritt.
- **Preis:** Die Stimme meldet nicht mehr, wann ein Satz beginnt. Die App schätzt es aus der gehörten Zeit und dem Sprechtempo und gleicht die Schätzung nach jedem Schritt an die wirkliche Stimme an. Tafel und hervorgehobenes Wort können dem Ton deshalb leicht voraus- oder nachlaufen, am ehesten im ersten Schritt nach dem Öffnen.
- Unabhängig geprüft; behoben: Eine abgelöste Lesung löschte die Schätzung der neuen; ein Tempowechsel mitten im Text liess Sätze vorspringen. Nicht am echten Ton geprüft: wie genau die Schätzung trifft.
- Technik: `voice.js` (`speakClaude`, Block-Modus mit `tts.onPosition`; ohne `onPosition` wie bis PR 69). Tests: `tests/stimme-schritt.test.js`.

## Claude-Stimme: Tempo nach Messung (1.12.2026, PR 73)

- **Messung Guy:** 395 Zeichen in 22,55 s, also 57 ms pro Zeichen; die Stimme meldet ihre Position rund alle 100 ms. Die App rechnete mit 62 ms: Die Kästen kamen gegen Ende eines Schritts bis knapp 2 s zu spät.
- **Jetzt:** Startwert 57 ms pro Zeichen, 0,15 s Vorlauf (lieber einen Hauch zu früh als zu spät), und die Schätzung übernimmt nach jedem Schritt zu 70 % das wirklich gemessene Tempo.
- **Gilt überall, wo die Claude-Stimme spricht** (Lektionen, vorgelesene Antworten, Karteikarten). Grenze: Wo nur ein einzelner kurzer Satz gesprochen wird (Karteikarte, «Satz nochmals» per Klick auf einen Kasten), fehlt der deutsche Zusammenhang; ein Satz voller englischer Begriffe kann dort weiterhin englisch klingen.

## «Schritt für Schritt» bleibt an, Meldung nennt den richtigen Schritt (1.12.2026, PR 74)

- **«Schritt für Schritt anhören»** bleibt eingeschaltet, wenn eine Antwort an der Tafel erscheint, angehängt oder verworfen wird. Es gilt weiterhin, bis die Lektion neu geöffnet wird.
- **Meldung beim Anhängen:** Bei einer weiteren Abzweigung steht der wirkliche Vorgänger, z. B. «Schritt 4b …, gleich nach Schritt 4a».
- Die Testseite «Stimmtest Wandtafel» ist gelöscht (Entscheid Guy); der Link in den Abschnitten zu PR 72 gilt nicht mehr.

## Erklärtext ruhiger (1.12.2026, PR 75, Variante A)

- **Mockup:** https://claude.ai/artifact/AnUEm3VSUjmh9xxTscuUa1 (drei Varianten; Entscheid Guy: A «Ruhig unterstrichen»).
- **Jetzt:** Verknüpfte Wörter bleiben in Kreidefarbe; nur der Unterstrich trägt die Farbe des Kastens. Satzzeichen, Anführungszeichen und Klammern werden nicht mehr mitmarkiert. Ein Begriff mit Erklärung hat eine Markierung (Unterstrich gepunktet) statt zwei. Die Sätze stehen enger (6 px statt 16 px), der aktuelle Satz hat links einen Strich in der Akzentfarbe. Hervorheben mit Maus oder Tastatur wie bisher. Ohne Bewegung, in beiden Designs.
- Technik: `narrate.js` (`wrapWords` markiert nur den Kern eines Worts), `styles.css` (`.spoken p`, `.spoken .w.link`, `button.term:has(.w.link)`). Tests: `tests/erklaertext.test.js`. In Chrome (headless) in «Dunkel» und «Hell» angesehen.

## Kreide verdeckt die Beschriftung nicht mehr (1.12.2026, PR 76)

- **Anlass:** Am Ende eines Pfeils lag die Kreide schräg nach rechts unten – in den Zielkasten hinein, über dessen Unterzeile (Bild Guy: «Trinken / zur Beruhigung»).
- **Jetzt:** Beim Nachziehen eines Pfeils liegt die Kreide hinter ihrer Spitze auf der Seite, von der der Pfeil kommt, schräg nach unten wie eine schreibende Hand; am Pfeilende bleibt sie so vor dem Kasten. Beim Antippen eines Kastens zeigt sie wie bisher nach rechts unten aus ihm heraus. Die Drehung geht in 0,25 s weich über; bei «Ruhiger Darstellung», ausgeschalteten Animationen und «Bewegung reduzieren» gibt es ohnehin keine Kreide bzw. keine Bewegung.
- Technik: `narrate-motion.js` (`aim`, `trailing`). Test: `tests/kreide.test.js` (letzter Test). In Chrome (headless) am Bildschirmfoto kontrolliert.

## «Landkarte» heisst jetzt «Wandtafel» (2.12.2026, PR 77)

- **Entscheid Guy:** Die Übersicht mit allen Lektionen heisst in der Navigation und in allen deutschen Texten «Wandtafel» (z. B. «Zur Wandtafel», «Öffne zuerst eine Lektion auf der Wandtafel.», Anleitung «3. Die Wandtafel»). Die englische Oberfläche sagt weiterhin «Map». Ältere Abschnitte dieses Dokuments verwenden noch «Landkarte»; gemeint ist dieselbe Ansicht.
- Technik: reine Textänderung in `src/` und `README.md`; Adresse `#karte` bleibt. Test: `tests/wandtafel-name.test.js`.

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
- Offen (Review, klein): Zwei gleichzeitig offene Einstellungen in verschiedenen Fenstern könnten parallel umstellen.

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

**Bekannte Grenze:** Positionsmeldungen der Claude-Stimme tragen keine Kennung der Lesung. Kommt eine verspätete Meldung der alten Lesung erst an, nachdem die neue schon zu hören ist, kann sie die Schätzung weiterhin verschieben.
