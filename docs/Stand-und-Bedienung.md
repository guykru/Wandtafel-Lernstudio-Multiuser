# Wandtafel Lernstudio – Stand und Bedienung

Stand: 1.12.2026 (zuletzt: Prüfung 9). Dieses Dokument beschreibt, was die App heute kann. Die drei älteren Dokumente (Design V1, Bauplan V1, Design Teil 2) beschreiben die ursprüngliche Planung und sind in Teilen überholt. Eine Kopie dieses Dokuments liegt im Repository unter `docs/Stand-und-Bedienung.md`. Technik, Veröffentlichen, Fehlersuche und der Verlauf der Prüfungen stehen im zweiten Dokument «Wandtafel Lernstudio – Technik und Verlauf» (`docs/Technik-und-Verlauf.md`).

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
  - **Schmale Fenster (bis 600 px):** Die Leiste bleibt niedrig (rund 105 statt 187 px): Satzleiste in einer Zeile, «Schritt wiederholen» als Symbol ↻, alle Knöpfe in einer Reihe (mit «Stumm» ab rund 520 px Breite, darunter zwei Reihen). «Schritt 1 / 5 · 2 gesehen» ist dort nur im Vollbild sichtbar; sonst steht die Angabe in der Schrittleiste darüber.
  - **Satzleiste:** Spulen im selben Schritt und «Schritt wiederholen» lassen den offenen Reiter und «Mehr zu …» stehen. Mit den Pfeiltasten startet erst nach kurzer Ruhe eine Lesung (schont das Kontingent der Claude-Stimme). Vorleseprogramme hören «Satz 2 von 4».
  - **Menü «Mehr»:** liegt bis 760 px Breite über die ganze Breite.
- **Pause und Wiedergabe:** «Wiedergabe» macht dort weiter, wo pausiert wurde. Nach einer Pause von mehreren Minuten beendet Claude die Lesung; dann beginnt der angehaltene Satz von vorn (die Claude-Stimme kann nicht mitten in einen Satz springen), nicht der ganze Schritt. Pause während der Ablauf-Animation am Schrittende startet den Schritt nicht neu.
- **«Vollbild»:** zeigt nur Tafel, Text und Bedienung und schaltet zusätzlich das Browser-Vollbild ein, wenn das Fenster es erlaubt. Escape oder «Vollbild beenden» beendet beides. War das Browser-Vollbild schon über die Kopfzeile an, bleibt es beim Beenden an.
- **Tastenkürzel** (nur in der Lektion, nicht in Feldern, Reitern, Menüs und auf der Tafel): Leertaste Wiedergabe/Pause, ← → Schritt zurück/weiter, R Schritt wiederholen, 1–9 zu diesem Schritt, F Vollbild, ? Info-Kasten mit dieser Liste. Eine gehaltene Taste zählt bei R, F, ? und Ziffern nur einmal.
- **Wischen:** Auf Touch-Geräten blättert ein Wisch nach links oder rechts über den Text unter der Tafel zum nächsten oder vorherigen Schritt. Nicht, wenn dabei Text markiert wurde oder der Wisch auf einem Knopf oder Begriff beginnt.
- **«Gründlich recherchieren»** (bei recherchierten Lektionen «Aktualisieren») steht seit 30.11.2026 als hervorgehobener Knopf in der Kopfzeile der Lektion, nicht mehr im Menü «Mehr».
- **Menü «Mehr»:** Stimme, Sprechtempo, «Ablauf abspielen», «Gesamtbild zeigen», «Nur Probleme und Praxis prüfen», «Neu erzeugen», «Am Stück anhören», «Spickzettel», Karteikarten.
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
| Anhang | Begriffe, Karteikarten, «Wie weiter?», Probleme und Praxis schreibt ein zweiter Aufruf, der neben den Schritten läuft. Sie erscheinen, sobald nichts läuft, der Schritt zu Ende gesprochen ist und nichts getippt oder ausgewählt wird (nicht mitten in eine Pause oder in «Mehr zu …» hinein); vorher sagt ein Hinweis «Der Anhang der Lektion ist da … Er erscheint, sobald die Wiedergabe anhält». Wer mitten im Satz pausiert und stehen bleibt, sieht den Anhang erst nach dem Ende eines Schritts. Scheitert der Aufruf, folgt ein zweiter Versuch; fehlt der Anhang dann immer noch, sagt eine Meldung, dass «Neu erzeugen» ihn nachholt |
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

## Offene Punkte

**Braucht eine Rückmeldung von Guy**

- **Prüfsumme der PDF-Bibliothek (30.11.2026):** Der Wert ist aus dem npm-Paket `pdfjs-dist@3.11.174` berechnet; gegen die Datei, die cdnjs ausliefert, liess er sich aus der Claude-Sitzung nicht prüfen. Stimmt er nicht, lässt sich kein PDF einlesen (Meldung «Die PDF-Bibliothek konnte nicht geladen werden …»). Einmal ein PDF hochladen; scheitert es, die Prüfsumme in `src/sources.js` (`PDFJS_SRI`) wieder entfernen. Seit Prüfung 5 lädt die App auch den Worker selbst mit Prüfsumme (fetch, dann Blob-Adresse); das braucht im Artifact-Fenster Zugriff auf cdnjs per fetch und Worker aus blob:. Einmal ein PDF im echten Fenster einlesen.
- **Pause/Wiedergabe mit der Claude-Stimme:** Die Korrektur beruht auf der Annahme, dass Claude die Lesung nach langer Pause beendet. Startet der Schritt auch nach einer kurzen Pause neu, die Protokollzeile der Stimme auswerten.
- **Browser-Vollbild:** funktioniert bei Guy im Browser; in der Desktop-App noch nicht bestätigt.
- **«Am Stück anhören» als eine durchgehende Lesung:** eigener Umbau der Wiedergabe, nur auf Wunsch.
- **Geplanter Task: Verbindungen entfernen (Prüfung 7, Sicherheit):** Der Task «Wandtafel Warteschlange» hat die Connectors «Claude_Docs» und «Claude_Code_Remote» ohne Einschränkung. Er braucht keinen davon; eine Prompt-Injection aus einer Website oder einem PDF könnte sonst andere geplante Tasks ändern. In claude.ai beim Task entfernen (aus der Claude-Sitzung nicht möglich).
- **GitHub:** gemergte Remote-Branches lassen sich aus der Claude-Sitzung nicht löschen; im Repository «Automatically delete head branches» einschalten oder von Hand löschen.

**Als Nächstes**

- Keine offenen Aufträge.

**Von Guy zurückgestellt (30.11.2026, vorerst nicht beachten)**

- Springen der Ansicht und «Diese Seite antwortet nicht»: keine Ursache in der App gefunden; nur wieder aufnehmen, wenn Guy es meldet.
- App ohne Claude-Konto für andere: drei Wege besprochen (Nur-Lese-Fassung, eigenständige App mit Server, Mischform), nichts entschieden.

**Bewusst so gelassen** und **noch nicht in der echten App geprüft:** siehe «Technik und Verlauf» (seit 30.11.2026 dort, damit dieses Dokument in einem Stück lesbar bleibt).

## Alle Lektionen erneuern (30.11.2026)

Einstellungen → «Daten und Technik» → «Alle Lektionen erneuern». Damit bekommen bestehende Lektionen neue Funktionen (Merksätze, Animationen, Videos, Produktnamen). Beide Wege fragen vor dem Start nach.
- **Über die Warteschlange:** Claude-Wissen und recherchierte Lektionen als «Gründlich recherchieren» bzw. «Aktualisieren»; der Task startet sofort und recherchiert seit 30.11.2026 **alle wartenden Einträge in einem Lauf**, einen nach dem anderen (vorher höchstens 5 pro Lauf). Das braucht viel Claude-Kontingent; ist es aufgebraucht, scheitert der Lauf und der nächste macht weiter. Sprache je Lektion.
- **Sofort in diesem Fenster:** nur Schnellversionen aus Claude-Wissen, nacheinander, solange das Fenster offen ist; braucht das Claude-Kontingent. Vor dem Erzeugen und vor dem Speichern wird jede Lektion frisch geprüft: gelöscht, anderswo geändert, neue Bilder oder inzwischen recherchiert → übersprungen. «Nach dieser Lektion aufhören»; ein Limit beendet den Lauf. Der Lauf übersteht einen Wechsel der Ansicht; ein zweiter ist solange gesperrt.
- Nie erneuert: Lektionen mit eigenen Bildern, aus eigenen Unterlagen oder Websites, gerade entstehende und schon wartende. Seit diesem Stand hat auch die einzelne Lektion aus einer Unterlage oder Website kein «Gründlich recherchieren» mehr.
- Gesehene Schritte beginnen neu, der Kartenstand bleibt.


## Warteschlange: «Jetzt abarbeiten» (30.11.2026)

- Der geplante Task bearbeitet alle offenen Einträge in einem Lauf. Bricht ein Lauf vorher ab (Limit, Länge), startet die App ihn erneut, solange das Fenster offen ist und noch etwas offen ist.
- Während des Abarbeitens heisst der Knopf «Abarbeiten anhalten». Ein Lauf ohne Fortschritt beendet das Abarbeiten mit einer Meldung; am Schluss steht «abgearbeitet», bei Fehlern mit deren Anzahl.
- Scheitert der Task am Nutzungslimit des Kontos, bleibt alles in der Warteschlange stehen, bis das Limit wieder frei ist.
- Der Task legt keine neuen Aufträge an und ändert bei Einträgen nur die Felder zum Stand (Sicherheit, Prüfung 6). Er nimmt immer den ältesten noch offenen Eintrag (seit 1.12.2026 zuerst Aufträge mit Vorrang aus einer Lektion) und überspringt, was ein anderer Lauf gerade bearbeitet; so stören sich zwei Läufe (regulär alle 3 Stunden und von Hand) nicht. Vor dem Speichern prüft er, ob die Lektion inzwischen gelöscht wurde.
- Arbeitet schon ein Lauf, startet «Jetzt abarbeiten» keinen zweiten, sondern wartet ihn ab. Ein Eintrag, der gut 45 Minuten ohne jede Änderung auf «in Arbeit» hängt, blockiert nicht (siehe «Änderungen vom 1.12.2026»). Höchstens 10 Startversuche je Klick. Ein hängender Start gilt nach 20 Sekunden als unklar.
- Ist das Fenster geschlossen, macht erst der nächste reguläre Lauf weiter.

## Task-ID je Gerät (Prüfung 6)

- Jedes Gerät merkt sich die ID des geplanten Tasks. Beim ersten Mal wird sie still übernommen. Ändert sie sich später in den Einstellungen (z. B. von einem anderen Gerät), startet «Jetzt abarbeiten» erst nach «Bestätigen» unter Einstellungen → «Daten und Technik».

## Prüfung 7 (30.11.2026)

- Links aus der Recherche («Echt ansehen», «Quellen») zeigen den Hostnamen neben dem Titel.
- Befehle aus Websites und eigenen Unterlagen tragen den Hinweis «Aus der Quelle übernommen – vor dem Ausführen prüfen.» (auch im Spickzettel und in der Anleitung). Riskante Muster (z. B. `iex`, `powershell -enc`, `curl … | sh`, `bash -c "$(curl …)"`) werden in jeder Lektion mit «Achtung: …» gewarnt.
- «Neu erzeugen» speichert nicht über eine inzwischen geänderte oder gelöschte Lektion und startet nicht, solange für die Lektion eine Recherche oder Prüfung wartet.
- Beim Schrittwechsel springt der Tastaturfokus auf den Schritttitel statt an den Seitenanfang. In der Pause geändertes Sprechtempo gilt danach.
- «Bestätigen» der Task-ID zeigt die bisherige und die neue ID nebeneinander. PDFs höchstens 50 MB und 500 Seiten. Sicherungen höchstens 2000 Lektionen, 10000 Verbindungen, 2000 Extras.
- Der Task bearbeitet Website- und PDF-Einträge zuletzt.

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

**Erzählmodus (mit Bewegung):** Rahmen werden mit Kreide gezeichnet, Pfeile bis zum Satzende gezogen; das gesprochene Wort fliegt aus dem Text zur Beschriftung (nicht, wenn der Text nicht sichtbar ist, z. B. im Vollbild ohne Text); der Zeiger ist ein Kreidestück und gleitet (Kamera am 30.11.2026 entfernt, siehe unten). Der Datenfluss auf Pfeilen läuft über den Rest des Satzes.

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
