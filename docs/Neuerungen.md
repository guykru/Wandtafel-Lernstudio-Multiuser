# Wandtafel Lernstudio – Neuerungen

Stand: 1.12.2026 (zuletzt: Prüfung 9). Fortsetzung von «Wandtafel Lernstudio – Stand und Bedienung» (am 1.12.2026 abgetrennt, damit beide Dokumente in einem Stück lesbar bleiben): Erzählmodus, Quellenregeln und alle Änderungen seit dem 30.11.2026. Wo dieses Dokument dem älteren widerspricht, gilt dieses. Kopie im Repository unter `docs/Neuerungen.md`.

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
