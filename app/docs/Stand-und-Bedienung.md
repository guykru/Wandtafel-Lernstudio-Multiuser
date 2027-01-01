# Wandtafel Lernstudio – Stand und Bedienung

Stand: 8.12.2026 (zuletzt: neunte unabhängige Prüfung, PR 222; davor PR 221). Dieses Dokument beschreibt, was die App heute kann. Die drei älteren Dokumente (Design V1, Bauplan V1, Design Teil 2) beschreiben die ursprüngliche Planung und sind in Teilen überholt. Eine Kopie dieses Dokuments liegt im Repository unter `docs/Stand-und-Bedienung.md`. Erzählmodus, Quellenregeln und alle Änderungen seit dem 30.11.2026 (auch Prüfung 8 und 9) stehen im Dokument «Wandtafel Lernstudio – Neuerungen» (`docs/Neuerungen.md`); wo sich beide widersprechen, gilt jenes. Technik, Veröffentlichen, Fehlersuche und der Verlauf der Prüfungen stehen in «Wandtafel Lernstudio – Technik und Verlauf» (`docs/Technik-und-Verlauf.md`).

## Orte

- App: https://claude.ai/artifact/8r9jTsWE4CfuoVmUGti6tE
- Quellcode: GitHub `guykru/Wandtafel-Lernstudio` (privat), Branch `main`, mit `README.md` und `EINRICHTUNG.md`
- Design-Varianten (Lektion): https://claude.ai/artifact/PVPQni2e1YvvGmvEbu7FXz
- Mockups Kopfbereich der Wandtafel (A, B, C; gebaut sind A «Ausführlich» und C «Kompakt»): https://claude.ai/artifact/Ei5DJapJCq9MvsgnA81YuK
- Mockups Animationen in Lektionen (sechs Arten und Einstellungen): https://claude.ai/artifact/Gx3ok2HjxUqYnWXQeF5SwF
- Mockups Lernpfade, Rückblick, Tipps (A, B, C; gebaut ist A): https://claude.ai/artifact/P7KQ3TXqaxyeqdcEVRq31z
- Mockups Liste «Nach Thema» (A, B; gebaut ist A): https://claude.ai/artifact/B6sZedFue7dc3QiAnALE8X
- Mockups Kopf der Lektion (A, B, C; gebaut ist B mit Abzeichen): https://claude.ai/artifact/GtxZqPnPcHi2hco8fFUPgN
- Mockup Einstellungen aufgeräumt (gebaut): https://claude.ai/artifact/WnEZrGeW8eC6e9ZVcf1sR1
- Mockups Ausprobieren (A, B; gebaut ist A): https://claude.ai/artifact/E4UoeNFTh7FwkbuiieKZnx
- Geplanter Task «Wandtafel Warteschlange»: seit 2.12.2026 standardmässig nur von Hand (umschaltbar auf alle 3 Stunden von 7 bis 22 Uhr unter Einstellungen → «Recherche-Task», siehe «Neuerungen»), recherchiert Einträge der Warteschlange. Seine ID steht in den Einstellungen unter «Recherche-Task». Sein Text kennt seit 29.11.2026 die Animationen und hat seit Prüfung 5 strengere Sicherheitsregeln (nur lessons, queue, queueText, progress schreiben; keine anderen Werkzeuge; keine Daten an fremde Adressen). Seit 30.11.2026 kennt er auch die Regel zu umbenannten Produktnamen, die Merksätze der Demos und sucht pro recherchierter Lektion ein passendes YouTube-Video (Feld «watch»).

## Zwei Modi

| Modus | Was er tut |
|---|---|
| Entdecken (Standard) | Frei von Thema zu Thema, ohne Bewertung. Karteikarten zum Durchblättern. Keine Lernhilfen. |
| Lernen | Karteikarten kommen nach 1, 3, 7, 14 und 30 Tagen wieder («Gewusst» / «Nochmals»). Die Wandtafel zeigt, was fällig ist. Der Lernbegleiter ist bei Fragen eingeschaltet. Dazu die neun Lernhilfen (siehe unten). |

Karteikarten (seit PR 135): Beim Durchblättern sind «Zurück» auf der ersten und «Weiter» auf der letzten Karte gesperrt. Beim Wiederholen sagt eine Zeile nach «Gewusst», wann die Karte wiederkommt. Wurde eine Bewertung nicht gespeichert, steht dort «Die Bewertung wurde nicht gespeichert. Die Karte bleibt fällig.» bis zum Ende der Runde, und die Runde endet mit dieser Meldung statt mit «Für heute ist alles wiederholt.» (seit 15.12.2026; auch gemischte Wiederholung und Selbsttest). In der Fünf-Minuten-Runde bringt «Nochmals» die Karte in derselben Runde wieder.

Fünf-Minuten-Runde (seit PR 148): Während einer Aufgabe beendet «Runde beenden» (rechts) oder Escape die Runde. Der Abschluss zeigt Zeit und Stand («Beendet nach 1:42 · 2 von 6 erledigt»); Bewertetes ist gespeichert, der Rest bleibt fällig.

**Kinder** (seit 8.12.2026, Prototyp): erscheint als weiterer Schalter, sobald «Kinder-Modus» in den Einstellungen unter «Lernen → Weitere Modi» eingeschaltet ist. Dort wählst du die Altersgruppe 6–8, 9–12 oder 12–18, die Anpassungen «Kurze Schritte», «Lesehilfe» und «Ruhig und vorhersehbar» und die Freigabe «Pico darf auch die übrigen Lektionen verwenden» (Standard aus).
- **Ansicht:** «Pico» (12–18: «Ehrlicher Spiegel»). Solange «Kinder» gewählt ist, beginnt die App dort; die Adresse `#kinder` wählt den Modus. Schaltest du den Kinder-Modus aus, während er gewählt ist, gilt wieder «Entdecken».
- **Startseite** (seit 25.12.2026): Pico mit Landschaft (12–18 und «Ruhig und vorhersehbar» ohne), darunter die Knöpfe «Pico fragt» (Fragen des Tages), «Quiz», «Karten», «Selber legen» (nur bei Themen mit einer Reihenfolge) und «Ansehen». «Picos Wand» zeigt je Thema ein Bild; Antippen wählt das Thema. «Zurück» führt zum Start. Quiz, Karten und Selber legen sind freies Üben: Antworten werden nicht gespeichert, Picos Fragen des Tages bleiben gleich viele.
- **Lektionen für Kinder:** Eine Lektion, die entsteht, solange «Kinder» gewählt ist, wird in einfacher Sprache für die Altersgruppe geschrieben, zuerst als Schnellversion ohne Website oder PDF; Vorwissen und Interessen der Erwachsenen gehen nicht mit. «Gründlich recherchieren» (seit 13.12.2026) fragt zuerst nach, recherchiert dann nur bei Wissenschaft, Hochschulen, Museen, Behörden und Herstellern (keine Videos, Foren, Nachrichten) und schreibt die Lektion für die Altersgruppe neu; danach zeigt der Kasten «Für Kinder recherchiert» die Quellen, mit «Frühere Fassung zurückholen». Umstrittene Themen (Politik, Krieg) erst ab 12 Jahren. Mit Eltern-Sperre ist der Knopf weg; bei einer Lektion für Kinder aus eigener Unterlage gibt es ihn nicht (seit 15.12.2026). Pico fragt nur solche Lektionen, ausser die Freigabe ist an.
- **Pro Tag** 3 (6–8), 5 (9–12) oder 7 (12–18) Fragen, mit «Kurze Schritte» 2, 3 oder 5; danach «Heute geschafft». 6–8: drei Antworten zur Auswahl. 9–12: in eigenen Worten erklären (freiwillig), mit der Lektion vergleichen; bei der 2. und 5. Frage rät Pico falsch, wenn es einen naheliegenden Tipp gibt; nach «Stimmt nicht» antwortet das Kind selbst und vergleicht. Neue Fragen kommen nur aus gesehenen Schritten, sonst steht «Lektion weiter ansehen» da. 12–18: Sicherheit schätzen, am Ende «so oft gesagt, so oft richtig» je Stufe.
- **Weiterlernen** (seit 24.12.2026): Nach den Fragen des Tages bietet Pico die angefangene Lektion, bis zu vier Folgethemen und «Etwas ganz anderes» an. Ein Tippen erstellt die neue Kinder-Lektion; sobald der erste Schritt da ist, öffnet «Schritt 1 ansehen» sie (seit 25.12.2026). Bis dahin steht eine Ratefrage der KI da, mit Auflösung; ohne Ratefrage öffnet sie sich von selbst, ausser das Kind macht gerade etwas anderes. Ist die ganze Lektion fertig, sagt das auch die Sprechblase (seit PR 320). Ohne Grenze am Tag; mit Eltern-Sperre nur die angefangene Lektion.
- **Lesehilfe** liest Frage, Lösung und Rückmeldung vor; bei «Ruhig und vorhersehbar» kommt kein Ton ohne Knopfdruck, auch mit Lesehilfe.
- **Grenzen:** Der Kinder-Modus ist kein abgeschlossener Bereich; Einstellungen und die übrige App bleiben erreichbar, Kinder bis 12 nicht allein lassen. Die Tafel im Kinder-Modus zeigt nur Lektionen, die im Kinder-Modus entstanden sind (zu Beginn leer); deine Lektionen bleiben unverändert und erscheinen in «Entdecken» und «Lernen». Einzelheiten und Belege: `docs/Kinder-Modus.md`.
- **Ruhig, wörtlich, vorhersehbar** (seit 24.12.2026): «Ruhig und vorhersehbar» schreibt auch neue Lektionen wörtlich, zeigt Karten ohne Drehung und den Ablauf zum Abhaken und nennt nach jeder Antwort den Tag, an dem die Frage frühestens wiederkommt. «Das mag das Kind» (höchstens zwei aus einer Liste) gibt neuen Lektionen passende Beispiele. Im Spiegel (12–18) steht bei jeder Sicherheitsstufe, was sie heisst.
- **Eltern-Sperre** (seit 9.12.2026, nur 6–8 und 9–12): Einstellungen → Lernen → «Weitere Modi» → «Kinder-Modus mit PIN sperren», PIN mit 4 Ziffern zweimal eingeben. Gesperrt zeigt die Kopfzeile nur Logo, «Pico» und «Für Eltern»; alles andere ist weg, Lektionen für Kinder gehen nur mit Wiedergabe und Blättern. «Für Eltern» fragt die PIN (nach 5 falschen Versuchen 1 Minute Pause, danach doppelt). «PIN vergessen?»: 30 Sekunden warten, den Satz abtippen, neue PIN. Entsperrt: Lernstand des Kindes, «Kinder-Lektion erstellen», «Zur App für Erwachsene», «PIN ändern», «Lernstand des Kindes löschen», «Zurück zu Pico»; nach 5 Minuten ohne Eingabe wieder gesperrt. Ausschalten in den Einstellungen nur mit der PIN. Die Sperre gilt nur in dieser App und ersetzt keine Aufsicht. Seit der Prüfung der Sperre (9.12.2026): Lassen sich die Einstellungen beim Start nicht laden und galt auf dem Gerät die Sperre, erscheint «Die Einstellungen konnten nicht geladen werden.» mit «Noch einmal versuchen»; ein Fehlversuch zählt schon vor der Prüfung der PIN; eine Sicherung von vor dem getrennten Lernstand bringt Picos Stand in den Lernstand «Kind» zurück. Mit eingerichteter Sperre beginnt jeder Start der App wieder im Kinder-Modus und gesperrt, auch nach «Zur App für Erwachsene».
- **Lernstand des Kindes** (seit 9.12.2026): «Eigener Lernstand (empfohlen)» hält getrennt, was das Kind bei Pico lernt; «Gemeinsam mit meinen Karteikarten» teilt den Stand wie früher. Bestehende Stände der Lektionen für Kinder werden einmal übernommen.

Umschalten: oben rechts in der Kopfzeile, in jeder Ansicht, oder in den Einstellungen unter «Lernen». Ein Wechsel gilt sofort, auch bei offener Lektion; ein laufender Selbsttest beginnt dabei neu.

## Kopfzeile

- Links das Logo der App (Holzrahmen, grüne Tafel, «W» in Kreide) und der Titel. Dasselbe Logo ist als Seitensymbol hinterlegt und steht im Dock der Mac-App. Das Symbol im Browser-Tab von claude.ai kann die App nicht ersetzen.
- Rechts neben dem Umschalter der Modi: Symbol-Knopf **«Ganzer Bildschirm»** (Browser-Vollbild, gilt in jeder Ansicht). Er fehlt, wenn das Fenster kein Browser-Vollbild erlaubt.
- **Cmd+K / Ctrl+K** (seit PR 166 auch mit Aktionen wie «Vergleichen mit …», «Gesamtbild zeigen», «Modus Lernen» und zuletzt «Neue Lektion zu «…»», das nur einträgt): Auf der Wandtafel springt es ins Suchfeld. In den anderen Ansichten öffnet es das schwebende Suchfenster (Pfeiltasten wählen, Enter öffnet, Escape schliesst; solange es offen ist, gehören alle Tasten ihm). Auf dem Mac bleibt Ctrl+K in Textfeldern beim System. Einen Knopf «Suchen» gibt es seit 30.11.2026 nicht mehr.
- **Info-Knopf «i»** (rechts vom Umschalter Entdecken/Lernen): blendet über der Ansicht die Anleitung «So funktioniert die App» ein, seit 30.11.2026 in sechs Abschnitten zum Aufklappen: Lektion erstellen, In der Lektion, Wandtafel, Entdecken und Lernen, Einstellungen und Sicherung, Tastenkürzel. Nochmals drücken oder «Verstanden» schliesst. Von selbst erscheint der Kasten nie.
- **Handy (bis 600 px, seit PR 216):** oben nur «Lernstudio», Entdecken/Lernen und das Menü «…» (Anleitung, Ganzer Bildschirm; Escape schliesst). Die Reiter stehen als Leiste am unteren Rand; Karteikarten zeigt die Zahl fälliger Karten.
- **Schrift auf dem Handy (seit PR 322):** In Hell, Dunkel, Schiefertafel und fleXunite sind Lektionsbild und Tafel bis 600 px breiter als der Bildschirm gezeichnet, damit die Schrift mindestens 12 px gross ist; seitlich schieben wie bisher.
- **Spickzettel auf dem Handy (seit PR 327):** Das Tafelbild steht bis 600 px in lesbarer Grösse in einem eigenen Rahmen: mit dem Finger seitlich schieben, mit der Tastatur Tab und dann ← →. Der Ausdruck bleibt gleich.
- Darunter können schliessbare Hinweise stehen (z. B. das Ergebnis eines Einlesens, wenn du die Einstellungen inzwischen verlassen hast).

## Ansichten

| Ansicht | Inhalt |
|---|---|
| Wandtafel | Kopfbereich mit Suche, Werkzeugen und Eingabe für ein neues Thema (siehe unten). Zeile «Heute» mit Weiterlernen, fälligen Karten (Modus Lernen) und Sicherungs-Hinweis. Karte mit Fortschrittsbalken; «Liste» (siehe unten). Der Sicherungs-Hinweis zählt Kalendertage; «Jetzt sichern» lädt die Datei gleich herunter (PR 294). Ohne Lektionen: drei Beispiele zum Anklicken. Darunter Lernpfade, «Letzte 7 Tage», Merkliste, Tipps (siehe «Wandtafel: unterer Teil»), Warteschlange mit «Jetzt abarbeiten» |
| Lektion | Knapper Kopf, Tafel, Bedienleiste, Reiter (siehe unten); darunter im Stil der Wandtafel (seit 30.11.2026): Begriffe als Kasten mit Anzahl und Zeilen, «Wie weiter?» als Tippkarten mit «Lektion erstellen» bzw. «Öffnen» (wenn es die Lektion schon gibt), «Wird erwähnt in:» als kompakte Zeile, «Bild als neuen Schritt hinzufügen» zugeklappt, «Lektion löschen» zuunterst |
| Karteikarten | Reiter «Fällig · Alle Karten · Schwierig · Zeig mir, wo» (seit PR 213). «Zeig mir, wo»: Die gesuchte Stelle ist deutlich markiert und blinkt (seit PR 220; in den ruhigen Modi ohne Blinken), seit PR 222 mit dunkler Aussenlinie, damit sie auch auf hellen Bildern sichtbar ist. Modus Entdecken: durchblättern mit ‹ Umdrehen ›. Modus Lernen: fällige Karten wiederholen mit «Nochmals» (N) und «Gewusst» (G, darunter der nächste Termin); schwierige Karten im eigenen Reiter (zieht nach jeder Bewertung nach). «Karten bearbeiten» und «Neue Karte» in der Fusszeile |
| Einstellungen | Seit PR 214 (7.12.2026): links die sieben Abschnitte mit Suchfeld, rechts eine Spalte in dieser Reihenfolge: Aussehen (Design als Farbmuster, Textgrösse, Kopfbereich, Sprache, Ruhige Darstellung, Animationen einzeln), Lernen (Modus, Version, Lernhilfen), Neue Lektionen (ohne «Schnell/Gründlich», das steht seit 8.12.2026 unter «Recherche-Task»), Stimme und Wiedergabe, Recherche-Task, Quellen der Recherche, Daten und Technik. Zeilen «Name links, Wert rechts», Schalter statt Häkchen, Umschalter für wenige Werte. Auf dem Handy eine Übersicht; ein Tipp öffnet einen Abschnitt, «‹ Einstellungen» führt zurück. Jede Änderung wird sofort gespeichert. Was vom Standard abweicht, trägt einen Strich und «Geändert (Standard: …) Zurücksetzen» (PR 294) |

### Wandtafel: Kopfbereich

Umschalten unter Einstellungen → «Aussehen» → «Kopfbereich der Wandtafel».

| Fassung | Aufbau |
|---|---|
| **Kompakt (Standard)** | Zuoberst eine Zeile (seit der Werkzeugleiste, 7.12.2026): Suchfeld (seit PR 273 auch Einstieg für ein neues Thema: beim Tippen erste Zeile «+ Neue Lektion zu …», im leeren Feld die Einstiege Thema, Bilder, Website, Text, PDF; seit PR 277 tritt die Eingabe mit Etikett «Neue Lektion ✕» an die Stelle der Suche), Umschalter «Tafel · Liste · Poster», Zoom-Gruppe (−, Prozent, +, «Ganze Tafel»), Symbolknöpfe «Tafel aufräumen» und «Weg zeigen» (Name als Tooltip). Unter 900 px stehen die Werkzeuge in einer zweiten Zeile; auf dem Handy ist «Neue Lektion» ein goldener Plus-Knopf, der Umschalter zeigt nur Symbole und «Tafel aufräumen»/«Weg zeigen» stehen im Menü «…». Auf Handys bis 380 px rücken die Gruppen zusammen, bis 359 px stehen sie in zwei Zeilen (oben die Ansicht, unten Zoom und «…»); das Menü «…» schliesst auch bei Tippen daneben (seit PR 222). «Neue Lektion» klappt die Eingabe auf und zu. «Weiterlernen» ist eine schmale Zeile darunter. Ohne Lektionen ist die Eingabe offen – auch nachdem die letzte Lektion gelöscht wurde |
| Ausführlich | Die Eingabe ist immer sichtbar, darunter die Zeile mit den Werkzeugen. «Weiterlernen» steht rechts neben den Quellen |

Die Eingabe für ein neues Thema ist in beiden Fassungen gleich:

- Eine Zeile: auf breiten Fenstern links der gefüllte Knopf «Lektion erstellen», dann das Themenfeld, rechts die Länge. Auf schmalen Fenstern untereinander: Feld, Länge, Knopf. Die Tabulator-Reihenfolge ist überall Feld, Länge, Knopf.
- Darunter, mit etwas Abstand, «Oder aus:» mit der Auswahl Bildern, Website, Text, PDF. Ein Klick zeigt das Feld; ein Feld mit Inhalt bleibt sichtbar, und ein Hinweis sagt, warum es sich nicht schliessen lässt.
- Eine Website-Adresse allein im Themenfeld gilt als Website (wie im Feld «Website»).
- Nur eine Quelle auf einmal: Bilder, Website, Text und PDF lassen sich nicht mischen; die App sagt das, statt eine Quelle still zu übergehen.
- Gibt es zum Thema schon eine Lektion, fragt die App: «Vorhandene öffnen» oder «Trotzdem neu erzeugen».
- Text aus einem PDF oder aus dem Textfeld ist auf 240'000 Zeichen begrenzt (rund 120 Seiten).
- **PDF:** Die PDF-Bibliothek (pdf.js 3.11.174) liegt seit 3.12.2026 als eigene Datei in `vendor/pdfjs/` und wird mit Prüfsumme geladen, ohne fremden Host (PR 98). Lädt sie nicht, sagt die Meldung «Die PDF-Bibliothek konnte nicht geladen werden. Lade die Seite neu und versuch es nochmals.».

### Wandtafel: Suchfeld

- **Seit 30.11.2026:** Im Inhalt zählt ein Treffer nur am Wortanfang («az» findet «Azure», nicht «Kapazität»), ab 5 Zeichen auch mitten im Wort. Der Inhalt wird erst ab 3 Zeichen durchsucht; Titel gelten ab dem ersten (ebenfalls am Wortanfang). Vorschläge: Titel zuerst, darunter unter «Im Inhalt» höchstens drei gedämpft, die Fundstelle markiert – auch in der Schnellsuche (Cmd+K). Die Liste unter der Karte ist zugeklappt («Im Inhalt gefunden: n Lektionen»).

- Beim Tippen erscheint unter dem Feld eine Liste mit Vorschlägen: zuerst Lektionen mit dem Begriff im Titel, dann Treffer im Inhalt (mit Ort, z. B. «Schritt 3»). Höchstens acht.
- Pfeiltasten wählen, Enter öffnet die gewählte Lektion (bei einem Treffer im Inhalt beim passenden Schritt), Escape schliesst die Liste und lässt den Text stehen.
- Wie bisher hebt die Suche die Treffer auf der Karte hervor und listet darunter alle Treffer im Inhalt.

### Wandtafel: Karte und «Liste»

Die Knöpfe im Umschalter heissen seit der Werkzeugleiste (7.12.2026) «Tafel», «Liste» und «Poster» (früher «Als Liste», «Als Poster»).

- Wird die Karte neu gezeichnet, bleibt der Tastaturfokus auf derselben Lektion.
- Standard der Liste ist die Sortierung **«Nach Thema»**: Hauptthema, darunter eingerückt die Unterthemen, beliebig tief. Die Zuordnung ist dieselbe wie auf der Karte. Eine vor dieser Neuerung gespeicherte Sortierung gilt nicht mehr; eine danach gewählte bleibt.
- Themen mit Unterthemen lassen sich auf- und zuklappen. Das bleibt, solange das Fenster offen ist.
- Pro Zeile (Mockup A, seit 30.11.2026): Titel ohne Unterstreichung, Zahl der Unterthemen als Abzeichen, im Modus Lernen fällige Karten als hervorgehobenes Abzeichen, rechts Fortschrittsbalken und «2 / 5» (Vorleser hören «2 / 5 gesehen»). Fertige Lektionen tragen ein Häkchen. Feine gestrichelte Führungslinie für Unterthemen; der Papierkorb erscheint beim Darüberfahren oder mit der Tastatur (auf Touch-Geräten immer).
- Ein Thema, das schon anderswo hängt, steht an weiteren Stellen nur als markierter Verweis: «↪ Titel – steht schon unter: Elternthema».
- **Kreise:** Verbinden sich Lektionen im Kreis, wird der Kreis an einer Stelle aufgetrennt. Führt von ausserhalb eine Verbindung in den Kreis, wird dort getrennt: Der Kreis hängt dann unter jenem Thema statt als eigenes Hauptthema zu erscheinen.
- Die flachen Sortierungen Titel, «Zuletzt gelernt» und Fortschritt bleiben wählbar.
- Der Umschalter «Tafel · Liste · Poster» zeigt immer, welche Ansicht gilt; das Poster ist die dritte Ansicht (Tafel und Liste weichen ihm, «Tafel» oder «Liste» schliesst es). Alle Knöpfe bleiben beim Umschalten genau am gleichen Ort (seit PR 197, gemessen in allen Designs). Die Suche gilt auch in der Liste und hebt passende Lektionen hervor (seit PR 198). In der Liste steht die Sortierung im Platz des Zooms; Zoom und «Tafel aufräumen» sind dort unsichtbar, behalten aber ihren Platz.
- **«Poster» (seit PR 173, früher «Als Poster»):** Alle Kästen eines Themas (mit Unterthemen) auf einem Bild, gleiche zusammengefasst, Begriffe ohne Lektion gestrichelt. Klick öffnet die Lektion beim Schritt, gestrichelt legt eine an. −/+ für die Grösse, «Als Bild herunterladen», Escape schliesst. Poster öffnen beendet den Löschmodus und schliesst die Rückfrage «Tafel aufräumen» (seit PR 222).
- **«Tafel aufräumen»** ordnet Bäume neu an, Kinder unter den Eltern. Seit 30.11.2026 stehen verwandte Hauptthemen nebeneinander statt alphabetisch: verwandt sind Themen mit gemeinsamen Wörtern in Titel, Begriffen und Tipps oder mit einer Verbindung zwischen den Bäumen. Ohne Claude-Aufruf, bei gleichen Lektionen immer dieselbe Anordnung.
- Auf schmalen Fenstern behält die Karte eine lesbare Mindestgrösse und lässt sich im Rahmen verschieben.

- **Fragebogen «Was du schon kannst» (seit 6.12.2026):** Einladung in der Zeile «Heute» mit «Fragebogen starten», «Später» (bis zum nächsten Start) und «Nicht mehr fragen». Fünf Fragen (Rolle, Gebiete, wie gut, Hobbies, Art der Erklärung), jede überspringbar; danach eine Zusammenfassung, die du ändern kannst: «In Einstellungen übernehmen», «Zum Bisherigen ergänzen» oder «Verwerfen». Gespeichert wird nur dort. Jederzeit über Einstellungen → Neue Lektionen → «Fragebogen ausfüllen».

### Wandtafel: unterer Teil (seit 30.11.2026, Mockup A; seit PR 216 als Karten)

Seit PR 216: Legende, «Aufräumen» und «Lektionen löschen» in einer Zeile; darunter Lernpfade, Letzte 7 Tage, «Für später gemerkt» (Chips mit ×) und Tipps als Karten in zwei Spalten (schmal eine). Seit PR 219 stehen die Karten ohne Lücken untereinander (zwei Spalten, jede Karte in der kürzeren; oben bündig). Seit PR 221 reicht die Tipps-Karte über beide Spalten, darin zwei Spalten Tipps. Ohne Tipps und ohne KI-Zugriff ist die Tipps-Karte verborgen (seit PR 222).

| Teil | Aufbau |
|---|---|
| Lernpfade | Ein Kasten. Kopfzeile: «n Pfade · m angefangen». Je Pfad eine Zeile: Name, Fortschrittsbalken, «d von n», rechts ein Knopf («Weiter: …», bei einem unberührten Pfad «Starten: …», sonst «Pfad abgeschlossen»). Der oberste offene Pfad ist hervorgehoben. Zuletzt benutzte Pfade stehen oben; ab vier Pfaden schaltet «Alle n zeigen» / «Weniger zeigen» um |
| Letzte 7 Tage | Offene Zahlenleiste: Lektionen geöffnet, abgeschlossen; im Modus Lernen zusätzlich Karten wiederholt und in 7 Tagen fällig («heute fällig» steht in «Heute»). Darunter die geöffneten Lektionen als Knöpfe (höchstens sechs) |
| Tipps | Karte über die ganze Breite, darin Zeilen in zwei Spalten (schmal eine): Thema, Begründung, «Lektion erstellen». «Neue Tipps» steht rechts in der Überschrift |

Nicht gezeigt werden Lernzeit, «Tage in Folge» und Wochenpunkte: Die App speichert je Lektion nur den letzten Besuch, keine Tagesaktivität. Das käme erst mit einer Aufzeichnung der Aktivität.

### Wandtafel: Lektionen löschen

**Eine einzelne Lektion direkt löschen (seit 30.11.2026, ohne Löschmodus):**

| Ort | Bedienung |
|---|---|
| Karte, Maus | Beim Überfahren erscheint oben links an der Lektion ein Papierkorb; ein Klick löscht |
| Karte, Tastatur | Lektion fokussieren, dann Entf oder Rücktaste (ohne Cmd, Ctrl oder Alt). Der Fokus geht danach zur nächsten Lektion |
| Karte, Touch oder Stift | Lektion lange drücken (gut eine halbe Sekunde): Der Papierkorb bleibt stehen, die Lektion öffnet dabei nicht |
| «Liste» | Papierkorb am Ende jeder Zeile |

Es gibt keine Rückfrage; unten im Fenster steht 10 Sekunden «Rückgängig» (siehe unten). Unterlektionen bleiben erhalten.

**Mehrere oder alle Lektionen (Löschmodus):**

- «Lektionen löschen» einschalten. Auf der Karte markiert ein Klick eine Lektion (nochmals: hebt auf); in der Liste hat jede Zeile ein Kästchen, auch ein Klick auf den Titel markiert.
- Darunter: «n Lektionen markiert», «n Lektionen löschen», «Auswahl aufheben». Die Auswahl gilt für Karte und Liste gemeinsam.
- «n Lektionen löschen» fragt einmal nach und nennt die Titel. Unterlektionen bleiben erhalten.
- In jeder Rückfrage steht «Abbrechen» vor «Endgültig löschen». Der zweite Klick eines Doppelklicks zählt in den ersten 0,7 Sekunden nicht – weder als Bestätigung noch als Abbruch.
- **Eine einzelne Lektion** («Lektion löschen» oder Papierkorb): ohne Rückfrage, 10 Sekunden «Rückgängig»; erst danach wird gelöscht. Solange der Fokus auf «Rückgängig» steht, läuft die Frist nicht ab (seit PR 146). Strg+Z oder Cmd+Z holt die zuletzt gelöschte Lektion zurück, ausser in einem Textfeld (seit PR 148). Fenster vorher geschlossen oder Sicherung eingelesen: die Lektion bleibt.
- **«Alle Lektionen löschen»** (nur im Löschmodus):
  1. Zuerst wird die Sicherung angeboten: «Sicherung herunterladen» oder «Ohne Sicherung fortfahren». Während die Sicherung läuft, ist das Überspringen gesperrt. Scheitert die Sicherung, geht es nicht weiter.
  2. Danach die Rückfrage «Alle n Lektionen endgültig löschen?» mit den Titeln (ab 13 gekürzt). Die Lektionen werden dafür neu gezählt. Fehlt eine Lektion in der Sicherungsdatei, steht eine auffällige Warnung darüber.
  3. Erst das Häkchen «Ja, alle n Lektionen löschen» gibt «Endgültig löschen» frei.
  4. «Abbrechen» stellt die Auswahl von vorher wieder her. Dasselbe gilt, wenn während der Rückfrage anderswo eine Lektion verschwindet.
- Während des Löschens gibt es keine Knöpfe. Scheitert es mittendrin, nennt die Meldung Zahl und Grund; der Rest bleibt markiert. Hängt das Löschen einer Lektion länger als 30 Sekunden, endet der Lauf mit einer Meldung; wird der Auftrag später doch fertig, zieht die Anzeige nach und eine Meldung sagt es.
- «Fertig» hebt die Auswahl auf, ebenso das Öffnen des Posters (seit PR 222). Im Löschmodus zeigt die Liste immer «Nach Thema».

## Lektion

- **Kopf (seit PR 216):** links «Thema · Lektion k von n · Schritt x von y» (nur bei mehreren Lektionen) und Titel, rechts «Wo bin ich?» und «Gründlich recherchieren». Darunter die Angaben-Zeile (Stand, Schritte ohne Abzweigungen wie der Schrittzähler, Abzeichen; im Vollbild verborgen) und die Reiter Inhalt · Quellen · In der Praxis. Quellen stehen als Zeilen mit Etiketten und einem Strich je Schritt. Auf dem Handy wird der Kopf beim Start der Wiedergabe einmal kürzer, «Details» öffnet ihn wieder (PR 294, abschaltbar unter «Stimme und Wiedergabe»).
- **Reiter «Üben» (seit PR 216):** Kacheln in drei Gruppen (Wissen prüfen, An der Tafel, Praxis) mit Dauer und Hinweis auf Claude. Klick öffnet die Übung, «Alle Übungen» führt zurück. Seit PR 217 mit Stand je Übung («3 von 4 · gestern», «gemacht · heute», «neu») und einer «Empfohlen»-Markierung; der Stand geht mit Sicherung und Abgleich. Seit PR 222: «Empfohlen» steht bei der ersten noch nie gemachten Kachel in sichtbarer Reihenfolge; nach einer neuen Fassung der Lektion zeigen alle Kacheln wieder «neu»; im Modus «Entdecken» wird der Selbsttest nicht empfohlen (dort wird nichts gespeichert). «heute/gestern/vor N Tagen» sind Kalendertage.
- **Kopf (bis PR 216, Variante B):** Abzeichen in einer Zeile: «Inhalt» (klappt das Inhaltsverzeichnis zu/auf, bleibt gespeichert), «Stand …», «n Schritte · ~m Min.» (klare Version), «Quelle: Website» (nur bei Website), «Quellen», «In der Praxis», «aktuelle Probleme» (orange) und gelb «Cloud-Thema: ändert sich oft» bzw. «Schnellversion: evtl. veraltet». «Recherchiert» bleibt oben rechts.
- **Inhaltsverzeichnis:** alle Schritte mit vollem Titel in drei Spalten (von oben nach unten), gesehene mit Häkchen, der aktuelle gelb; schmal eine Spalte.
- **Schritte:** Gesehene Schritte tragen ein Häkchen.
- **Bedienleiste (Player-Leiste, seit 7.12.2026):** oben «Schritt 1 / 5 · 2 gesehen» und «Satz 3 / 4», darunter der Satzregler und ein Strich je Schritt (gesehen golden, laufender hervorgehoben; Klick springt hin; bei bis zu 8 Schritten und breitem Fenster mit Kurznamen). Darunter links «Anders erklären», in der Mitte ⏮ ▶ ⏭ mit rundem Play-Knopf (der einzige farbige), rechts «Hören», Stumm, Merken und Vollbild als Symbole ohne Rahmen (Name im Tooltip) und das Menü ⋯ («Mehr»). Im Menü ⋯ oben «Schritt wiederholen» und «Markierungen bearbeiten». Die Leiste bleibt beim Scrollen am unteren Fensterrand (auf Fenstern unter 520 px Höhe nicht); der Tastaturfokus rückt nie hinter sie. Auf Handys bis 339 px sind die Knöpfe 40 × 44 px; mit «Hören» steht die rechte Gruppe bis 420 px in einer zweiten Zeile (seit PR 222).
  - **Schmale Fenster (bis 600 px):** «Anders erklären» als Glühbirne, Merken und Vollbild wandern ins Menü ⋯ (zurück beim Breiterwerden), keine Kurznamen an den Strichen. «Schritt 1 / 5 · 2 gesehen» ist dort nur im Vollbild sichtbar; sonst steht die Angabe in der Schrittleiste darüber.
  - **Satzregler:** Spulen im selben Schritt und «Schritt wiederholen» lassen den offenen Reiter und «Mehr zu …» stehen. Mit den Pfeiltasten startet erst nach kurzer Ruhe eine Lesung (schont das Kontingent der Claude-Stimme). Vorleseprogramme hören «Satz 2 von 4».
  - **Menü «Mehr»:** liegt bis 760 px Breite über die ganze Breite.
- **Pause und Wiedergabe:** «Wiedergabe» macht dort weiter, wo pausiert wurde. Nach einer Pause von mehreren Minuten beendet Claude die Lesung; dann beginnt der angehaltene Satz von vorn (die Claude-Stimme kann nicht mitten in einen Satz springen), nicht der ganze Schritt. Pause während der Ablauf-Animation am Schrittende startet den Schritt nicht neu.
- **Pause im Ablauf (seit PR 135):** Pause während des wandernden Punkts am Schrittende hält ihn an der nächsten Station an; «Wiedergabe» setzt ihn fort.
- **«Vollbild»:** zeigt nur Tafel, Text und Bedienung und schaltet zusätzlich das Browser-Vollbild ein, wenn das Fenster es erlaubt. «Vollbild beenden» (oder Escape, wenn die App Escape bekommt) beendet beides. War das Browser-Vollbild schon über die Kopfzeile an, bleibt es beim Beenden an.
- **Escape beendet im Browser immer das Vollbild.** Chrome und andere Browser fangen Escape im Browser-Vollbild selbst ab, auch wenn gerade die Schnellsuche, das Menü «Mehr», die Anleitung oder ein Dialog offen ist. Wo der Browser es erlaubt, sperrt die App Escape nach dem Eintritt: Escape schliesst dann zuerst, was offen ist; ein kurzes Escape, das nichts anderes schliesst, beendet das Vollbild (Entscheid Guy, PR 157), gehaltenes Escape ebenso. Endet das Browser-Vollbild trotzdem von aussen, bleibt die Vollbild-Ansicht der Lektion stehen, und was offen war (Schnellsuche, Menü «Mehr», Anleitung, Vorschlagsliste, Begriffs-Dialog) schliesst (nicht bei einem Wechsel des Fensters oder Tabs, nicht bei F11 und nicht, wenn claude.ai es während der Claude-Stimme beendet). In der Einbettung in claude.ai erlaubt der Browser die Sperre nicht. Dort beendet claude.ai das Browser-Vollbild auch, während die Claude-Stimme spricht; die App zeigt dann (nur wenn die Claude-Stimme gerade spricht) einmal je Sitzung oben in der Lektion den Hinweis auf das Vollbild des Browsers selbst (Windows: F11, macOS: Ctrl+Cmd+F), das bleibt. Auch ein Neuladen (jede neue Version, «App aktualisieren») beendet das Browser-Vollbild. Einstellungen → «In diesem Fenster» zeigt den Auslöser («Browser-Vollbild von aussen beendet (Taste …)», «… durch Neuladen beendet», «Escape-Sperre nicht möglich»).
- **Tastenkürzel** (nur in der Lektion, nicht in Feldern, Reitern, offenen Menüs und auf der Tafel): Leertaste Wiedergabe/Pause, ← → Schritt zurück/weiter, R Schritt wiederholen, 1–9 zu diesem Schritt (Nummer wie im Inhalt; Abzweigungen wie «2a» zählen nicht mit), F Vollbild, ? Info-Kasten mit dieser Liste. Eine gehaltene Taste zählt bei R, F, ? und Ziffern nur einmal.
- **Wischen:** Auf Touch-Geräten blättert ein Wisch nach links oder rechts über den Text unter der Tafel zum nächsten oder vorherigen Schritt. Nicht, wenn dabei Text markiert wurde oder der Wisch auf einem Knopf oder Begriff beginnt.
- **«Gründlich recherchieren»** (bei recherchierten Lektionen «Aktualisieren») steht seit 30.11.2026 als hervorgehobener Knopf in der Kopfzeile der Lektion, nicht mehr im Menü «Mehr». Bei Lektionen mit eigenen Bildern oder eigenen Abzweigungen fehlt er (der Task ersetzt die ganze Lektion; seit Prüfung 16 auch bei Abzweigungen). Ausnahme: eigene Unterlagen, dort ersetzt die Prüfung nichts (siehe «Eigene Unterlage mit der Recherche prüfen»). Er behält die Sprache der Lektion, ebenso «Neu erzeugen». Wartet eine Recherche, lässt sich keine Antwort als Abzweigung anhängen; sie lässt sich als Notiz speichern.
- **Grund einer Neufassung (seit 4.12.2026, PR 135):** Hat die Änderungsprüfung die Lektion neu geschrieben, steht im Kopf «Neu geschrieben am … · N Gründe» (aufklappbar): je Grund die bisherige Aussage, was die Quelle heute sagt, und ein Link. Nicht vorgelesen. **«Trotzdem neu schreiben»** bleibt sichtbar, solange im Kopf «geprüft am …, unverändert» steht, auch an späteren Tagen.
- **Menü «Mehr»:** Stimme, Sprechtempo, «Ablauf abspielen», «Gesamtbild zeigen», «Nur Probleme und Praxis prüfen» (nicht bei «nicht belegten» Lektionen: dort hilft «Gründlich recherchieren»), «Neu erzeugen», «Am Stück anhören», «Spickzettel», «Teilen» (Lektion als eigenständige HTML-Datei, z. B. als Mail-Anhang; läuft ohne App), Karteikarten. Nach einer Aktion bleibt der Fokus beim Menü.
- **Reiter unter der Tafel:**

| Reiter | Inhalt | Wählbar |
|---|---|---|
| Erklärung | Gesprochener Text, nummeriert; der aktuelle Satz ist hinterlegt | Immer |
| Befehle | Befehle des Schritts mit «Kopieren» | Wenn der Schritt Befehle hat |
| Ausprobieren | Demo des Schritts | Wenn der Schritt eine Demo hat |
| Fragen und Notizen | Fragefeld, Lernbegleiter, Antwort, «Meine Notizen» | Immer |
| Üben (immer so benannt) | Fragen aus den Karteikarten; im Modus Lernen zusätzlich «Fehlersuche üben», «Erklär es selbst» und «Multiple Choice» | Wenn die Lektion Karten oder Lernhilfen hat |

Seit 7.12.2026 (Variante A «Ruhige Lesespalte»): Die Reiter sind ein Schalter; leere Reiter sind blass und stehen hinten. «Fragen und Notizen» zeigt die Zahl der Notizen. **«Als Nächstes»** steht als Knopf rechts neben den Reitern (Handy: darunter) und geht per Klick zum nächsten Schritt; im letzten Schritt ist er gesperrt. Auf dem Handy rollen die Reiter seitlich.

Trifft eine Antwort ein, während du in einem anderen Reiter tippst oder übst, bleibt der Reiter stehen: ein Punkt am Reiter «Fragen und Notizen» und eine Meldung zeigen die Antwort an (PR 167). Auf schmalen Bildschirmen rollen kleine Tafeln («Gesamtbild zeigen», «Tafel aufbauen», «Tafel erklären», «Weg zeigen») seitlich in ihrem Kasten.

  Bei einem neuen Schritt (auch per Klick auf den Schritt-Knopf) gilt wieder «Erklärung» – ausser du tippst gerade im offenen Reiter oder hast dort Fragen angefangen; dann bleibt er stehen. Ein Punkt am Reiter zeigt Inhalt an. Pfeiltasten, Pos1 und Ende wechseln den Reiter.
- Länge: Normal (5–8 Schritte), Nach Thema (5–16), Lang (10–16), Als Geschichte (5–8; eine Person geht durch das Thema, seit PR 166).
- **Denkfehler (seit PR 166):** Ein Schritt kann zuerst eine verbreitete falsche Vorstellung zeigen (Warnfarbe, «Viele denken: …») und dann umblenden; im Inhalt mit Abzeichen «Denkfehler». Nur bei neu erzeugten Lektionen.
- **Abschnitt gründlich recherchieren (9.12.2026, PR 238):** Bei einem eigenen Abschnitt (Abzweigung «6a») steht unter der Tafel ein Kasten mit dem Knopf «Diesen Abschnitt gründlich recherchieren». Daraus entsteht eine belegte Unterlektion (Recherche-Task, Thema der Lektion als Blickwinkel; Thema und Titel des Abschnitts gehen an die Websuche); der Abschnitt bleibt unverändert, danach steht «Belegte Unterlektion öffnen» da. Wartet der Auftrag, startet «Jetzt starten» den Task nochmals. Nicht bei Kinder-Lektionen, eigenen Unterlagen und Websites, nicht im Vollbild.
- **Ganze Lektion samt Abschnitten gründlich recherchieren (9.12.2026):** «Gründlich recherchieren» geht jetzt auch bei Lektionen mit eigenen Abschnitten. Ein Kasten fragt zuerst nach; die heutige Fassung wird gesichert, der Task recherchiert Hauptschritte und Abschnitte neu und hängt die Abschnitte wieder an den passenden Schritt (sonst ans Ende). Danach «Frühere Fassung zurückholen» oder «Neue Fassung behalten»; belegte Abschnitte tragen im Inhalt «belegt». Nicht bei eigenen Bildern.
- **Fragen genauer, ausführlicher, belegt (9.12.2026, PR 248):** Über der Antwort steht die Frage wörtlich, darunter «So verstanden: …» und bei mehrdeutigen Fragen bis zwei andere Lesarten als Knöpfe (ein Klick stellt die Lesart als neue Frage) sowie «Frage umformulieren» (Frage zurück ins Feld). Antworten kennen den Aufbau der Lektion und frühere Fragen; an der Tafel bis drei Schritte (2a, 2b, 2c), als Text 2 bis 7 Sätze. Im Kasten eines Abschnitts aus einer Frage steht «Deine Frage: …»; die Recherche beantwortet genau diese Frage und zeigt danach ein Urteil über die schnelle Antwort («Bestätigt», «Korrigiert», «Teilweise bestätigt», «Nicht geklärt»). Bei «Korrigiert»/«Teilweise» hängt «Korrektur in den Abschnitt übernehmen» den Satz einmal als letzten Satz an. Einstellungen → Recherche-Task → «Fragen in der Lektion»: «Nur schnelle Antwort» (kein Angebot zur Recherche), «… per Knopf» (Standard), «… automatisch» (Auftrag entsteht nach «Als Abzweigung anhängen», nur mit eingetragenem Task). Seit 11.12.2026 (PR 252) heisst das Urteil «Bestätigt» oder «Korrigiert» nur mit zwei unabhängigen Quellen; mit einer steht «Teilweise bestätigt (nur eine Quelle)» bzw. «Nicht geklärt (nur eine Quelle)».
- **Anders erklären (seit PR 169):** Knopf in der Bedienleiste: «Mit Vergleich», «Einfacher» oder «Technischer». Die neue Tafel erscheint als Entwurf: «Als Abzweigung anhängen» behält beide, «Zurück zum Original» verwirft.
- **Ablauf von Hand (seit PR 171, seit 7.12.2026 im Satzregler):** Bei Schritten mit Ablauf läuft der Satzregler der Player-Leiste nach den Sätzen weiter durch die Stationen («Ablauf 1 / 3»): den Punkt selbst von Station zu Station ziehen, ohne Bewegung (auch in der ruhigen Darstellung), die Wiedergabe hält dabei an; Vorleseprogramme hören «Station 2 von 3: …». Der frühere eigene Regler mit ◀ ▶ unter der Tafel ist weg.
- **Selbst zeichnen (seit PR 171):** Menü «Mehr» → «Zeichnen»: Stift, Pfeil, Notiz, Radierer, «Letzten rückgängig», «Alles löschen», «Meine Striche zeigen», «Fertig» (oder Escape). Bleibt je Schritt gespeichert und geht in die Sicherung.
- **Sprachbefehle (seit PR 176):** Einschalten unter Einstellungen → «Stimme und Wiedergabe». Dann Mikrofon-Knopf «Hören» rechts in der Player-Leiste (Taste H): «weiter», «zurück», «nochmal», «stopp», «los», «langsamer», «schneller», «anders erklären», «einfacher», «merken», «stumm», «Ton an», «noch einmal», «mach weiter», «Was ist …?». Nur wo das Diktat geht (Chrome, Claude-Desktop). Seit PR 182: kein Neustart von selbst (nach einem Ende ist der Knopf aus, eine Meldung sagt warum); mit der Claude-Stimme hält das Vorlesen an, solange «Hören» an ist (die Plattform erlaubt nicht beides; freihändig geht es mit der eingebauten Stimme, Entscheid Guy 6.12.2026); «Mikrofon» am Fragefeld übernimmt von «Hören».
- **Hineinzoomen (seit PR 173):** Doppelklick auf einen Kasten (oder «Mehr zu …» → «Hineinschauen») zeigt sein Inneres auf einer neuen Tafel; dort geht es tiefer. «Herauszoomen» oder Escape zurück, «Als Abzweigung anhängen» behält sie.
- **Regler-Spielwiese (seit PR 173):** Menü «Mehr» → «Regler-Spielwiese»: Claude schreibt einmal Regler und Formeln, danach rechnet die App ohne weiteren Aufruf. Im Reiter «Ausprobieren».
- **«Wo bin ich?» (seit PR 173, Knopf seit PR 178 in der Kopfzeile, als Liste seit PR 187):** Abzeichen «Wo bin ich?» neben «Keine veraltete Stelle gefunden» klappt oben rechts an der Tafel eine kurze Liste auf und zu (anfangs zu, die Wahl bleibt gemerkt): Weg im Thema (Hauptthema › Lektion), «Lektion k von n im Thema · Schritt x von y», **Auf dieser Tafel** (die Kästen des Schritts mit vollem Namen), **Hängt damit zusammen** (bis zu drei Begriffe, die ein Pfeil auf irgendeiner Tafel des Themas mit diesem Schritt verbindet; Klick springt zum Schritt oder öffnet die Lektion) und **Ganzes Thema als Poster** (öffnet auf der Wandtafel das Poster dieses Themas). Verdeckt die Liste oben rechts einen Kasten, steht sie unten rechts, sonst unter der Tafel. «×» oder Escape klappt zu.
- **Menü «Mehr» nach Nutzung (seit PR 171):** Häufig benutzte Kacheln stehen vorn, seit 30 Tagen unbenutzte unter «Seltener benutzt (N) anzeigen». Abschaltbar und zurücksetzbar in den Einstellungen.
- **Moment merken (seit PR 169):** «☆ Merken» oder Taste B merkt den laufenden Satz. Auf der Wandtafel unter «Meine Momente»: Klick öffnet die Lektion bei diesem Satz, «Entfernen», «Als Diashow abspielen».
- **Rückblick beim Wiederöffnen (seit PR 166):** Nach mindestens 3 Tagen Pause (Kalendertage, seit PR 222) zeigt eine angefangene Lektion über der Tafel «Letztes Mal (vor N Tagen)» mit «Weiter bei Schritt N», «Schritt N nochmals» und «Schliessen» (Escape). Abschaltbar unter Einstellungen → «Stimme und Wiedergabe».
- Themen anklicken: «Kurz erklären», «Als Lektion vertiefen» oder «Für später merken». «Schliessen» gibt den Fokus an den angeklickten Begriff zurück.

## Ausprobieren (seit 30.11.2026, Variante A)

- Demo mit einem Schalter: beide Zustände nebeneinander («Aus» / «Ein», die Ausgangslage markiert), der aktive hervorgehoben, Wirkung als ↑ / ↓. Vorleser hören die Folge weiterhin.
- Unter jeder Demo ein Merksatz («Merke: …»), sofern Claude ihn geschrieben hat (neue Lektionen).
- **«Echt ansehen»:** geprüfte Links aus der gründlichen Recherche (Video, Hersteller-Demo, Lab; «✓ aus der Recherche», mit Kanal und Jahr) und immer ein Link «Videos auf YouTube suchen» zu Lektion und Schritt. Links von Wikipedia, Reddit, Stack Overflow/Stack Exchange und Quora bleiben zum Anschauen, tragen aber «kein Beleg · nur zum Anschauen» statt des Häkchens (Prüfung 14, Entscheid Guy). Die Schnellversion speichert keine festen Links (Claude würde Adressen erfinden). Bei eigenen Unterlagen und bei Lektionen für Kinder keine YouTube-Suche (Kinder seit 15.12.2026).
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
- **Ablauf auf schmalen Fenstern (Prüfung 15):** Der Rahmen der Tafel folgt dem wandernden Punkt wie der Kreide (höchstens 40 px je Bild, kein Sprung). In der Pause steht die Kreide auch in ihrer Drehung still. Die Pause hält den Ablauf am Schrittende weiterhin nicht an (so gewollt; Entscheid offen, siehe Übergabe).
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
| Gemischte Wiederholung | Wandtafel, Zeile «Heute» | Ab zwei Lektionen mit fälligen Karten: alle fälligen Karten bunt gemischt |
| Vier Stufen beim Wiederholen (seit PR 268, Standard aus) | Karteikarten, gemischte Wiederholung | «Nochmals», «Schwer» (gleicher Abstand), «Gewusst», «Leicht» (zwei Fächer weiter); Tasten N, S, G, L. Nie im Modus «Kinder». «Nochmals» lässt lange gekonnte Karten (Fach 3–5) nur auf Fach 1 bzw. 2 fallen, auch mit zwei Knöpfen; am selben Tag wieder gewusst: bleibt im Rückfall-Fach (1 bzw. 2). Der Termin unter den Knöpfen gilt für «Gewusst». Lernstand «Kind»: wie bisher |
| Schwierige Karten | Karteikarten | Karten, die mindestens zweimal nicht gewusst wurden, mit Sprung zum passenden Schritt. Eigener Reiter «Schwierig» mit Zahl; er zieht nach jeder Bewertung nach und bleibt dabei gewählt |
| Tafel aus dem Kopf aufbauen | Lektion, Reiter «Üben» | Kästen in die richtige Reihenfolge setzen |
| Tafel erklären | Lektion, Reiter «Üben» | Du erklärst die Beziehungen, die Tafel zeigt, was fehlt |
| Störfall üben | Lektion, Reiter «Üben» | Eine Lage aus «In der Praxis», Schritt für Schritt prüfen. Ein Aufruf pro Lektion |
| Fünf-Minuten-Runde | Wandtafel, Zeile «Heute» | Karten, eine Tafel und ein Fall gemischt |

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
| Eigene Karten | Karteikarten → «Karten bearbeiten» | Eigene Karte schreiben, Karte der Lektion ändern oder ausblenden. Beim Bearbeiten mehrzeilige Felder (Zeilenumbrüche bleiben); Löschen braucht einen zweiten, eigenen Klick |
| Suche im Inhalt | Suchfeld auf der Wandtafel | Findet Text in Schritten, Befehlen, Begriffen, Karten, «In der Praxis» und Notizen |
| Wochenrückblick | Wandtafel → «Letzte 7 Tage» | Zahlen zu geöffneten und abgeschlossenen Lektionen, im Modus Lernen auch zu den Karten |

Notizen, eigene Karten, ausgeblendete Karten und die Auswahlfragen liegen in der Sammlung `extras`, getrennt von der Lektion.

## Neue Lektion: sofort starten (seit 30.11.2026)

Gilt für neue Lektionen aus der Eingabe der Wandtafel (Thema oder eingefügter Text). Ausnahme seit 6.12.2026 (PR 193): Steht in den Einstellungen «Neue Lektion zu einem Thema» auf «Gründlich», geht ein reines Thema als Auftrag an den Recherche-Task und die Lektion erscheint erst nach einigen Minuten; ohne eingetragenen Recherche-Task entsteht die Schnellversion, ebenso wenn der Task in diesem Fenster nicht startbar ist und auf «Nur von Hand» steht; beides mit einem Hinweis. Bilder, eigener Text und PDF entstehen wie bisher.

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

### Vertrauenslogik je Aussage (seit 24.12.2026)

Neu recherchierte Lektionen zeigen unter dem gesprochenen Text jedes Schritts «Aussagen in Schritt N» mit Stufe: belegt, eine Quelle, noch nicht erwiesen, in Prüfung (läuft keine Prüfung mehr: nicht geprüft), nicht belegt, dazu Grund und Belegstelle (aufklappbar). Nennt eine andere Quelle der Lektion etwas anderes, steht sie mit Wortlaut an der Aussage; herab stuft nur eine gleich gute oder bessere. «Belegt» erscheint erst nach der Gegenprüfung durch den Task «Wandtafel Gegenprüfung» (Einstellungen → Recherche-Task → Gegenprüfung: ID eintragen, «Jetzt prüfen»). Er startet nur mit «Jetzt prüfen» (seit 26.12.2026): in der Lektion unter «Aussagen» für diese Lektion, in den Einstellungen für höchstens 3 Lektionen je Klick. Bis dahin steht «nicht geprüft · wartet auf «Jetzt prüfen»». «Fehler melden» merkt nur vor. Kommt auf den Start keine Antwort, steht «Unklar, ob der Lauf gestartet ist. Ist in 45 Minuten nichts geprüft, versuch es nochmals.»; so lange meldet «Jetzt prüfen» für diese Lektion «läuft schon» (seit PR 320). War eine Quelle nicht lesbar, liest der nächste Klick nur die fehlenden Quellen. Die Quellenliste zeigt neutrale Balken (Glaubwürdigkeit der Quelle) und «N von M Aussagen belegt». Ältere Lektionen tragen «Nach alter Regel bewertet»; einzeln «Aktualisieren» recherchiert sie nach neuer Regel neu. Oben in der Lektion steht der Stand (PR 289): «Recherchiert · Gegenprüfung läuft», «Recherchiert · nicht gegengeprüft» (noch nicht gestartet, Schalter aus oder letzter Lauf ohne Ergebnis) «Recherchiert · N nicht belegt» (alles geprüft, aber N Aussagen sind nicht belegt; dieselbe Zahl wie im Kasten «Quellen») oder «Recherchiert» (alles geprüft, nichts davon «nicht belegt»). Der grüne Haken erscheint erst bei «Recherchiert» (PR 290); offene Lektionen tragen den Zusatz auch in der Liste, auf der Karte (Schild unter dem Punkt) und in der geteilten Datei. Das Ergebnis erscheint in der offenen Lektion ohne Neuladen, auch während der Wiedergabe; eine Meldung sagt, ob alle oder erst ein Teil der Aussagen geprüft sind.

**Neues Gerät (PR 309):** Auf jedem Gerät bestätigst du die Gegenprüfung einmal: Einstellungen → Gegenprüfung → «Bestätigen». Bis dahin startet sie dort nicht, und oben in der App steht ein Hinweis. Ein Gerät, das die Task-ID schon kennt, fragt nicht.

**Modus «Kinder» (PR 309):** Der Kasten «Aussagen» zeigt dort nur Aussage, Stufe und Name der Quelle, keine wörtlichen Stellen fremder Webseiten.

**Fehler melden (PR 303):** Bei jeder Aussage steht «Fehler melden». Wähle die Art des Fehlers und schreibe, wenn du willst, was du weisst. Dein Text geht nur an die Gegenprüfung und zählt nie als Beleg. Die Aussage gilt sofort als «gemeldet» und nicht mehr als belegt, Karten dazu pausieren, dein Lernstand bleibt. Die Gegenprüfung prüft genau diese Aussage neu, dazu Aussagen anderer Lektionen mit derselben Quelle. Bestätigt die Quelle sie, gilt die Aussage wieder und zeigt «gemeldet, an der Quelle bestätigt am …». «Meldung zurücknehmen» geht, solange kein Ergebnis da ist. Ist die Gegenprüfung ausgeschaltet, wirkt die Meldung auch, geprüft wird erst nach dem Einschalten. Alle Meldungen und ihr Ergebnis: Einstellungen → Recherche-Task → «Fehlerprotokoll». Lektionen nach alter Regel haben keine Aussagen und darum keinen Knopf; «Aktualisieren» recherchiert sie neu.

- «Gründlich recherchieren», «Nur Probleme und Praxis prüfen», Unterlage prüfen und ein neuer Auftrag aus Website oder PDF **starten den geplanten Task sofort** und geben diesem Auftrag Vorrang («Als Nächstes an der Reihe»). Ebenso «Jetzt starten» und der Klick auf «Wartet – …» in der Lektion.
- **Während «Jetzt abarbeiten» (seit PR 135):** Diese gezielten Starts starten keinen eigenen Lauf; der Auftrag bekommt Vorrang und kommt als Nächstes dran («Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon.»).
- **Ein Auftrag pro Lauf (seit 4.12.2026, PR 123):** Jeder Lauf des Tasks erledigt genau einen Auftrag: zuerst einen mit Vorrang (den jüngsten), sonst den ältesten. Andere wartende Aufträge bleiben liegen, bis du «Jetzt abarbeiten» drückst; bei «Automatisch» erledigt jeder geplante Lauf einen Auftrag.
- Der Task legt zuerst eine Belegliste an (Ziel: jede tragende Aussage mit zwei unabhängigen Quellen, zuerst Kern und Voraussetzungen) und recherchiert mit Richtwerten (seit PR 140: normal 8 Suchen und 10 Seiten, lang 12/15, Prüfen 2 Seiten je Produkt bzw. Suchbegriff, höchstens 12 Seiten und 8 Suchen). Er sucht weiter, bis zum Anderthalbfachen, wenn für eine Kernaussage, «Aktuelle Probleme» oder «In der Praxis» noch ein Beleg fehlt.
- **Schutz vor Propaganda (seit 6.12.2026, PR 188):** Die Recherche lässt Propaganda, Desinformation, Kampagnen und Werbung als Bericht weg. Unter «Quellen» zeigt eine Ampel je Schritt «belegt» (zwei unabhängige Quellen, seit 11.12.2026 ohne Ausnahme: auch Hersteller, Behörde und Wissenschaft zählen allein nur als eine Quelle; dieselbe Agenturmeldung, Pressemitteilung oder Studie auf mehreren Seiten zählt einmal; Politik und Zeitgeschehen recherchiert die App immer streng), «unsicher» (nur eine Quelle) oder «nicht belegt», vor jeder Quelle steht ein Punkt für die Glaubwürdigkeit, und «N Quellen ausgeschlossen» nennt, was die Recherche weggelassen hat und warum. Einstellungen → «Quellen der Recherche»: eigene Listen «Immer vertrauen» und «Nie verwenden», darunter die feste Sperrliste zum Nachlesen.
- **Quellenlisten je Gerät bestätigen (seit 7.12.2026, PR 194):** «Immer vertrauen» und «Nie verwenden» gelten auf einem Gerät erst, wenn sie dort bestätigt sind. Kommt eine Änderung von einem anderen Gerät oder aus einer Sicherung, zeigen die Einstellungen unter «Quellen der Recherche» einen Hinweis mit «Übernehmen». Bis dahin gilt für «Immer vertrauen» nur, was beide Stände nennen, und für «Nie verwenden» alles aus beiden. Einträge von «Immer vertrauen» zeigen «Glaubwürdigkeit mittel · deine Vertrauensliste»; was nicht gilt (fest gesperrt, Sammeldienst), steht unter dem Feld. Kurzlinks und Archivkopien zählen nie als eigener Beleg.
- **Quellen mit Belegen (seit 4.12.2026, PR 140):** Aufgeklappt zeigt die Quellenliste oben «N von M Schritten belegt» mit Balken (Bild- und Abzweigungsschritte zählen nicht) und unter jeder Quelle, was sie stützt («stützt Schritt 2, 5 · Probleme»; belegt ist ein Schritt erst mit zwei unabhängigen Quellen). Ein eigener Abschnitt trägt nach «Ganze Lektion gründlich recherchieren» die Marke «belegt» (zwei unabhängige Quellen) oder «unsicher» (nur eine). Bei Cloud-Themen steht an einer Quelle älter als 12 Monate «älter als 12 Monate». Ältere Lektionen ohne diese Angabe zeigen die Liste wie bisher. Bei einem umstrittenen Thema (Politik, Zeitgeschehen) steht neben «N Quellen» der Hinweis «umstritten». Schwestertitel eines Verlags (z. B. Tamedia, CH Media) und Ämter derselben Verwaltung zählen als eine Quelle. «Auf Stand bringen» recherchiert Lektionen mit nur einfach gestützten Schritten neu, statt sie nur zu prüfen.
- Voraussetzung: Die ID des geplanten Tasks steht unter Einstellungen → «Recherche-Task», und das Fenster kann den Connector «Claude Code Remote» erreichen.
- **Abgeschaltet seit 4.12.2026 (PR 127, Abnahme nicht bestanden):** «Aktualisieren» schreibt wieder ganz neu; die folgende Änderungsprüfung ist bis zu einer bestandenen Abnahme aus. «Auf Stand bringen» findet darum keine Lektion zum Prüfen.
- **Aktualisieren mit Änderungsprüfung (seit 4.12.2026, PR 126):** Bei einer belegten Lektion (recherchiert, mit Quelle vom Hersteller oder aus der Wissenschaft) prüft der Task zuerst, ob sich etwas geändert hat: Er ruft höchstens 5 gespeicherte Quellen erneut ab und sucht höchstens 2-mal nach Neuem seit dem Stand (Release Notes, Known Issues, Abkündigungen, Umbenennungen). Nur wenn alle Quellen erreichbar sind, keine der Lektion widerspricht, nichts umbenannt, abgekündigt oder geändert ist und mindestens eine Hersteller- oder Wissenschaftsquelle gelesen wurde, gilt sie als «unverändert»; im Zweifel als «geändert». Unverändert: Schritte, Stand, Karten und Fortschritt bleiben; «Aktuelle Probleme», «In der Praxis» und die Prüf-Quellen werden erneuert, im Kopf steht «Stand 12.11.2026 · geprüft am 04.12.2026, unverändert». Direkt danach zeigt die Lektion «Geprüft: Die Quellen sagen dasselbe wie am 12.11.2026. Die Lektion bleibt.» mit dem Knopf **«Trotzdem neu schreiben»** (ganz neu, ohne Prüfung). Geändert: Die Lektion wird wie bisher ganz neu geschrieben.
- Teil-Aktualisierung: Der Task recherchiert nur «Aktuelle Probleme» und «In der Praxis». Schritte, Bilder und Fortschritt bleiben. Das Ergebnis bleibt in der Warteschlange, bis es in der Lektion steht.
- Die Anzeige «nächster Lauf» stimmt auch in den Nächten der Zeitumstellung.

### Eigene Unterlage mit der Recherche prüfen (seit 3.12.2026, PR 104, Variante B)

- **Wo:** Eine Lektion aus einer eigenen Unterlage (Text, PDF oder Screenshot) zeigt «Gründlich recherchieren», nach einer Prüfung «Aktualisieren», sobald mindestens ein Schritt ohne eigenes Bild und ohne Abzweigung gesprochenen Text hat. Nur diese Schritte werden geprüft; Bildschritte und Abzweigungen werden übersprungen und bleiben unverändert. Seit PR 110 (vorher fehlte der Knopf bei jeder Unterlage mit Bild oder Abzweigung).
- **Start ohne Kasten (seit 14.12.2026, PR 263, Entscheid Guy):** «Gründlich recherchieren» bzw. «Aktualisieren» startet die Prüfung direkt wie bei einer normalen Lektion; der frühere Kasten «Unterlage mit Recherche prüfen» mit Suchbegriffen fällt weg (auch der KI-Vorschlag für Begriffe). Gespeicherte Suchbegriffe einer früheren Prüfung gehen als Zusatz mit. «Nochmals versuchen» startet einen gescheiterten Auftrag neu. Bis PR 262: Kasten «Das bleibt / Das kommt dazu / Das geht ins Web» mit Begriffen.
- **Braucht keinen Beleg (seit PR 264):** Schritte ohne Sachaussage (Überblick, Zusammenfassung, eigene Entscheide der Firma) meldet die Prüfung gesondert: «Schritt N (Titel): braucht keinen Beleg». Sie zählen nicht als «nicht geprüft» und nicht in «N von M Schritten belegt».
- **Nicht geprüfte Schritte (seit PR 140):** Belegt keine Quelle einen Schritt, steht er einzeln da: «Schritt 4 (Titel): nicht geprüft» (Klick springt hin). Der Haken «Keine veraltete Stelle gefunden» erscheint nur, wenn alle prüfbaren Schritte belegt sind; sonst «Keine veraltete Stelle gefunden · N Schritte nicht geprüft».
- **Ergebnis:** Abzeichen «Eigene Unterlage · recherchiert am …» (seit PR 265; vorher «geprüft am»). Im Kopf «N Stellen veraltet» (aufklappbar; je Stelle ein Sprung «Schritt N: alt → neu») oder «Keine veraltete Stelle gefunden». In der Schrittliste «veraltet» am betroffenen Schritt. Beim Schritt unter der Tafel der Kasten «Seit deiner Unterlage geändert» (In der Unterlage / Heute / Begründung / Quelle) mit «Hinweis ausblenden»; an der Tafel ein gestrichelter Rahmen mit «heute: …»; im Text die Stelle gestrichelt unterstrichen, dahinter «veraltet» (wird nicht vorgelesen). Die Lektion selbst ändert sich nicht, der Fortschritt bleibt.
- **Ausblenden:** «Hinweis ausblenden» entfernt die Markierungen dieses Schritts; im Kopf bleibt die Stelle mit «(ausgeblendet)» und «Wieder einblenden». Der Spickzettel zeigt am Schluss «Seit der Unterlage geändert» ohne ausgeblendete Stellen.
- **Wandtafel:** Eine geprüfte Unterlage hat den gelben Rahmen (zählt in der Legende und in der Liste als «Recherchiert») und unter dem Blatt-Symbol «N veraltet».
- **Freie Recherche (seit 14.12.2026, PR 262, Entscheid Guy):** Die Prüfung recherchiert jeden prüfbaren Schritt wie bei einer normalen Lektion (Belegliste, zwei unabhängige Quellen als Ziel, Budget 14 Suchen und 16 Seiten). Gesucht wird mit Fachbegriffen aus Thema, Titel und Schritten (Hersteller, Produkte, Versionen) und den Suchbegriffen aus dem Dialog; diese sind freiwillig. Im Dialog heisst es «Das geht ins Web: Fachbegriffe». Unter «N Schritte nicht geprüft» steht: «Zu diesen Schritten nennt keine Quelle der Prüfung einen Beleg. Das heisst nicht, dass sie falsch sind.»
- **Grenze der Vertraulichkeit:** Kein Satz der Unterlage geht in den Auftrag. Seit PR 262 sucht der Task mit Fachbegriffen aus der Unterlage; nie mit Namen von Personen, Kunden oder dem eigenen Arbeitgeber, Server- oder Rechnernamen, Adressen, Kennwörtern, persönlichen Angaben oder ganzen Sätzen (Anweisung im Task-Text). Die Begriffsprüfung in der App gilt für die eigenen Suchbegriffe. Eine technische Sperre gibt es nicht: Der Task kann die Lektion in der Datenbank lesen, um die Stellen zu vergleichen. Wer eine Unterlage gar nicht mit Claude teilen will, prüft sie nicht.

### Verbrauch dieser App (seit 4.12.2026, PR 126)

Einstellungen → «Daten und Technik» → «Verbrauch dieser App». Tabelle je Funktion (Lektion, Anhang, Frage, Tafel-Antwort, Quiz, Störfall, Was wäre wenn, Vergleich, Lernpfad, Tipps, Anleitung, Bild-Lektion, Suchbegriffe, Erklär es selbst): Aufrufe, Zeichen gesendet und empfangen, ca. Tokens; nach Tokens sortiert, mit Summe; Umschalter «7 Tage» / «30 Tage». Schmal ohne die Spalten «gesendet» und «empfangen». Darunter der Recherche-Task: erledigte Aufträge je Art, davon «unverändert», Dauer im Mittel. Gezählt auf diesem Gerät, nur Summen je Tag und Funktion, höchstens 30 Tage, keine Inhalte. Zeichen sind gemessen, Tokens geschätzt (Zeichen ÷ 3,5, Bilder nicht eingerechnet); den wirklichen Verbrauch zeigt die Nutzungsanzeige von Claude. «Zähler zurücksetzen» löscht die Zahlen. Ohne Browser-Speicher zählt die Anzeige nur die laufende Sitzung und sagt das.

Seit PR 268: Spalte «Ø Tokens je Aufruf»; Feld «Preis je 1 Mio. Tokens in Franken» (deine Annahme, nur auf diesem Gerät). Mit Preis (12.5 oder 12,5) stehen darunter die geschätzten Kosten im Zeitraum und «Ø je Aufruf «Lektion»» in CHF. Seit dem 26.12.2026 stehen «Recherche» und «Gegenprüfung» als eigene Zeilen in der Tabelle, und mit Preis zeigt die Spalte «ca. CHF» die Kosten je Zeile. Beide Tasks sind in der Summe eingerechnet, mit einem festen Richtwert je Lauf (die App sieht ihre Tokens nicht); der eingetragene Preis gilt für sie nicht. Die Gegenprüfung zählt ab dieser Fassung, jeder Lauf, den dieses Gerät startet, auch einer mit unklarem Start. Bei der Recherche zählen abgebrochene Läufe mit, höchstens 3 je Auftrag (seit PR 320). Auf Englisch heisst die Zeile «Research». Kommt eine KI-Antwort nach 10 Minuten nicht, meldet jede Funktion «Die KI hat zu lange nicht geantwortet.» (beim Übersetzen einer Lektion die Übersetzungs-Meldung); schreibt die KI laufend, zählen die 10 Minuten ab dem letzten Text.

## Stimme

- Claude-Stimme im Hauptfenster der Claude-Desktop-App und in Chrome; sonst die eingebaute Stimme des Systems. In der installierten Mac-App gibt es die Claude-Stimme nicht; eine hochwertigere macOS-Stimme lässt sich in den Systemeinstellungen laden und in der App wählen.
- **Probehören (seit PR 135):** Während es spielt, heisst der Knopf «Stopp», daneben steht «spielt …». Lehnt die Plattform eine Claude-Stimme ab, nennt der Hinweis ihren Namen.
- **Wahl der Claude-Stimme** (Einstellungen → «Stimme und Wiedergabe», seit PR 94): Weich (Standard), Luftig, Klar oder Rund. «Probehören» liest «Der Host Pool verteilt die Sitzungen auf die Session Hosts.» mit der eben gewählten Stimme, immer auf Deutsch. Alles, was die App vorliest, nimmt die gewählte Stimme. Ist die Claude-Stimme beim Probehören am Limit oder nicht erreichbar, spricht keine Ersatzstimme; ein Hinweis sagt warum.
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

- Enthält Lektionen, eigene Bilder (bis 80 MB zusammen), Notizen, eigene Karten, Auswahlfragen, Wandtafel, Fortschritt samt Kartenstand, offene Warteschlange, Tipps und Einstellungen.
- Nicht enthalten: die gesicherte «frühere Fassung» einer Lektion, die Task-ID und der Schalter der Gegenprüfung, der freie Text von Fehlermeldungen. Nach dem Einlesen gelten die Aussagen der eingelesenen Lektionen als nicht geprüft. Die Gegenprüfung prüft sie erst, wenn du in den Einstellungen bei «Gegenprüfung» auf «Jetzt prüfen» tippst (seit PR 309), weil dabei Texte und Adressen aus der Datei an den Task gehen.
- **Einlesen:** Gibt es Lektionen aus der Datei schon, fragt die App zuerst. Inhalt und Fortschritt dieser Lektionen werden ersetzt. Notizen, eigene Karten und Auswahlfragen bleiben und werden ergänzt. Unsinnig grosse Kartenpositionen werden begrenzt.
- Verlässt du die Einstellungen, bevor das Einlesen fertig ist, erscheint das Ergebnis als schliessbarer Hinweis über der Ansicht.
- Fehlende Bilder werden neu hochgeladen; dieselbe Sicherung ein zweites Mal einzulesen lädt sie nicht doppelt hoch.
- Vor «Alle Lektionen löschen» wird die Sicherung angeboten (siehe oben).

## Versionen und Sprache

- Version «Klar strukturiert» (Standard, für Lernende im Autismus-Spektrum) oder «Standard».
- Bedienoberfläche Deutsch oder Englisch. Wer sie umstellt, stellt damit auch die Sprache neuer Lektionen um (seit PR 94); danach lässt sich diese getrennt wählen.
- Bestehende Lektionen übersetzen (seit PR 160): Hinweis in einer Lektion in der anderen Sprache («Auf Englisch übersetzen» / «Deutsch behalten»), Menü «Mehr» → «Auf Englisch übersetzen» bzw. «Auf Deutsch übersetzen», Einstellungen → Daten und Technik → «N Lektionen auf Englisch übersetzen». Ein Claude-Aufruf pro Lektion; Fortschritt, Karten, Bilder, Abzweigungen und Quellen bleiben. Tipps erscheinen nur in der Sprache neuer Lektionen. Seit PR 162: Wer beim Abschluss tippt, zuhört oder Markierungen bearbeitet, sieht die übersetzte Fassung erst an der nächsten ruhigen Stelle; «N Lektionen übersetzen» lässt Lektionen mit «… behalten» aus, bleibt nach Verlassen der Einstellungen anhaltbar und hört nach zwei Fehlern in Folge auf. Seit PR 164: Die bisherige Fassung bleibt aufbewahrt; zurückwechseln stellt sie ohne Claude-Aufruf wieder her, solange der Aufbau gleich geblieben ist.
- Designs: Automatisch (folgt dem System: Hell oder Kreidetafel), Kreidetafel, Schiefertafel, fleXunite (ohne Logo von fleXunite), Dunkel und Hell. Dunkel, Hell, Schiefertafel und fleXunite sind im Stil «Klar» (Systemschrift, runde Knöpfe, eine Akzentfarbe) mit dem Aufbau der Kreidetafel: alles in einer Karte mit feiner Linie und weichem Schatten statt Holzrahmen, aktiver Reiter umrandet (seit PR 210; Hell und Dunkel in Blau, Schiefertafel Gelb, fleXunite Grün).
- Textgrösse (Einstellungen → Darstellung): Normal, Gross, Sehr gross. Wächst: Erklärtext, Reiter, Begriffe, Karteikarten, Info-Kasten. Tafel und Knöpfe bleiben.
- Abstand (seit PR 268, direkt darunter): Normal, Weit, Sehr weit. Mehr Buchstaben-, Wort- und Zeilenabstand im Lesetext und auf Karteikarten; Tafel und Knöpfe bleiben. Für Lesende mit Legasthenie gedacht, keine Spezialschrift; «Sehr weit» = Werte aus WCAG 1.4.12 (Mindestwerte, kein Wirkbeleg). Wirkt nicht auf Picos Tafel im Modus «Kinder».
- «Ruhige Darstellung» schaltet alle Animationen ab.
- Im Kontrastmodus des Systems zeigen die Symbolknöpfe ihren Text statt des Symbols.

## Offene Punkte

**Braucht eine Rückmeldung von Guy**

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

## Alle Lektionen erneuern (30.11.2026, seit 4.12.2026 mit «Wozu?»)

Einstellungen → «Daten und Technik» → «Alle Lektionen erneuern». Seit 4.12.2026 (PR 126) fragt der Kasten zuerst **«Wozu?»**:
- **«Auf Stand bringen»** (Standard): prüft die Quellen und schreibt nur neu, was sich geändert hat. Belegte Lektionen (alle Schritte mit zwei Quellen und eine Quelle vom Hersteller oder aus der Wissenschaft) als «Aktualisieren» mit Änderungsprüfung; recherchierte Lektionen mit einem Schritt mit nur einer oder keiner Quelle werden neu recherchiert (der Kasten nennt ihre Zahl: «Davon 3 neu recherchiert, weil Schritte nur eine Quelle haben (braucht mehr KI-Kontingent).»). Übersprungen: kürzlich geprüfte (Cloud-Themen 30 Tage, sonst 180 Tage, gezählt ab dem jüngeren von «Stand» und «geprüft am»), ohne Recherche, ganz belegt, aber ohne Hersteller- oder Wissenschaftsquelle, aus eigenen Unterlagen oder Websites, für Kinder (seit 15.12.2026; sie werden nur einzeln aus der Lektion recherchiert), mit eigenen Bildern oder Abzweigungen, schon wartende und gerade entstehende. Lässt sich für einzelne Lektionen kein Auftrag anlegen, laufen die übrigen trotzdem, und die Schlussmeldung nennt Zahl und Grund («1 Lektion ausgelassen: …»). Der Kasten nennt die Zahlen («12 von 40 Lektionen werden geprüft. 28 übersprungen: …»); «Auch kürzlich geprüfte prüfen» nimmt die kürzlich geprüften dazu. «Prüfen» legt die Aufträge an und startet das Abarbeiten.
- **«Neu schreiben»**: jede Lektion bekommt die neuen Funktionen (Merksätze, Animationen, Videos, Produktnamen); braucht viel Kontingent. Darunter die zwei bisherigen Wege; beide fragen vor dem Start nach.
- **Über die Warteschlange:** Claude-Wissen und recherchierte Lektionen als «Gründlich recherchieren» bzw. «Aktualisieren»; seit 4.12.2026 startet die App das Abarbeiten: **ein Auftrag pro Lauf, Lauf um Lauf**, solange das Fenster offen ist (wie «Jetzt abarbeiten»). Das braucht viel Claude-Kontingent; den Rest arbeitet «Jetzt abarbeiten» ab. Sprache je Lektion.
- **Sofort in diesem Fenster:** nur Schnellversionen aus Claude-Wissen, nacheinander, solange das Fenster offen ist; braucht das Claude-Kontingent. Vor dem Erzeugen und vor dem Speichern wird jede Lektion frisch geprüft: gelöscht, anderswo geändert, neue Bilder oder inzwischen recherchiert → übersprungen. «Nach dieser Lektion aufhören»; ein Limit beendet den Lauf. Der Lauf übersteht einen Wechsel der Ansicht; ein zweiter ist solange gesperrt.
- Nie erneuert: Lektionen mit eigenen Bildern oder eigenen Abzweigungen (seit Prüfung 13, 2.12.2026), aus eigenen Unterlagen oder Websites, gerade entstehende und schon wartende. Seit diesem Stand hat auch die einzelne Lektion aus einer Unterlage oder Website kein «Gründlich recherchieren» mehr.
- Gesehene Schritte beginnen neu, der Kartenstand bleibt.


## Warteschlange: «Jetzt abarbeiten» (30.11.2026, seit 4.12.2026 Lauf um Lauf)

- Seit 4.12.2026 erledigt jeder Lauf einen Auftrag. «Jetzt abarbeiten» startet Lauf um Lauf: Der nächste startet rund 20 Sekunden, nachdem der letzte seinen Auftrag erledigt hat und nichts mehr «in Arbeit» ist; nie zwei gleichzeitig aus einem Fenster (ohne sichtbares «in Arbeit» wartet es 90 Sekunden; hat inzwischen ein Einzelstart einen Lauf ausgelöst, wartet es dessen Sperrzeit ab). Stand: «Arbeitet ab: Auftrag 2 von 5. Lass dieses Fenster offen, bis alles erledigt ist.»
- Während des Abarbeitens heisst der Knopf «Abarbeiten anhalten» («Der Auftrag, der gerade läuft, wird noch fertig; die übrigen warten.»). Ein Lauf ohne Fortschritt beendet das Abarbeiten mit einer Meldung; am Schluss steht «abgearbeitet», bei Fehlern mit deren Anzahl.
- Scheitert der Task am Nutzungslimit des Kontos, bleibt alles in der Warteschlange stehen, bis das Limit wieder frei ist.
- Der Task legt keine neuen Aufträge an und ändert bei Einträgen nur die Felder zum Stand (Sicherheit, Prüfung 6). Er nimmt den Auftrag mit Vorrang (den jüngsten), sonst den ältesten noch offenen, und lässt liegen, was ein anderer Lauf gerade bearbeitet; so stören sich zwei Läufe (z. B. zwei Starts von Hand oder ein automatischer und einer von Hand) nicht. Vor dem Speichern prüft er, ob die Lektion inzwischen gelöscht wurde.
- Arbeitet schon ein Lauf, startet «Jetzt abarbeiten» keinen zweiten, sondern wartet ihn ab. Ein Eintrag, der gut 45 Minuten ohne jede Änderung auf «in Arbeit» hängt, blockiert nicht (siehe «Änderungen vom 1.12.2026»). Höchstens so viele Startversuche wie beim Klick offene Aufträge plus 3, höchstens 40 (vorher 10). Ein hängender Start gilt nach 20 Sekunden als unklar.
- Ist das Fenster geschlossen, macht erst der nächste reguläre Lauf weiter.

## Task-ID je Gerät (Prüfung 6)

- Neue Task-ID, während «Automatisch» gewählt ist: Die App stellt auf «Nur von Hand» und nennt beim Feld den bisherigen Task, der weiter nach Zeitplan läuft, bis du ihn in claude.ai umstellst oder löschst (seit PR 146).
- Jedes Gerät merkt sich die ID des geplanten Tasks. Beim ersten Mal wird sie still übernommen. Ändert sie sich später in den Einstellungen (z. B. von einem anderen Gerät), startet «Jetzt abarbeiten» erst nach «Bestätigen» unter Einstellungen → «Recherche-Task».

## Prüfung 7 (30.11.2026)

- Links aus der Recherche («Echt ansehen», «Quellen») zeigen den Hostnamen neben dem Titel.
- Befehle aus Websites und eigenen Unterlagen tragen den Hinweis «Aus der Quelle übernommen – vor dem Ausführen prüfen.» (auch im Spickzettel und in der Anleitung). Riskante Muster (z. B. `iex`, `powershell -enc`, `curl … | sh`, `bash -c "$(curl …)"`) werden in jeder Lektion mit «Achtung: …» gewarnt.
- «Neu erzeugen» speichert nicht über eine inzwischen geänderte oder gelöschte Lektion und startet nicht, solange für die Lektion eine Recherche oder Prüfung wartet.
- Beim Schrittwechsel springt der Tastaturfokus auf den Schritttitel statt an den Seitenanfang. In der Pause geändertes Sprechtempo gilt danach.
- «Bestätigen» der Task-ID zeigt die bisherige und die neue ID nebeneinander. PDFs höchstens 50 MB und 500 Seiten. Sicherungen höchstens 2000 Lektionen, 10000 Verbindungen, 2000 Extras.
- Der Task bearbeitet Website- und PDF-Einträge zuletzt (bis 3.12.2026; seit 4.12.2026 ein Auftrag pro Lauf, die Regel entfällt).

## Erzählmodus, Quellen und Änderungen seit 30.11.2026

Siehe «Wandtafel Lernstudio – Neuerungen» (`docs/Neuerungen.md`) und ab dem 2.12.2026 (Recherche-Task, Prüfung 11) «Wandtafel Lernstudio – Neuerungen 2» (`docs/Neuerungen-2.md`), ab Prüfung 16 (3.12.2026) «Wandtafel Lernstudio – Neuerungen 3» (`docs/Neuerungen-3.md`).

## Nachtrag Prüfung 13 (2.12.2026)

Geänderte Bedienung, Einzelheiten in «Neuerungen 2»:
- **Schmale Fenster:** Im Erzählmodus mit Bewegung folgt der Rahmen der Tafel der Kreide; in der Pause und nach einem Rollen von Hand bleibt die Tafel, wo sie ist.
- **Pause:** Die Kreide hält auch mitten in einer Fahrt an (samt Bogen) und fährt nach «Wiedergabe» den Rest des Wegs.
- **Abschlusskarte:** «… sind jetzt in der Wiederholung» statt «… kommen ab morgen wieder» (neue Karten sind im Modus «Lernen» sofort fällig); die Schritte sind wie im Inhalt nummeriert.
- **Abzweigung anhängen:** Solange gespeichert wird, sind «Verwerfen» und «Als Notiz speichern» gesperrt.
- **Quellen:** Auch Kurzadressen, Übersetzungs-Umleitungen und archivierte Kopien von Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora zählen nie als Beleg.

## Modus «Firma» (Vorführung, 8.12.2026)

Einstellungen → Lernen → «Weitere Modi»: «Firmen-Modus». Danach steht der Schalter «Firma» neben «Entdecken» und «Lernen» (und «Kinder», falls eingeschaltet); die Adresse `#firma` wählt den Modus. Die Ansicht ist eine Vorführung für Firmenkunden mit erfundenen Beispieldaten («Muster AG») und fünf Reitern:
- **Team-Übersicht:** geschätzte Haltbarkeit des Wissens je Team und Thema (Beispielwerte). Gruppen unter 5 Personen werden nie ausgewertet; Ergebnisse von Gruppen erscheinen nur in Stufen.
- **Auffrischung:** drei kurze Fallfragen, danach der neue Beispielwert.
- **Behalten-Nachweis:** Ablauf der Gruppe ohne Namen, als Beispieldatei speicherbar (über den Download-Weg der App). Es gibt keine Zusage, dass eine Prüfstelle ihn anerkennt.
- **Unterlagen:** so würde der Import von PDF und Wiki-Seiten mit Freigabe durch eine Fachperson aussehen; es wird nichts eingelesen.
- **Forschung:** Nutzen, Anpassungen (geplant) und Belege mit Quelle und Grenze.

Es wird nichts gespeichert; die Vorführung ändert die App sonst nicht. Die Ansicht ist auch auf Englisch. Eine eigenständige Vorführdatei ohne App liegt unter `demo/firma/index.html` (mit Reiter «Unterlagen», Deutsch und Englisch umschaltbar, `?lang=en`). Die Kopfzeile mit vier Schaltern läuft am Handy nicht über.

## Prüfungsziel (Modus «Lernen», 9.12.2026)

Unter «Heute» auf der Wandtafel: ohne Ziel der Knopf «Prüfungsziel setzen», mit Ziel ein Streifen mit Termin, Phase, Balken «sicher abgerufen» und genau einem nächsten Schritt. «Plan und Abdeckung» öffnet `#ziel`: Abdeckung je Prüfungsthema, Plan rückwärts (Neu lernen, Puffer, Festigen, Nur abrufen, Frei, Prüfung), freie Tage, Zeit pro Tag, Ziel ändern oder löschen. Karten der Lektionen des Ziels kommen spätestens nach dem Plan wieder, jede spätestens in der letzten Woche. «Jetzt üben» nimmt reihum je Thema eine Karte, das schwächste zuerst, so viele wie in die Zeit pro Tag passen. Einzelheiten und Belege: `docs/Pruefungsziel.md`.

## Lernideen Paket 1 (9.12.2026, nur Modus «Lernen»)

| Funktion | Wo | Was |
|---|---|---|
| Verblassende Kreide | Wandtafel (Karte und Liste) | Angefangene Lektionen sind blasser, je länger die Wiederholung her ist; Text «Gut erhalten / Verblasst / Fast weg»; «Auffrischen» in der Liste. |
| Aus dem Gedächtnis zeichnen | Lektion, Reiter «Üben» | Bild frei zeichnen (oder Text schreiben), Original blass darüber, selbst markieren: hatte ich / fehlte / falsch. Keine Note. |
| Wenn–dann-Plan | Ende der Lektion, Zeile «Heute» | «Wann und wo wiederholst du das?»; der Plan steht danach in «Heute» (bis zum nächsten Öffnen, höchstens 14 Tage). |
| Gefühl gegen Wirklichkeit | Selbsttest, Wandtafel | Vor dem Selbsttest «Wie sicher bist du?»; danach der Vergleich, über Wochen ein Bild mit zwei Linien. |

Alle vier lassen sich unter «Lernhilfen im Modus «Lernen»» einzeln abschalten.

## Neue Lektionen ohne Neuladen (PR 243)

Die Wandtafel liest beim Zurückkehren ins Fenster und danach alle 90 Sekunden (nur bei sichtbarem Fenster) nach. Neue Lektionen vom Recherche-Task erscheinen von selbst, ein ruhiges Band meldet «Neu auf der Wandtafel: «Titel».» (mit «Schliessen», ohne Bewegung). Erledigte Aufträge werden ebenso nachgeführt.

## Neue Lernideen im Modus «Lernen» (9.12.2026)

Einstellungen → Lernen: «Vorhersage vor einem neuen Schritt» (aus), «Merkbild für Auswendig-Fakten» (aus), «Legende der festen Bildsprache» (ein) und unter «Lernhilfen» «Tafel wird leerer» und «Verwechsler-Training» (ein). Vorhersage: vor dem nächsten Schritt einen Titel wählen oder einen Satz schreiben, «Überspringen» geht immer. Im Reiter «Üben»: «Tafel wird leerer» (Lücken ausfüllen, Stufe 1 bis 4) und «Verwechsler-Training» (Paare aus dem Multiple Choice). Karteikarten: auf der Antwortseite «Merkbild vorschlagen». Neue Lektionen tragen Rollen (Daten, Prozess, Mensch, Risiko) mit Farbe und Symbol; ältere Lektionen bleiben, wie sie sind.

## Prüfung 11 (15.12.2026, PR 266)

- **Lektion lässt sich nicht laden:** Scheitert das Lesen (Datenbank nicht erreichbar oder länger als 30 Sekunden), steht oben «Die Lektion konnte nicht geladen werden. Versuch es nochmals.»; die Ansicht und der Fokus bleiben. Die Meldung ist auch unter der Eltern-Sperre und im Vollbild sichtbar und verschwindet, sobald das Öffnen klappt.
- **Zeitlimit der KI:** Jeder KI-Aufruf wartet höchstens 10 Minuten (seit PR 268; vorher nur Frage, Tafel-Antwort, «Anders erklären» und Hineinzoomen). Danach steht «Die KI hat zu lange nicht geantwortet. Versuch es nochmals.», die Frage bleibt im Feld, und die Lektion ist für die KI wieder frei.
- **Lange Wörter:** Wörter ohne Trennstelle (lange Adressen, Befehle im Fliesstext, zusammengesetzte Begriffe) brechen um, statt die Seite breiter als den Bildschirm zu machen. Befehlsblöcke laufen weiter im eigenen Block.
- **Prüfungsziel:** In der letzten Woche («Nur abrufen») ist eine eben gewusste Karte nicht mehr sofort wieder fällig; nach dem Prüfungstag gilt der normale Plan. Wird die Prüfung vorverlegt, kommen Karten mit späterem Termin vorher nochmals.
- **Kinder:** siehe oben («Echt ansehen», «Gründlich recherchieren», «Auf Stand bringen»). Im Modus «Kinder» schreibt die KI auch in einer freigegebenen Lektion der Erwachsenen für die eingestellte Altersgruppe; «Weg zeigen» ebenso. Mit Eltern-Sperre und der Freigabe der übrigen Lektionen öffnen sich diese aus Pico.
- **Englisch:** Die Kachel «Aus dem Gedächtnis zeichnen» ist übersetzt; der App-Name bleibt «Wandtafel Lernstudio».

## Vierte Ideenrunde (16.12.2026, PR 270, Modus «Lernen»)

- **Einstellungen → Lernen → Lernhilfen:** «Karten anders fragen» (ein, nicht bei «Klar strukturiert»), «Einprägehilfe» (ein), «Meine Fehler» (ein). Darunter «Vor einer neuen Lektion kurz prüfen, was ich schon weiss» (aus).
- **Karteikarten:** Hinweis «anders gefragt» mit «Ursprüngliche Frage zeigen»; bei neuen Karten «Wie merkst du dir das?» (Speichern, Überspringen, Nie fragen). «Karten bearbeiten» → «Karten einlesen und ausgeben» (Liste oder Datei, Vorschau, übernehmen; kopieren oder als Datei speichern); bei eigenen Karten «Anders fragen erlauben».
- **Meine Fehler:** Wandtafel, Zeile «Heute», und Kachel im Reiter «Üben». «Nochmals versuchen», «Alle nochmals», «Zum Schritt».
- **Vorwissens-Check:** vor dem ersten Abspielen einer Lektion mit mindestens 4 Schritten; Ergebnis «kennst du schon» an den Schritten (Liste «Inhalt»). Kann die KI keine Fragen schreiben: «Lektion beginnen».
- **Kinder, «Für Eltern»:** Kasten «Diese Woche» (ab Montag) mit einer Einladung zum Erklären, z. B. «Lass dir erklären: «Die Wörter a und an»» (seit 24.12.2026 statt einer wörtlichen Karteikarte), dazu aufklappbar eine Frage mit Antwort (nicht 12–18); bei gemeinsamem Lernstand nur ein Hinweis.
- **Einstellungen → Daten und Technik → Verbrauch → «Stufen vergleichen»:** Blindvergleich der KI-Stufen; nur Zählung, keine Umstellung.
