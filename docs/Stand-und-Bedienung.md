# Wandtafel Lernstudio – Stand und Bedienung

Stand: 30.11.2026, 18:30 Uhr (zuletzt: Optimierung, Pakete A, B und C). Dieses Dokument beschreibt, was die App heute kann. Die drei älteren Dokumente (Design V1, Bauplan V1, Design Teil 2) beschreiben die ursprüngliche Planung und sind in Teilen überholt. Eine Kopie dieses Dokuments liegt im Repository unter `docs/Stand-und-Bedienung.md`.

## Orte

- App: https://claude.ai/artifact/8r9jTsWE4CfuoVmUGti6tE
- Quellcode: GitHub `guykru/Wandtafel-Lernstudio` (privat), Branch `main`, mit `README.md` und `EINRICHTUNG.md`
- Design-Varianten (Lektion): https://claude.ai/artifact/PVPQni2e1YvvGmvEbu7FXz
- Mockups Kopfbereich der Landkarte (A, B, C; gebaut sind A «Ausführlich» und C «Kompakt»): https://claude.ai/artifact/Ei5DJapJCq9MvsgnA81YuK
- Mockups Animationen in Lektionen (sechs Arten und Einstellungen): https://claude.ai/artifact/Gx3ok2HjxUqYnWXQeF5SwF
- Mockups Lernpfade, Rückblick, Tipps (A, B, C; gebaut ist A): https://claude.ai/artifact/P7KQ3TXqaxyeqdcEVRq31z
- Mockups Liste «Nach Thema» (A, B; gebaut ist A): https://claude.ai/artifact/B6sZedFue7dc3QiAnALE8X
- Mockups Kopf der Lektion (A, B, C; gebaut ist B mit Abzeichen): https://claude.ai/artifact/GtxZqPnPcHi2hco8fFUPgN
- Mockup Einstellungen aufgeräumt (gebaut): https://claude.ai/artifact/WnEZrGeW8eC6e9ZVcf1sR1
- Mockups Ausprobieren (A, B; gebaut ist A): https://claude.ai/artifact/E4UoeNFTh7FwkbuiieKZnx
- Geplanter Task «Wandtafel Warteschlange»: alle 3 Stunden von 7 bis 22 Uhr, recherchiert Einträge der Warteschlange. Seine ID steht in den Einstellungen unter «Daten und Technik». Sein Text kennt seit 29.11.2026 die Animationen und hat seit Prüfung 5 strengere Sicherheitsregeln (nur lessons, queue, queueText, progress schreiben; keine anderen Werkzeuge; keine Daten an fremde Adressen). Seit 30.11.2026 kennt er auch die Regel zu umbenannten Produktnamen, die Merksätze der Demos und sucht pro recherchierter Lektion ein passendes YouTube-Video (Feld «watch»).

## Zwei Modi

| Modus | Was er tut |
|---|---|
| Entdecken (Standard) | Frei von Thema zu Thema, ohne Bewertung. Karteikarten zum Durchblättern. Keine Lernhilfen. |
| Lernen | Karteikarten kommen nach 1, 3, 7, 14 und 30 Tagen wieder («Gewusst» / «Nochmals»). Die Landkarte zeigt, was fällig ist. Der Lernbegleiter ist bei Fragen eingeschaltet. Dazu die fünf Lernhilfen (siehe unten). |

Umschalten: oben rechts in der Kopfzeile, in jeder Ansicht, oder in den Einstellungen unter «Lernen». Ein Wechsel gilt sofort, auch bei offener Lektion; ein laufender Selbsttest beginnt dabei neu.

## Kopfzeile

- Links das Logo der App (Holzrahmen, grüne Tafel, «W» in Kreide) und der Titel. Dasselbe Logo ist als Seitensymbol hinterlegt und steht im Dock der Mac-App. Das Symbol im Browser-Tab von claude.ai kann die App nicht ersetzen.
- Rechts neben dem Umschalter der Modi: Symbol-Knopf **«Ganzer Bildschirm»** (Browser-Vollbild, gilt in jeder Ansicht). Er fehlt, wenn das Fenster kein Browser-Vollbild erlaubt.
- **Cmd+K / Ctrl+K:** Auf der Landkarte springt es ins Suchfeld. In den anderen Ansichten öffnet es das schwebende Suchfenster (Pfeiltasten wählen, Enter öffnet, Escape schliesst; solange es offen ist, gehören alle Tasten ihm). Auf dem Mac bleibt Ctrl+K in Textfeldern beim System. Einen Knopf «Suchen» gibt es seit 30.11.2026 nicht mehr.
- **Info-Knopf «i»** (rechts vom Umschalter Entdecken/Lernen): blendet über der Ansicht die Anleitung «So funktioniert die App» ein, seit 30.11.2026 in sechs Abschnitten zum Aufklappen: Lektion erstellen, In der Lektion, Landkarte, Entdecken und Lernen, Einstellungen und Sicherung, Tastenkürzel. Nochmals drücken oder «Verstanden» schliesst. Von selbst erscheint der Kasten nie.
- Darunter können schliessbare Hinweise stehen (z. B. das Ergebnis eines Einlesens, wenn du die Einstellungen inzwischen verlassen hast).

## Ansichten

| Ansicht | Inhalt |
|---|---|
| Landkarte | Kopfbereich mit Suche, Werkzeugen und Eingabe für ein neues Thema (siehe unten). Zeile «Heute» mit Weiterlernen, fälligen Karten (Modus Lernen) und Sicherungs-Hinweis. Karte mit Fortschrittsbalken; «Als Liste» (siehe unten). Darunter Lernpfade, «Letzte 7 Tage», Merkliste, Tipps (siehe «Landkarte: unterer Teil»), Warteschlange mit «Jetzt abarbeiten» |
| Lektion | Knapper Kopf, Tafel, Bedienleiste, Reiter (siehe unten); darunter im Stil der Landkarte (seit 30.11.2026): Begriffe als Kasten mit Anzahl und Zeilen, «Wie weiter?» als Tippkarten mit «Lektion erstellen» bzw. «Öffnen» (wenn es die Lektion schon gibt), «Wird erwähnt in:» als kompakte Zeile, «Bild als neuen Schritt hinzufügen» zugeklappt, «Lektion löschen» zuunterst |
| Karteikarten | Modus Entdecken: durchblättern. Modus Lernen: fällige Karten wiederholen, darunter alle Karten und die schwierigen Karten (die Liste zieht nach jeder Bewertung nach). «Karten bearbeiten» für eigene Karten |
| Einstellungen | Seit 30.11.2026 fünf Kästen mit Sprungmarken oben: Aussehen (Design, Textgrösse, Kopf der Landkarte, Sprache, Ruhige Darstellung; Animationen einzeln zugeklappt), Lernen (Modus, Version; Lernhilfen zugeklappt), Neue Lektionen (Vorwissen, Interessen, Länge, Sprache), Stimme und Wiedergabe, Daten und Technik (Task-ID, Sicherung, «App aktualisieren», Zustand des Fensters und Protokolle zugeklappt). Jede Änderung wird sofort gespeichert; «Gespeichert» steht oben |

### Landkarte: Kopfbereich

Umschalten unter Einstellungen → «Aussehen» → «Kopfbereich der Landkarte».

| Fassung | Aufbau |
|---|---|
| **Kompakt (Standard)** | Zuoberst eine Zeile: gefüllter Knopf «+ Neue Lektion», Suchfeld, Zoom, «Ganze Karte», «Karte aufräumen», «Als Liste». «Neue Lektion» klappt die Eingabe auf und zu. «Weiterlernen» ist eine schmale Zeile darunter. Ohne Lektionen ist die Eingabe offen – auch nachdem die letzte Lektion gelöscht wurde |
| Ausführlich | Die Eingabe ist immer sichtbar, darunter die Zeile mit den Werkzeugen. «Weiterlernen» steht rechts neben den Quellen |

Die Eingabe für ein neues Thema ist in beiden Fassungen gleich:

- Eine Zeile: auf breiten Fenstern links der gefüllte Knopf «Lektion erstellen», dann das Themenfeld, rechts die Länge. Auf schmalen Fenstern untereinander: Feld, Länge, Knopf. Die Tabulator-Reihenfolge ist überall Feld, Länge, Knopf.
- Darunter, mit etwas Abstand, «Oder aus:» mit der Auswahl Bildern, Website, Text, PDF. Ein Klick zeigt das Feld; ein Feld mit Inhalt bleibt sichtbar, und ein Hinweis sagt, warum es sich nicht schliessen lässt.
- Eine Website-Adresse allein im Themenfeld gilt als Website (wie im Feld «Website»).
- Nur eine Quelle auf einmal: Bilder, Website, Text und PDF lassen sich nicht mischen; die App sagt das, statt eine Quelle still zu übergehen.
- Gibt es zum Thema schon eine Lektion, fragt die App: «Vorhandene öffnen» oder «Trotzdem neu erzeugen».
- Text aus einem PDF oder aus dem Textfeld ist auf 600'000 Zeichen begrenzt (rund 300 Seiten).
- **PDF:** Die PDF-Bibliothek (pdf.js 3.11.174 von cdnjs) wird seit 30.11.2026 mit Prüfsumme geladen. Lädt sie nicht, sagt die Meldung «Die PDF-Bibliothek konnte nicht geladen werden …». Siehe «Offene Punkte».

### Landkarte: Suchfeld

- **Seit 30.11.2026:** Im Inhalt zählt ein Treffer nur am Wortanfang («az» findet «Azure», nicht «Kapazität»), ab 5 Zeichen auch mitten im Wort. Der Inhalt wird erst ab 3 Zeichen durchsucht; Titel gelten ab dem ersten (ebenfalls am Wortanfang). Vorschläge: Titel zuerst, darunter unter «Im Inhalt» höchstens drei gedämpft, die Fundstelle markiert – auch in der Schnellsuche (Cmd+K). Die Liste unter der Karte ist zugeklappt («Im Inhalt gefunden: n Lektionen»).

- Beim Tippen erscheint unter dem Feld eine Liste mit Vorschlägen: zuerst Lektionen mit dem Begriff im Titel, dann Treffer im Inhalt (mit Ort, z. B. «Schritt 3»). Höchstens acht.
- Pfeiltasten wählen, Enter öffnet die gewählte Lektion (bei einem Treffer im Inhalt beim passenden Schritt), Escape schliesst die Liste und lässt den Text stehen.
- Wie bisher hebt die Suche die Treffer auf der Karte hervor und listet darunter alle Treffer im Inhalt.

### Landkarte: Karte und «Als Liste»

- Wird die Karte neu gezeichnet, bleibt der Tastaturfokus auf derselben Lektion.
- Standard der Liste ist die Sortierung **«Nach Thema»**: Hauptthema, darunter eingerückt die Unterthemen, beliebig tief. Die Zuordnung ist dieselbe wie auf der Karte. Eine vor dieser Neuerung gespeicherte Sortierung gilt nicht mehr; eine danach gewählte bleibt.
- Themen mit Unterthemen lassen sich auf- und zuklappen. Das bleibt, solange das Fenster offen ist.
- Pro Zeile (Mockup A, seit 30.11.2026): Titel ohne Unterstreichung, Zahl der Unterthemen als Abzeichen, im Modus Lernen fällige Karten als hervorgehobenes Abzeichen, rechts Fortschrittsbalken und «2 / 5» (Vorleser hören «2 / 5 gesehen»). Fertige Lektionen tragen ein Häkchen. Feine gestrichelte Führungslinie für Unterthemen; der Papierkorb erscheint beim Darüberfahren oder mit der Tastatur (auf Touch-Geräten immer).
- Ein Thema, das schon anderswo hängt, steht an weiteren Stellen nur als markierter Verweis: «↪ Titel – steht schon unter: Elternthema».
- **Kreise:** Verbinden sich Lektionen im Kreis, wird der Kreis an einer Stelle aufgetrennt. Führt von ausserhalb eine Verbindung in den Kreis, wird dort getrennt: Der Kreis hängt dann unter jenem Thema statt als eigenes Hauptthema zu erscheinen.
- Die flachen Sortierungen Titel, «Zuletzt gelernt» und Fortschritt bleiben wählbar.
- In der Liste stehen Sortierung und «Als Karte» rechts, wie «Als Liste» auf der Karte (auch auf schmalen Fenstern).
- **«Karte aufräumen»** ordnet Bäume neu an, Kinder unter den Eltern. Seit 30.11.2026 stehen verwandte Hauptthemen nebeneinander statt alphabetisch: verwandt sind Themen mit gemeinsamen Wörtern in Titel, Begriffen und Tipps oder mit einer Verbindung zwischen den Bäumen. Ohne Claude-Aufruf, bei gleichen Lektionen immer dieselbe Anordnung.
- Auf schmalen Fenstern behält die Karte eine lesbare Mindestgrösse und lässt sich im Rahmen verschieben.

### Landkarte: unterer Teil (seit 30.11.2026, Mockup A)

| Teil | Aufbau |
|---|---|
| Lernpfade | Ein Kasten. Kopfzeile: «n Pfade · m angefangen». Je Pfad eine Zeile: Name, Fortschrittsbalken, «d von n», rechts ein Knopf («Weiter: …», bei einem unberührten Pfad «Starten: …», sonst «Pfad abgeschlossen»). Der oberste offene Pfad ist hervorgehoben. Zuletzt benutzte Pfade stehen oben; ab vier Pfaden schaltet «Alle n zeigen» / «Weniger zeigen» um |
| Letzte 7 Tage | Offene Zahlenleiste: Lektionen geöffnet, abgeschlossen; im Modus Lernen zusätzlich Karten wiederholt und in 7 Tagen fällig («heute fällig» steht in «Heute»). Darunter die geöffneten Lektionen als Knöpfe (höchstens sechs) |
| Tipps | Karten im Raster (drei Spalten, schmal eine): Thema, Begründung, «Lektion erstellen». «Neue Tipps» steht rechts in der Überschrift |

Nicht gezeigt werden Lernzeit, «Tage in Folge» und Wochenpunkte: Die App speichert je Lektion nur den letzten Besuch, keine Tagesaktivität. Das käme erst mit einer Aufzeichnung der Aktivität.

### Landkarte: Lektionen löschen

**Eine einzelne Lektion direkt löschen (seit 30.11.2026, ohne Löschmodus):**

| Ort | Bedienung |
|---|---|
| Karte, Maus | Beim Überfahren erscheint oben links an der Lektion ein Papierkorb; ein Klick löscht |
| Karte, Tastatur | Lektion fokussieren, dann Entf oder Rücktaste (ohne Cmd, Ctrl oder Alt). Der Fokus geht danach zur nächsten Lektion |
| Karte, Touch oder Stift | Lektion lange drücken (gut eine halbe Sekunde): Der Papierkorb bleibt stehen, die Lektion öffnet dabei nicht |
| «Als Liste» | Papierkorb am Ende jeder Zeile |

Es gibt keine Rückfrage; unten im Fenster steht 10 Sekunden «Rückgängig» (siehe unten). Unterlektionen bleiben erhalten.

**Mehrere oder alle Lektionen (Löschmodus):**

- «Lektionen löschen» einschalten. Auf der Karte markiert ein Klick eine Lektion (nochmals: hebt auf); in der Liste hat jede Zeile ein Kästchen, auch ein Klick auf den Titel markiert.
- Darunter: «n Lektionen markiert», «n Lektionen löschen», «Auswahl aufheben». Die Auswahl gilt für Karte und Liste gemeinsam.
- «n Lektionen löschen» fragt einmal nach und nennt die Titel. Unterlektionen bleiben erhalten.
- In jeder Rückfrage steht «Abbrechen» vor «Endgültig löschen». Der zweite Klick eines Doppelklicks zählt in den ersten 0,7 Sekunden nicht – weder als Bestätigung noch als Abbruch.
- **Eine einzelne Lektion** («Lektion löschen» oder Papierkorb): ohne Rückfrage, 10 Sekunden «Rückgängig»; erst danach wird gelöscht. Fenster vorher geschlossen oder Sicherung eingelesen: die Lektion bleibt.
- **«Alle Lektionen löschen»** (nur im Löschmodus):
  1. Zuerst wird die Sicherung angeboten: «Sicherung herunterladen» oder «Ohne Sicherung fortfahren». Während die Sicherung läuft, ist das Überspringen gesperrt. Scheitert die Sicherung, geht es nicht weiter.
  2. Danach die Rückfrage «Alle n Lektionen endgültig löschen?» mit den Titeln (ab 13 gekürzt). Die Lektionen werden dafür neu gezählt. Fehlt eine Lektion in der Sicherungsdatei, steht eine auffällige Warnung darüber.
  3. Erst das Häkchen «Ja, alle n Lektionen löschen» gibt «Endgültig löschen» frei.
  4. «Abbrechen» stellt die Auswahl von vorher wieder her. Dasselbe gilt, wenn während der Rückfrage anderswo eine Lektion verschwindet.
- Während des Löschens gibt es keine Knöpfe. Scheitert es mittendrin, nennt die Meldung Zahl und Grund; der Rest bleibt markiert. Hängt das Löschen einer Lektion länger als 30 Sekunden, endet der Lauf mit einer Meldung; wird der Auftrag später doch fertig, zieht die Anzeige nach und eine Meldung sagt es.
- «Fertig» hebt die Auswahl auf. Im Löschmodus zeigt die Liste immer «Nach Thema».

## Lektion

- **Kopf (seit 30.11.2026, Variante B):** Abzeichen in einer Zeile: «Inhalt» (klappt das Inhaltsverzeichnis zu/auf, bleibt gespeichert), «Stand …», «n Schritte · ~m Min.» (klare Version), «Quelle: Website» (nur bei Website), «Quellen», «In der Praxis», «aktuelle Probleme» (orange) und gelb «Cloud-Thema: ändert sich oft» bzw. «Schnellversion: evtl. veraltet». «Recherchiert» bleibt oben rechts.
- **Inhaltsverzeichnis:** alle Schritte mit vollem Titel in drei Spalten (von oben nach unten), gesehene mit Häkchen, der aktuelle gelb; schmal eine Spalte.
- **Schritte:** Gesehene Schritte tragen ein Häkchen.
- **Bedienleiste:** oben die Satzleiste («Satz 3 / 4», «Schritt wiederholen»), darunter «Zurück», «Wiedergabe» (hervorgehoben), «Weiter», «Vollbild», «Mehr». Beides bleibt beim Scrollen am unteren Fensterrand (auf Fenstern unter 520 px Höhe nicht).
  - **Schmale Fenster (bis 600 px):** Die Leiste bleibt niedrig (rund 105 statt 187 px): Satzleiste in einer Zeile, «Schritt wiederholen» als Symbol ↻, alle fünf Knöpfe in einer Reihe. «Schritt 1 / 5 · 2 gesehen» ist dort nur im Vollbild sichtbar; sonst steht die Angabe in der Schrittleiste darüber.
  - **Satzleiste:** Spulen im selben Schritt und «Schritt wiederholen» lassen den offenen Reiter und «Mehr zu …» stehen. Mit den Pfeiltasten startet erst nach kurzer Ruhe eine Lesung (schont das Kontingent der Claude-Stimme). Vorleseprogramme hören «Satz 2 von 4».
  - **Menü «Mehr»:** liegt bis 760 px Breite über die ganze Breite.
- **Pause und Wiedergabe:** «Wiedergabe» macht dort weiter, wo pausiert wurde. Nach einer Pause von mehreren Minuten beendet Claude die Lesung; dann beginnt der angehaltene Satz von vorn (die Claude-Stimme kann nicht mitten in einen Satz springen), nicht der ganze Schritt. Pause während der Ablauf-Animation am Schrittende startet den Schritt nicht neu.
- **«Vollbild»:** zeigt nur Tafel, Text und Bedienung und schaltet zusätzlich das Browser-Vollbild ein, wenn das Fenster es erlaubt. Escape oder «Vollbild beenden» beendet beides. War das Browser-Vollbild schon über die Kopfzeile an, bleibt es beim Beenden an.
- **Tastenkürzel** (nur in der Lektion, nicht in Feldern, Reitern, Menüs und auf der Tafel): Leertaste Wiedergabe/Pause, ← → Schritt zurück/weiter, R Schritt wiederholen, 1–9 zu diesem Schritt, F Vollbild, ? Info-Kasten mit dieser Liste. Eine gehaltene Taste zählt bei R, F, ? und Ziffern nur einmal.
- **Wischen:** Auf Touch-Geräten blättert ein Wisch nach links oder rechts über den Text unter der Tafel zum nächsten oder vorherigen Schritt. Nicht, wenn dabei Text markiert wurde oder der Wisch auf einem Knopf oder Begriff beginnt.
- **Menü «Mehr»:** Stimme, Sprechtempo, «Ablauf abspielen», «Gesamtbild zeigen», «Gründlich recherchieren», «Nur Probleme und Praxis prüfen», «Neu erzeugen», «Am Stück anhören», «Spickzettel», Karteikarten.
- **Reiter unter der Tafel:**

| Reiter | Inhalt | Wählbar |
|---|---|---|
| Erklärung | Gesprochener Text und «Als Nächstes» | Immer |
| Befehle | Befehle des Schritts mit «Kopieren» | Wenn der Schritt Befehle hat |
| Ausprobieren | Demo des Schritts | Wenn der Schritt eine Demo hat |
| Fragen und Notizen | Fragefeld, Lernbegleiter, Antwort, «Meine Notizen» | Immer |
| Üben (immer so benannt) | Fragen aus den Karteikarten; im Modus Lernen zusätzlich «Fehlersuche üben», «Erklär es selbst» und «Multiple Choice» | Wenn die Lektion Karten oder Lernhilfen hat |

  Bei einem neuen Schritt (auch per Klick auf den Schritt-Knopf) gilt wieder «Erklärung» – ausser du tippst gerade im offenen Reiter oder hast dort Fragen angefangen; dann bleibt er stehen. Ein Punkt am Reiter zeigt Inhalt an. Pfeiltasten, Pos1 und Ende wechseln den Reiter.
- Länge: Normal (5–8 Schritte), Nach Thema (5–16), Lang (10–16).
- Themen anklicken: «Kurz erklären», «Als Lektion vertiefen» oder «Für später merken». «Schliessen» gibt den Fokus an den angeklickten Begriff zurück.

## Ausprobieren (seit 30.11.2026, Variante A)

- Demo mit einem Schalter: beide Zustände nebeneinander («Aus» / «Ein», die Ausgangslage markiert), der aktive hervorgehoben, Wirkung als ↑ / ↓. Vorleser hören die Folge weiterhin.
- Unter jeder Demo ein Merksatz («Merke: …»), sofern Claude ihn geschrieben hat (neue Lektionen).
- **«Echt ansehen»:** geprüfte Links aus der gründlichen Recherche (Video, Hersteller-Demo, Lab; «✓ aus der Recherche», mit Kanal und Jahr) und immer ein Link «Videos auf YouTube suchen» zu Lektion und Schritt. Die Schnellversion speichert keine festen Links (Claude würde Adressen erfinden). Bei eigenen Unterlagen keine YouTube-Suche.
- Bestehende Lektionen bekommen Merksätze und Videos erst beim Neuerzeugen bzw. Recherchieren.

## Animationen in Lektionen

Seit 29.11.2026. Eine Animation gehört zu einem Satz und startet mit ihm. Claude setzt sie beim Erzeugen einer Lektion (Schnellversion und geplanter Task); **bestehende Lektionen haben keine**, bis sie neu erzeugt oder neu recherchiert werden.

| Art | Was zu sehen ist |
|---|---|
| Datenfluss auf Pfeilen | Ein Paket wandert über einen oder mehrere Pfeile |
| Zustandswechsel | Ein Kasten bekommt Akzentfarbe, pulsiert kurz und zeigt eine neue Unterzeile (z. B. «eingehängt»). Ein zweiter Wechsel am selben Kasten pulsiert nochmals |
| Vorher / Nachher | Elemente verblassen, andere blenden ein |
| Hineinzoomen | Die Tafel zoomt auf ein Element und bleibt so bis zum nächsten Schritt. Stärke und Mittelpunkt richten sich nach dem Element, es bleibt ganz im Bild. Nur beim letzten Satz eines Schritts ohne Ablauf und ohne Demo; nicht auf Fenstern, in denen die Tafel seitlich rollt |
| Zähler und Balken | Im Kasten wächst ein Balken, die Zahl steht als Unterzeile |
| Rückmeldung beim Üben | Die richtige Antwort bei Multiple Choice leuchtet kurz auf; das Häkchen eines eben gesehenen Schritts erscheint mit Bewegung |

- **Abschalten:** Einstellungen → «Aussehen» → «Animationen»: ein Hauptschalter, die einzelnen Schalter unter «Animationen einzeln». Standard: «Ruhige Darstellung» ein, also keine Animationen. Ohne Hauptschalter sind die einzelnen gesperrt, ihr Wert bleibt.
- **«Ruhige Darstellung» zeigt keine Animationen** (Entscheid von Guy, 30.11.2026). Sie ist in der Version «Klar strukturiert» standardmässig ein. Solange sie an ist, sind die Animations-Schalter gesperrt, und ein Satz sagt warum. Auch die Systemeinstellung «Bewegung reduzieren» schaltet alles ab.
- **Der Endzustand gilt immer:** Zustand, Vorher/Nachher und Zähler verändern die Tafel auch ohne Bewegung – beim Spulen, bei abgeschalteter Animation, im nächsten weiterzeichnenden Schritt, auf dem Spickzettel und im Gesamtbild. Dabei gilt die Reihenfolge der Sätze.
- **Unterzeile im Kasten:** Für die neue Unterzeile rückt die Beschriftung hoch. In niedrigen Kästen weicht ein Symbol, wenn sonst kein Platz ist (zweizeilige Beschriftung oder Balken). Zähler und Zustand am selben Kasten stehen gemeinsam («18 Sitzungen · voll»), wenn es Platz hat; sonst gilt das Neuere. Gekürzt wird nach gemessener Breite.
- **Prüfung der Animationen (30.11.2026):** Das «Ablauf»-Spiel (wandernder Punkt am Schrittende, Knopf «Ablauf abspielen») ruht bei «Ruhiger Darstellung» und «Bewegung reduzieren». Beim Spulen oder Springen verschwindet Ausgeblendetes sofort statt erneut auszublenden. Markierungen auf Bildern hören nach Stopp oder Abbruch auf zu blinken. Das Häkchen eines neu gesehenen Schritts springt nur einmal (nicht erneut nach dem Fokusmodus). Im Spickzettel-Druck ist der Zählbalken gefüllt. Bewusst gelassen: Nach dem Abspielen bleibt der Zoom bis zum nächsten Schritt stehen, nach einem Sprung zum Schritt nicht.
- Verblasste Elemente sind auch mit der Tastatur nicht mehr erreichbar. Unbrauchbare Animationen fallen beim Prüfen der Lektion weg.
- Nicht enthalten: zählende Ziffern, Animationen in Bildschritten, Bearbeiten von Animationen im Editor.

## Lernhilfen (nur im Modus «Lernen»)

Jede ist unter Einstellungen → «Lernen» einzeln abschaltbar.

| Hilfe | Wo | Was sie tut |
|---|---|---|
| Fehlersuche üben | Lektion, Reiter «Üben» | Zeigt ein Symptom aus «In der Praxis»; Ursache und Behebung erscheinen nach «Auflösen». Ohne Aufruf von Claude |
| Erklär es selbst | Lektion, Reiter «Üben» | Du schreibst zwei, drei Sätze; Claude nennt, was stimmt, was fehlt und was nicht stimmt. Ein kurzer Aufruf |
| Multiple Choice | Lektion, Reiter «Üben» | Auswahlfragen mit vier Antworten und kurzer Begründung. Claude schreibt sie beim ersten Aufklappen einmal, danach kommen sie aus dem Speicher |
| Gemischte Wiederholung | Landkarte, Zeile «Heute» | Ab zwei Lektionen mit fälligen Karten: alle fälligen Karten bunt gemischt |
| Schwierige Karten | Karteikarten | Karten, die mindestens zweimal nicht gewusst wurden, mit Sprung zum passenden Schritt. Die Liste zieht nach jeder Bewertung nach und bleibt dabei aufgeklappt |

### Multiple Choice im Detail

- Die Reihenfolge der Antworten wird bei jeder Anzeige gemischt. Die Rückmeldung steht in Worten da.
- «Neue Fragen erzeugen» steht immer unter den Fragen und ersetzt die gespeicherten.
- Wurde die Lektion seit dem Schreiben der Fragen geändert, steht ein Hinweis dabei.
- Unter drei brauchbaren Fragen gilt der Versuch als misslungen; «Nochmals versuchen» wiederholt ihn.
- Ohne Claude und ohne gespeicherte Fragen fehlt der Bereich.

## Eigenes zu einer Lektion

| Funktion | Bedienung | Wichtig zu wissen |
|---|---|---|
| Notizen | Unter einer Antwort «Als Notiz speichern» | Bleiben bei einer neuen Fassung der Lektion, stehen auf dem Spickzettel, höchstens 40 pro Lektion |
| Eigene Karten | Karteikarten → «Karten bearbeiten» | Eigene Karte schreiben, Karte der Lektion ändern oder ausblenden |
| Suche im Inhalt | Suchfeld auf der Landkarte | Findet Text in Schritten, Befehlen, Begriffen, Karten, «In der Praxis» und Notizen |
| Wochenrückblick | Landkarte → «Letzte 7 Tage» | Zahlen zu geöffneten und abgeschlossenen Lektionen, im Modus Lernen auch zu den Karten |

Notizen, eigene Karten, ausgeblendete Karten und die Auswahlfragen liegen in der Sammlung `extras`, getrennt von der Lektion.

## Neue Lektion: sofort starten (seit 30.11.2026)

Gilt für neue Lektionen aus der Eingabe der Landkarte (Thema oder eingefügter Text).

| Was | Wie |
|---|---|
| Start | Die Lektion öffnet, sobald Schritt 1 fertig geschrieben ist. Sie ist dann schon gespeichert |
| Weitere Schritte | Stehen in der Schrittleiste zuerst gestrichelt und gesperrt («wird noch geschrieben») und werden einzeln freigegeben. Tafel, Position und Wiedergabe laufen dabei ungestört weiter |
| Auto-Play | War die Wiedergabe am letzten vorhandenen Schritt von selbst zu Ende, läuft sie weiter, sobald der nächste da ist |
| Anhang | Begriffe, Karteikarten, «Wie weiter?», Probleme und Praxis schreibt ein zweiter Aufruf, der neben den Schritten läuft. Sie erscheinen, sobald nichts läuft, der Schritt zu Ende gesprochen ist und nichts getippt oder ausgewählt wird (nicht mitten in eine Pause oder in «Mehr zu …» hinein); vorher sagt ein Hinweis «Der Anhang der Lektion ist da … Er erscheint nach diesem Schritt». Wer mitten im Satz pausiert und stehen bleibt, sieht den Anhang erst nach dem Ende eines Schritts. Scheitert der Aufruf, folgt ein zweiter Versuch; fehlt der Anhang dann immer noch, sagt eine Meldung, dass «Neu erzeugen» ihn nachholt |
| Lektion verlassen | Die Lektion entsteht im Hintergrund fertig; es spielt nichts von selbst weiter |
| Zweites Fenster der App | Sieht die Lektion beim Entstehen gespeichert, setzt aber ihren Fortschritt nicht zurück; kommt die fertige Fassung, zeigt es sie samt Begriffen und Karten. Eine Markierung «entsteht» älter als 15 Minuten (Fenster mitten im Entstehen geschlossen) gilt nicht mehr |
| Frage gestellt | Solange die Antwort im aktuellen Schritt steht, wartet ein Neuaufbau bis zum nächsten Schritt |
| Lektion unterwegs gelöscht | Sie bleibt gelöscht; nichts wird nachgespeichert |
| Gesperrt, solange sie entsteht | «Neu erzeugen» und «Bild hinzufügen» |
| Abbruch unterwegs | Was da ist, bleibt als Lektion; die Meldung «unvollständig» erscheint. Läuft der Anhang schon, wird er noch abgewartet und bleibt dabei. Scheitert schon Schritt 1, entsteht keine Lektion |
| Fenster geschlossen | Die Lektion bleibt mit den bis dahin gespeicherten Schritten, ohne Anhang und ohne Hinweis. «Neu erzeugen» im Menü «Mehr» holt den Rest (bei Lektionen aus eigenem Text: löschen und den Text nochmals einlesen) |

- Die Gesamtdauer bleibt etwa gleich; kürzer wird die Wartezeit bis zum Start.
- Nicht betroffen: Lektionen aus Tipps, «Als Lektion vertiefen», «Neu erzeugen» und aus Bildern. Sie öffnen weiterhin am Schluss, bekommen den Anhang aber ebenfalls aus dem zweiten Aufruf.
- «Neu erzeugen» ersetzt eine Lektion nicht, wenn die neue Fassung ohne Begriffe und Karteikarten ankommt, die alte aber welche hat.
- Bekannte Grenzen: Die offene Karteikarten-Ansicht zieht den Anhang nicht von selbst nach. Eine Änderung derselben Lektion aus einem anderen Fenster während des Entstehens (und 5 Sekunden danach) wird in diesem Fenster nicht bemerkt. Der Hinweis «wird noch geschrieben» an gesperrten Schritten bleibt in der englischen Oberfläche deutsch.
- Karteikarten und Begriffe entstehen aus dem Plan der Lektion (Titel der Schritte), nicht mehr aus dem fertigen Text der Schritte.

## Produktnamen

Seit 30.11.2026 prüft jede neu erzeugte Lektion (Schnellversion und geplanter Task, auch Begriffe und Karteikarten), ob ein genanntes Produkt umbenannt wurde. Sie verwendet den aktuellen Namen und nennt beim ersten Vorkommen den früheren dazu («Microsoft Entra ID, früher Azure Active Directory»). Die Schnellversion stützt sich dabei auf das Wissen von Claude; ganz neue Umbenennungen findet nur die gründliche Recherche. Bei einer Lektion aus einer eigenen Unterlage gelten die Namen der Unterlage; der aktuelle Name kommt nur dazu, wenn er sicher ist. Bestehende Lektionen ändern sich erst beim Neuerzeugen.

## Recherche und Warteschlange

- «Gründlich recherchieren», «Nur Probleme und Praxis prüfen» und ein neuer Auftrag aus Website oder PDF **starten den geplanten Task sofort**.
- Voraussetzung: Die ID des geplanten Tasks steht unter Einstellungen → «Daten und Technik», und das Fenster kann den Connector «Claude Code Remote» erreichen.
- Teil-Aktualisierung: Der Task recherchiert nur «Aktuelle Probleme» und «In der Praxis». Schritte, Bilder und Fortschritt bleiben. Das Ergebnis bleibt in der Warteschlange, bis es in der Lektion steht.
- Die Anzeige «nächster Lauf» stimmt auch in den Nächten der Zeitumstellung.

## Stimme

- Claude-Stimme im Hauptfenster der Claude-Desktop-App und in Chrome; sonst die eingebaute Stimme des Systems. In der installierten Mac-App gibt es die Claude-Stimme nicht; eine hochwertigere macOS-Stimme lässt sich in den Systemeinstellungen laden und in der App wählen.
- Die Claude-Stimme hat ein Kontingent pro Stunde. Ein Tempowechsel während des Vorlesens startet die Lesung nicht neu.
- **Bei Limit oder Ausfall** springt standardmässig die eingebaute Stimme ein. Oben in der Lektion steht der Grund und, wenn bekannt, die Uhrzeit, ab der die Claude-Stimme wieder frei ist. Nur eine neu gewählte Stimme hebt die Sperre vorzeitig auf.
- Schalter: «Bei Limit oder Ausfall … springt die eingebaute Stimme ein» (Standard: ein) und «Nach einem Schritt mit Demo oder Bild wartet die Wiedergabe auf dich» (Standard: ein).
- Beim Verlassen von Lektion oder Karteikarten verstummt die Stimme.
- **Englischer Akzent (untersucht 30.11.2026):** Ohne Sprachangabe rät die Claude-Stimme die Sprache jeder Zeile und hält einen deutschen Satz mit vielen englischen Fachbegriffen manchmal für Englisch. Seit 30.11.2026 geht jede Zeile mit Sprache hinaus: ohne oder mit unbrauchbarer Angabe Deutsch; ein als fremdsprachig markierter Satz mit deutschen Füllwörtern wird deutsch gelesen. Ganz ausschliessen lässt sich ein Kippen der Stimme bei sehr englischlastigen Sätzen nicht; dann den Satz melden.
- «Am Stück anhören» beginnt pro Schritt eine neue Lesung (bekannte Grenze; eine durchgehende Lesung wäre ein eigener Umbau).

## Mehrere Fenster

- Bearbeitet ein Fenster eine Lektion (Bildmarkierung, Bildschritt), behält das andere Fenster Fortschritt und Position und zeigt einen Hinweis.
- Eine neue Fassung (Task, «Neu erzeugen») setzt die gesehenen Schritte zurück; der Kartenstand bleibt.
- Einstellungen aus zwei Fenstern überschreiben sich nicht.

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

## Sicherung

- **Wo die Lektionen liegen:** in der Datenbank des Artifacts auf claude.ai, nicht auf GitHub. Das Repository enthält nur den Code (und Testdaten). Wer die App aus dem Repository einrichtet (EINRICHTUNG.md), beginnt mit einer leeren eigenen Datenbank. Lektionen weitergeben geht nur über eine Sicherungsdatei, die die andere Person in ihrer Kopie einliest; dabei kommen auch Fortschritt und Einstellungen mit.

- Enthält Lektionen, eigene Bilder (bis 100 MB zusammen), Notizen, eigene Karten, Auswahlfragen, Landkarte, Fortschritt samt Kartenstand, offene Warteschlange, Tipps und Einstellungen.
- **Einlesen:** Gibt es Lektionen aus der Datei schon, fragt die App zuerst. Inhalt und Fortschritt dieser Lektionen werden ersetzt. Notizen, eigene Karten und Auswahlfragen bleiben und werden ergänzt. Unsinnig grosse Kartenpositionen werden begrenzt.
- Verlässt du die Einstellungen, bevor das Einlesen fertig ist, erscheint das Ergebnis als schliessbarer Hinweis über der Ansicht.
- Fehlende Bilder werden neu hochgeladen; dieselbe Sicherung ein zweites Mal einzulesen lädt sie nicht doppelt hoch.
- Vor «Alle Lektionen löschen» wird die Sicherung angeboten (siehe oben).

## Versionen und Sprache

- Version «Klar strukturiert» (Standard, für Lernende im Autismus-Spektrum) oder «Standard».
- Bedienoberfläche Deutsch oder Englisch; Sprache neuer Lektionen getrennt davon.
- Designs: Automatisch (folgt dem System: Hell oder Kreidetafel), Kreidetafel, Schiefertafel, fleXunite (ohne Logo von fleXunite), Dunkel, Hell (Papier, dunkle Schrift, grüner Akzent).
- Textgrösse (Einstellungen → Darstellung): Normal, Gross, Sehr gross. Wächst: Erklärtext, Reiter, Begriffe, Karteikarten, Info-Kasten. Tafel und Knöpfe bleiben.
- «Ruhige Darstellung» schaltet alle Animationen ab.
- Im Kontrastmodus des Systems zeigen die Symbolknöpfe ihren Text statt des Symbols.

## Wichtig beim Veröffentlichen

- Jede neu veröffentlichte Fassung lädt eine offene App neu. Das beendet ein laufendes Browser-Vollbild und eine laufende Wiedergabe. Am 29.11.2026 führten mehrere Veröffentlichungen kurz nacheinander dazu, dass Guy im Browser immer wieder aus dem Vollbild fiel; nach einer Pause blieb das Vollbild an.
- Darum: Änderungen bündeln statt mehrmals kurz hintereinander veröffentlichen. Sagt Guy «nicht veröffentlichen», sammeln und auf «weiter» warten.

## Offene Punkte

**Braucht eine Rückmeldung von Guy**

- **Prüfsumme der PDF-Bibliothek (30.11.2026):** Der Wert ist aus dem npm-Paket `pdfjs-dist@3.11.174` berechnet; gegen die Datei, die cdnjs ausliefert, liess er sich aus der Claude-Sitzung nicht prüfen. Stimmt er nicht, lässt sich kein PDF einlesen (Meldung «Die PDF-Bibliothek konnte nicht geladen werden …»). Einmal ein PDF hochladen; scheitert es, die Prüfsumme in `src/sources.js` (`PDFJS_SRI`) wieder entfernen. Seit Prüfung 5 lädt die App auch den Worker selbst mit Prüfsumme (fetch, dann Blob-Adresse); das braucht im Artifact-Fenster Zugriff auf cdnjs per fetch und Worker aus blob:. Einmal ein PDF im echten Fenster einlesen.
- **Pause/Wiedergabe mit der Claude-Stimme:** Die Korrektur beruht auf der Annahme, dass Claude die Lesung nach langer Pause beendet. Startet der Schritt auch nach einer kurzen Pause neu, die Protokollzeile der Stimme auswerten.
- **Browser-Vollbild:** funktioniert bei Guy im Browser; in der Desktop-App noch nicht bestätigt.
- **«Am Stück anhören» als eine durchgehende Lesung:** eigener Umbau der Wiedergabe, nur auf Wunsch.
- **GitHub:** gemergte Remote-Branches lassen sich aus der Claude-Sitzung nicht löschen; im Repository «Automatically delete head branches» einschalten oder von Hand löschen.

**Als Nächstes**

- Keine offenen Aufträge.

**Von Guy zurückgestellt (30.11.2026, vorerst nicht beachten)**

- Springen der Ansicht und «Diese Seite antwortet nicht»: keine Ursache in der App gefunden; nur wieder aufnehmen, wenn Guy es meldet.
- App ohne Claude-Konto für andere: drei Wege besprochen (Nur-Lese-Fassung, eigenständige App mit Server, Mischform), nichts entschieden.

**Bewusst so gelassen**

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

Automatisch getestet (1124 Tests), von siebenundfünfzig unabhängigen Reviews durchgesehen (darunter fünf Prüfungen der ganzen App, zuletzt am 30.11.2026 in drei Bereichen plus Sicherheit mit Sichtprüfung im Browser), Ansichten im Browser angesehen. Der Prüfer konnte nicht prüfen: die echten Claude-Dienste (Stimme, Download, Bilder), Safari, Firefox, Touch-Geräte, einen echten Bildschirmleser, den Kontrastmodus und das Drucken. Offen in der echten App:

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

## Aufbau des Codes

- `src/app.js` (rund 410 Zeilen, Limit 450): Start, Zustand, Kopfzeile, Hinweise, Tastatur, Wechsel zwischen den Ansichten. Abgleich der Lektionen in `src/sync.js`.
- `src/messages.js`: Beschriftungen und Meldungen zu Fehlern (`messageOf`, `formatDate`). `src/undo-delete.js`: Löschen einer Lektion mit «Rückgängig» (`has`, `start`, `cancel`, `cancelAll`).
- Bedienung (30.11.2026): `quick-open.js` (Suchfenster und `findLessons`), `suggest.js` (Vorschläge unter dem Suchfeld der Landkarte), `keys.js` (Tastenkürzel und ihre Liste), `intro.js` (Info-Kasten), `swipe.js` (Wischen). Tests: `tests/ui-parts.test.js`, `tests/ui-app.test.js`.
- Sofort starten: `live-create.js` (begleitet eine entstehende Lektion: speichern, öffnen, wachsen lassen, Abgleich übergehen), `generate.js` (`onDraft`, Anhang parallel), `player.js` (`more()`), `lesson-view.js` (`cur.grow`, `cur.settle`). Tests: `tests/sofort-generate.test.js`, `tests/sofort-app.test.js`.
- Kopfzeile: `logo.js` (Logo, Seitensymbol, Dock), `fullscreen.js` (Browser-Vollbild über einen Soll-Zustand).
- Landkarte: `map-view.js` (365 Zeilen, Limit 480), `paths-view.js` (Zeilen der Lernpfade), `map-create.js` (neue Lektion aus der Eingabe), `map-tips.js` (Tipps und Merkliste), `map.js` (Baum für Karte und Liste, Kreise), `listview.js`, `compact-head.js`, `source-chips.js`, `bulk-delete.js`, `due-box.js`, `search.js`, `week.js`.
- Lektion: `lesson-view.js` (Limit 480), `lesson-head.js` (Abzeichen im Kopf, «Inhalt»), `lesson-lower.js` (unterer Teil: Begriffe, «Wie weiter?», Rückverweise, Bild hinzufügen, Löschen), `lesson-grow.js` (wachsende Schrittleiste, `watchIdle` für den wartenden Neuaufbau), `lesson-parts.js`, `tabs.js`, `ask-view.js`, `notes-view.js`, `aids-view.js` (mit `trouble.js`, `explain.js`, `mc.js`), `selftest.js`, `player.js`, `scene.js` (Tafel zeichnen), `anim.js` (Animationen abspielen und still anwenden; `settle()` für den Endzustand).
- Animationen im Datenmodell: Feld `anim` an einer Zeile, geprüft in `schema.js` (`cleanAnim`); `sceneOf(...).carried` liefert die Zeilen der geerbten Schritte (was sie zeigen und ihre Animation). Bewegung entscheidet allein das CSS (Klassen `no-anim-…` am Wurzelelement, gesetzt in `app.js`).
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
- Dieses Dokument: im Repository unter `docs/Stand-und-Bedienung.md` pflegen und von dort ins Project schreiben.

## Prüfung 5 (30.11.2026)

Unabhängige Prüfung von Lektion, Landkarte, Einstellungen und Sicherheit; alle Befunde behoben:
- Bricht das Schreiben einer Lektion mittendrin ab, bleiben die fertigen Schritte und der schon laufende Anhang (Begriffe, Karten) erhalten; die Lektion gilt als unvollständig.
- Nach «Rückgängig» steht der Fokus wieder auf der Lektion. «?» öffnet die Anleitung direkt bei «Tastenkürzel». Escape beendet im Vollbild das Vollbild.
- «Gespeichert» und Fehler stehen in der klebenden Abschnittsleiste der Einstellungen.
- Sicherheit: Aufträge aus einer Sicherung laufen erst nach Freigabe. Eingelesene Einstellungen werden geprüft und gekürzt. Der pdf.js-Worker läuft nur mit passender Prüfsumme und ohne eval. Der Task-Text grenzt fremde Inhalte ab und verbietet andere Werkzeuge.
- Bewusst offen: Wer eine geteilte Kopie sieht, kann Einstellungen und Warteschlange lesen (siehe EINRICHTUNG.md, «Grenzen»). Wer nur ansieht, kann «Jetzt abarbeiten» drücken (geringes Risiko). Google Fonts werden von Google geladen.
- «?» schaltet die Anleitung weiterhin um: bei offener Anleitung schliesst es sie (so festgelegt).
- Empfehlung an Guy: Dem geplanten Task die Connectors «Claude_Docs» und «Claude_Code_Remote» entfernen; er braucht sie nicht.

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

## Alle Lektionen erneuern (30.11.2026)

Einstellungen → «Daten und Technik» → «Alle Lektionen erneuern». Damit bekommen bestehende Lektionen neue Funktionen (Merksätze, Animationen, Videos, Produktnamen). Beide Wege fragen vor dem Start nach.
- **Über die Warteschlange:** Claude-Wissen und recherchierte Lektionen als «Gründlich recherchieren» bzw. «Aktualisieren»; der Task startet sofort und schafft höchstens 5 pro Lauf (die Rückfrage nennt die Zahl der Läufe; neue Aufträge warten dahinter). Sprache je Lektion.
- **Sofort in diesem Fenster:** nur Schnellversionen aus Claude-Wissen, nacheinander, solange das Fenster offen ist; braucht das Claude-Kontingent. Vor dem Erzeugen und vor dem Speichern wird jede Lektion frisch geprüft: gelöscht, anderswo geändert, neue Bilder oder inzwischen recherchiert → übersprungen. «Nach dieser Lektion aufhören»; ein Limit beendet den Lauf. Der Lauf übersteht einen Wechsel der Ansicht; ein zweiter ist solange gesperrt.
- Nie erneuert: Lektionen mit eigenen Bildern, aus eigenen Unterlagen oder Websites, gerade entstehende und schon wartende. Seit diesem Stand hat auch die einzelne Lektion aus einer Unterlage oder Website kein «Gründlich recherchieren» mehr.
- Gesehene Schritte beginnen neu, der Kartenstand bleibt.

## Unterzeile in Kästen (30.11.2026)

Passt die Unterzeile eines Kastens nicht auf eine Zeile, steht sie auf zwei Zeilen (auch mit Symbol), sonst enger gesetzt, sonst mit «…» gekürzt. Früher fiel alles nach der ersten Zeile still weg («Update für» statt «Update für Windows Server»). Ändert eine Animation «Zustand» die Unterzeile, gilt weiter eine Zeile mit Messung und «…».
