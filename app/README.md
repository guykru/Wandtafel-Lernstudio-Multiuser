# Wandtafel Lernstudio

Eine persönliche Lern-App, die Themen an einer animierten Wandtafel erklärt: Sie zeichnet ein Bild Schritt für Schritt, liest dazu vor und lässt dich ausprobieren, nachfragen und vertiefen. Gedacht als Entdeckungswerkzeug, nicht als Prüfungstrainer.

Die App läuft als Artifact innerhalb von Claude. Claude erzeugt die Lektionen, liest vor und speichert die Daten.

**Einrichten:** siehe [EINRICHTUNG.md](EINRICHTUNG.md).

![Lektion an der Wandtafel](docs/bilder/lektion.png)

Alle Bilder zeigen die laufende App mit frei erfundenen Beispieldaten (IT-Themen), 1280 px breit, Design «Kreidetafel», wenn nichts anderes steht. Sie liegen in [docs/bilder](docs/bilder) und lassen sich neu erzeugen (siehe [Bilder neu erzeugen](#bilder-neu-erzeugen)). Die älteren Bilder in [docs/screenshots](docs/screenshots) zeigen Funktionen, die eine Antwort von Claude brauchen.

## Inhalt

- [Die Wandtafel](#die-wandtafel)
- [Neue Lektion](#neue-lektion)
- [In der Lektion](#in-der-lektion)
- [Mit Claude an der Tafel](#mit-claude-an-der-tafel)
- [Entdecken und Lernen](#entdecken-und-lernen) und [Neue Lernideen](#neue-lernideen-im-modus-lernen)
- [Kinder-Modus «Pico»](#kinder-modus-pico) und [Firmen-Modus (Vorführung)](#firmen-modus-vorführung)
- [Stimme und Sprachbefehle](#stimme-und-sprachbefehle)
- [Recherche und Warteschlange](#recherche-und-warteschlange)
- [Einstellungen](#einstellungen)
- [Auf dem Handy](#auf-dem-handy)
- [Voraussetzungen und Grenzen](#voraussetzungen-und-grenzen)
- [Aufbau](#aufbau) und [Entwickeln](#entwickeln)

Oben in jeder Ansicht: die vier Ansichten (Wandtafel, Lektion, Karteikarten, Einstellungen), der Umschalter **Entdecken / Lernen**, der Knopf **«i»** für die Anleitung in der App und **«Ganzer Bildschirm»**.

## Die Wandtafel

Alle Lektionen als Netz, das mitwächst. Eine Lektion, die aus einer anderen entstanden ist (über einen Begriff, eine Frage oder einen Tipp), hängt darunter.

![Wandtafel mit allen Lektionen als Netz](docs/bilder/wandtafel.png)

- **Werkzeugleiste in einer Zeile:** «+ Neue Lektion», Suchfeld, der Umschalter **Tafel · Liste · Poster**, Zoom als Gruppe (−, Prozent, +, «Ganze Tafel») und als Symbolknöpfe «Tafel aufräumen» (ordnet die Bäume neu, verwandte Themen nebeneinander) und «Weg zeigen». Beim Umschalten bleibt alles am selben Ort; die Suche gilt auch in der Liste. Auf schmalen Fenstern wandern die Nebenknöpfe ins Menü «…».
- **Karte:** Fortschrittsbalken je Lektion, Häkchen für fertige, gelber Rahmen für recherchierte, gestrichelter für Schnellversionen. Lektionen lassen sich verschieben.
- **Heute:** «Weiterlernen» bei der zuletzt offenen Lektion, im Modus Lernen die fälligen Karten, ein Hinweis mit «Jetzt sichern», wenn eine Sicherung fällig ist.
- **Leere Tafel:** drei Beispiele zum Starten, ein Klick erstellt die Lektion.
- **Darunter:** eine Zeile mit Legende, «Tafel aufräumen» und «Lektionen löschen»; danach Karten für Lernpfade mit Fortschritt, «Letzte 7 Tage» (Zahlen und die geöffneten Lektionen), «Für später gemerkt» (Klick erstellt die Lektion, × nimmt sie von der Liste), «Meine Momente», Tipps «Das könntest du als Nächstes lernen» und die Warteschlange.

![Bereich unter der Wandtafel mit Karten](docs/bilder/wandtafel-unten.png)

- **Löschen:** Papierkorb an der Lektion (oder Entf), 10 Sekunden «Rückgängig» (auch Cmd+Z / Ctrl+Z). «Lektionen löschen» markiert mehrere oder alle; vor «Alle löschen» wird eine Sicherung angeboten.

| | |
|---|---|
| ![Lektionen als Liste nach Thema](docs/bilder/wandtafel-liste.png) **Liste:** nach Thema geordnet, Unterthemen eingerückt und aufklappbar; sortierbar nach Titel, «Zuletzt gelernt» und Fortschritt. Die Suche hebt passende Lektionen hervor. | ![Wissensposter eines Themas](docs/bilder/poster.png) **Poster:** alle Kästen eines Themas auf einem Bild, gleiche zusammengefasst, Begriffe ohne Lektion gestrichelt. Klick öffnet die Lektion beim Schritt; als Bild herunterladbar. |

**Suchen:** Das Suchfeld findet Titel und Inhalt aller Lektionen (Schritte, Befehle, Begriffe, Karten, Praxis, Notizen). **Cmd+K / Ctrl+K** öffnet in jeder Ansicht die Schnellsuche, mit Aktionen wie «Vergleichen mit …», «Gesamtbild zeigen», «Modus Lernen» oder «Neue Lektion zu …».

![Schnellsuche mit Cmd+K](docs/bilder/schnellsuche.png)

## Neue Lektion

- Thema eintippen und «Lektion erstellen». Oder aus: **Bildern** (eigene Screenshots), einer **Website**, eigenem **Text** oder einem **PDF** (bis rund 120 Seiten).
- **Länge:** Normal (5–8 Schritte), Nach Thema (5–16), Lang (10–16) oder **Als Geschichte** (eine Person geht durch das Thema).
- Zuerst entsteht eine **Schnellversion** aus dem Wissen von Claude (gekennzeichnet als «Schnellversion: evtl. veraltet»). Wer lieber wartet, stellt in den Einstellungen «Neue Lektion zu einem Thema» auf **«Gründlich»**: Dann geht ein Thema gleich an den Recherche-Task (einige Minuten); ohne eingetragenen Task entsteht die Schnellversion, ebenso wenn der Task in diesem Fenster nicht startbar ist und auf «Nur von Hand» steht; beides mit einem Hinweis. **«Gründlich recherchieren»** lässt den geplanten Task die Lektion mit aktuellen Quellen neu schreiben (siehe [Recherche](#recherche-und-warteschlange)).
- Gibt es das Thema schon, fragt die App: «Vorhandene öffnen» oder «Trotzdem neu erzeugen».
- Vorwissen und Interessen aus den Einstellungen fliessen in Vergleiche und Beispiele ein.
- Lektionen auf Deutsch (Schweizer Schreibweise) oder Englisch.

## In der Lektion

**Kopf:** oben «Thema · Lektion k von n · Schritt x von y», darunter der Titel; rechts «Wo bin ich?» und «Gründlich recherchieren» bzw. «Aktualisieren». Eine Angaben-Zeile nennt Recherchiert oder Schnellversion, Stand, Schritte und Dauer und «aktuelle Probleme». Darunter die Reiter **Inhalt · Quellen · In der Praxis** (Voraussetzungen und häufige Fehler) zum Aufklappen.

**Tafel:** Kästen, Symbole, Rahmen und Pfeile erscheinen genau bei dem Satz, der sie nennt; ein Zeiger zeigt auf das gerade Besprochene. Ein Bild kann über mehrere Schritte wachsen. Animationen erklären, was passiert: Datenfluss auf Pfeilen, Zustandswechsel, Vorher/Nachher, Hineinzoomen, Zähler und Balken. Ein Schritt kann einen **Denkfehler** zeigen («Viele denken: …») und dann zum richtigen Bild umblenden.

**Player-Leiste** (bleibt beim Scrollen sichtbar): oben «Schritt 1 / 3 · gesehen» und «Satz 3 / 3», der Satzregler zum Spulen und ein Strich je Schritt (Klick springt hin). Bei Schritten mit Ablauf läuft der Regler nach den Sätzen durch die Stationen weiter. Darunter links «Anders erklären», mittig ⏮ ▶ ⏭ mit rundem Play-Knopf, rechts als Symbole «Hören» (wenn eingeschaltet), Stumm, Merken, Vollbild und das Menü ⋯ (mit «Schritt wiederholen» zuoberst).

**Tasten:** Leertaste Wiedergabe/Pause, ← → Schritt, R wiederholen, 1–9 zum Schritt, F Vollbild, M Stumm, B Moment merken, H Sprachbefehle, ? Hilfe. Auf Touch-Geräten wischen.

### Reiter unter der Tafel

| | |
|---|---|
| ![Reiter Befehle](docs/bilder/befehle.png) **Befehle:** cmd, PowerShell, CLI des Schritts wörtlich, mit «Kopieren» und einem Satz, was der Befehl tut. | ![Reiter Ausprobieren](docs/bilder/ausprobieren.png) **Ausprobieren:** Demo mit Schalter, Regler oder vereinfachtem Einstellungsfenster, darunter «Merke: …» und «Echt ansehen» (geprüfte Videos und Labs, YouTube-Suche). |
| ![Reiter Fragen und Notizen](docs/bilder/fragen.png) **Fragen und Notizen:** fragen per Tastatur oder Mikrofon; die Antwort lässt sich als Notiz speichern oder als Unterlektion vertiefen. Lernbegleiter auf Wunsch: Denkanstoss statt fertiger Antwort. | ![Reiter Üben im Modus Lernen](docs/bilder/ueben.png) **Üben:** Kacheln in drei Gruppen: **Wissen prüfen** (Selbsttest, Multiple Choice, «Erklär es selbst»), **An der Tafel** («Tafel aus dem Kopf aufbauen», «Tafel erklären») und **Praxis** (Fehlersuche, «Störfall üben»). Jede Kachel nennt Dauer und ob Claude nötig ist, dazu das letzte Ergebnis («3 von 4 · gestern», «gemacht») oder «neu»; eine ist als «Empfohlen» markiert. Ausser dem Selbsttest nur im Modus Lernen. |

Die Reiter sind ein Schalter; gesperrte stehen blass hinten, «Fragen und Notizen» zeigt die Zahl der Notizen. Daneben führt «Als Nächstes» zum nächsten Schritt. Der erste Reiter, **Erklärung**, zeigt den gesprochenen Text als ruhige Lesespalte: Sätze nummeriert, der aktuelle mit Akzent-Balken. Fachbegriffe sind anklickbar: «Kurz erklären», «Als Lektion vertiefen» oder «Für später merken». Unter der Tafel folgen «Begriffe zum Vertiefen», «Wie weiter?» (Tipps, die eine Lektion anlegen oder öffnen) und «Wird erwähnt in».

### Wo bin ich?

Das Abzeichen «Wo bin ich?» im Kopf (anfangs zu, deine Wahl bleibt gemerkt) klappt eine Liste an der Tafel auf: der Weg im Thema (Hauptthema › Lektion), «Lektion k von n im Thema · Schritt x von y», **Auf dieser Tafel** (die Kästen des Schritts) und **Hängt damit zusammen** (bis zu drei Nachbarn aus dem ganzen Thema; Klick springt zum Schritt oder öffnet die andere Lektion). «Ganzes Thema als Poster» wechselt zum Poster. «×» oder Escape klappt zu.

<img src="docs/bilder/wo-bin-ich.png" alt="Wo bin ich? als Liste an der Tafel" width="640">

### Mehr Werkzeuge

| | |
|---|---|
| ![Menü Mehr](docs/bilder/menue-mehr.png) **Menü ⋯:** «Schritt wiederholen», Stimme und Tempo; Kacheln für «Am Stück anhören», «Zeichnen», «Gesamtbild zeigen», Spickzettel, Karteikarten; darunter, was Claude aufruft (Vergleichen, Probleme und Praxis prüfen, Übersetzen, Regler-Spielwiese). Häufig Benutztes steht vorn. | ![Anders erklären](docs/bilder/anders-erklaeren.png) **Anders erklären:** «Mit Vergleich», «Einfacher» oder «Technischer». Die neue Tafel erscheint als Entwurf: als Abzweigung anhängen oder verwerfen. |
| ![Selbst zeichnen](docs/bilder/zeichnen.png) **Zeichnen:** Stift, Pfeil, Notiz und Radierer auf der Tafel; bleibt je Schritt gespeichert und geht in die Sicherung. | ![Spickzettel](docs/bilder/spickzettel.png) **Spickzettel:** Gesamtbild, Schritte, Begriffe, Befehle und Notizen auf einer Seite; drucken oder als Datei herunterladen. |
| ![Lektion teilen](docs/bilder/teilen.png) **Teilen (Menü ⋯):** Die ganze Lektion als eine HTML-Datei, z. B. als Mail-Anhang. Warnt bei eigener Unterlage oder Bildern; «Bilder weglassen» ist vorgewählt, Notizen nur auf Wunsch. | ![Geteilte Datei](docs/bilder/teilen-datei.png) **Die geteilte Datei:** läuft in jedem Browser ohne App, Konto und Internet, im Design des Absenders: Tafel Schritt für Schritt mit Erklärtext und Vorlesen, Testfragen, Fragen zum Aufdecken, Begriffe, Quellen. Ohne Skript stehen alle Schritte untereinander. |

Ausserdem:

- **Hineinzoomen:** Doppelklick auf einen Kasten zeigt sein Inneres auf einer neuen Tafel; «Als Abzweigung anhängen» behält sie.
- **Regler-Spielwiese:** Claude schreibt einmal Regler und Formeln, danach rechnet die App selbst.
- **Moment merken** (☆ oder B): den laufenden Satz merken; auf der Wandtafel unter «Meine Momente», auch als Diashow.
- **Rückblick beim Wiederöffnen:** Nach mindestens 3 Tagen Pause zeigt eine angefangene Lektion «Letztes Mal (vor N Tagen)» mit «Weiter bei Schritt N».
- **Vollbild:** nur Tafel, Text und Bedienung, dazu das Browser-Vollbild, wenn das Fenster es erlaubt.
- **Lektion fertig:** Rückblick auf die Schritte, «Kurz prüfen», nächstes Thema und das Angebot, die Karten in die Wiederholung zu nehmen.
- **Eigene Bilder** als neuen Schritt anhängen, mit Markierungen; «Zeig mir, wo» fragt Stellen auf dem Bild ab.

## Mit Claude an der Tafel

Diese Funktionen rufen Claude auf und antworten mit einer Tafel (Bilder aus [docs/screenshots](docs/screenshots)).

| | |
|---|---|
| ![Frage wird zur Tafel](docs/screenshots/03-frage-an-der-tafel.png) **Frage wird zur Tafel:** Claude beantwortet eine Frage mit Zusatzschritten an der Tafel, als Abzweigung «1a» anhängbar. | ![Was wäre, wenn](docs/screenshots/04-was-waere-wenn.png) **Was wäre, wenn …:** ein Kasten fällt aus, die Tafel zeigt, was betroffen ist. |
| ![Vergleichen](docs/screenshots/05-vergleich.png) **Vergleichen:** zwei Lektionen oder Begriffe in drei Spalten, nur Unterschiede auf Knopfdruck. | ![Roter Faden](docs/screenshots/06-roter-faden.png) **Weg zeigen:** der rote Faden zwischen zwei Lektionen, fehlende Zwischenstücke werden sichtbar. |
| ![Tafel aus dem Kopf](docs/screenshots/07-tafel-aus-dem-kopf.png) **Tafel aus dem Kopf aufbauen:** die Kästen in der richtigen Reihenfolge setzen. | ![Erklär es mir](docs/screenshots/08-erklaer-es-mir.png) **Tafel erklären:** selbst erklären, die Tafel zeigt, was genannt und was ausgelassen wurde. |
| ![Störfall üben](docs/screenshots/09-stoerfall.png) **Störfall üben:** eine Lage aus der Praxis Schritt für Schritt eingrenzen. | ![Fünf-Minuten-Runde](docs/screenshots/10-fuenf-minuten-runde.png) **Fünf-Minuten-Runde:** fällige Karten, eine Tafel und ein Fall, gemischt aus mehreren Lektionen; «Runde beenden» oder Escape. |

**Eigenen Abschnitt gründlich recherchieren:** Eine angehängte Abzweigung («1a») stammt aus dem Wissen der KI und hat keine Quellen. Unter ihrer Tafel steht darum der Knopf «Diesen Abschnitt gründlich recherchieren»: Der Recherche-Task schreibt daraus eine belegte Unterlektion (das Thema der Lektion dient als Blickwinkel), der Abschnitt selbst bleibt unverändert. Danach führt «Belegte Unterlektion öffnen» dorthin, und die Wandtafel zeigt die Verbindung. Nicht bei Kinder-Lektionen, eigenen Unterlagen und Websites.

<img src="docs/bilder/abschnitt-recherchieren.png" alt="Kasten «Diesen Abschnitt gründlich recherchieren» unter der Tafel" width="640">

**Ganze Lektion samt eigenen Abschnitten gründlich recherchieren:** Auch eine Lektion mit eigenen Abschnitten lässt sich mit «Gründlich recherchieren» ganz neu recherchieren. Ein Kasten fragt zuerst nach; dann sichert die App die heutige Fassung, und der Recherche-Task schreibt die Hauptschritte neu, recherchiert jeden eigenen Abschnitt ebenfalls und hängt ihn wieder an den passenden Schritt (sonst ans Ende, nie verloren). Belegte Abschnitte tragen im Inhalt «belegt». Danach: «Frühere Fassung zurückholen» oder «Neue Fassung behalten». Lektionen mit eigenen Bildern bleiben ausgenommen.

<img src="docs/bilder/ganze-lektion-recherchieren.png" alt="Kasten «Neu recherchiert, deine Abschnitte sind dabei» mit «Frühere Fassung zurückholen»" width="640">

**Fragen genauer, ausführlicher und belegt:** Eine Frage in der Lektion steht wörtlich über der Antwort. Darunter sagt ein Satz «So verstanden: …», wie die KI sie aufgefasst hat; passt das nicht, stellt ein Klick auf eine andere Lesart die Frage neu, oder «Frage umformulieren» holt sie zurück ins Feld. Die Antwort kennt den Aufbau der ganzen Lektion und deine früheren Fragen, beantwortet jeden Teil der Frage und darf bis drei Tafel-Schritte lang sein. Sie stammt aus KI-Wissen («nicht belegt»). Angehängt als Abzweigung, lässt sie sich gründlich recherchieren: Der Recherche-Task beantwortet genau die Frage mit Quellen und prüft die schnelle Antwort. Der Kasten zeigt danach das Urteil («Bestätigt», «Korrigiert», «Teilweise bestätigt», «Nicht geklärt») mit einem Satz; eine Korrektur lässt sich in den Abschnitt übernehmen. Unter Einstellungen → Recherche-Task → «Fragen in der Lektion» wählst du: nur schnelle Antwort, Recherche per Knopf (Standard) oder automatisch nach dem Anhängen.

<img src="docs/bilder/frage-verstanden.png" alt="Antwort auf eine Frage mit «So verstanden» und anderen Lesarten" width="640">

<img src="docs/bilder/frage-urteil.png" alt="Kasten mit dem Urteil der Recherche «Korrigiert» und «Korrektur in den Abschnitt übernehmen»" width="640">

## Entdecken und Lernen

| Modus | Was er tut |
|---|---|
| **Entdecken** (Standard) | Frei von Thema zu Thema, ohne Bewertung. Karteikarten zum Durchblättern. |
| **Lernen** | Karteikarten kommen nach 1, 3, 7, 14 und 30 Tagen wieder («Gewusst» / «Nochmals»). Die Wandtafel zeigt, was fällig ist. Dazu die Lernhilfen im Reiter «Üben», einzeln abschaltbar. |

| | |
|---|---|
| ![Karteikarten im Modus Entdecken](docs/bilder/karteikarten.png) **Entdecken:** ein Strich je Karte, Karte mit «Frage» / «Antwort», Vorlesen in der Ecke; ‹ Umdrehen › zum Durchblättern. | ![Karteikarten im Modus Lernen](docs/bilder/karteikarten-lernen.png) **Lernen:** Reiter «Fällig · Alle Karten · Schwierig · Zeig mir, wo» mit Zahlen; grosse Knöpfe «Nochmals» (N) und «Gewusst» (G), darunter der nächste Termin. |

«Karten bearbeiten» und «Neue Karte» stehen in der Fusszeile.


- Eigene Karteikarten schreiben, Karten ändern oder ausblenden; das bleibt auch bei einer neuen Fassung der Lektion.
- Liste der schwierigen Karten; gemischte Wiederholung über alle Lektionen; Multiple Choice wird von der App geprüft.
- Umschalten oben rechts, in jeder Ansicht; gilt sofort.

## Neue Lernideen im Modus «Lernen»

Fünf Ideen, jede mit Beleg und mit Rücksicht auf neurodivergente Menschen (Einstellungen → Lernen). Quellen stehen in `src/lernideen.js` und in `docs/Neuerungen-3.md`.

| | |
|---|---|
| ![Vorhersage vor dem Schritt](docs/bilder/lernen-vorhersage.png) **Vorhersage:** vor einem neuen Schritt fragt die Tafel einmal «Was glaubst du, wie geht es weiter?». Antworten sind Titel aus der Lektion oder ein eigener Satz; ohne Bewertung, überspringbar, standardmässig aus. | ![Tafel wird leerer](docs/bilder/lernen-tafel-leerer.png) **Tafel wird leerer:** Üben-Kachel mit Lücken. Stufe 1 lässt zwei Beschriftungen weg, dann ein Drittel, die Hälfte, die ganze Tafel. Die Stufe steigt nur nach einer sicheren Antwort ohne Hilfe. |
| ![Verwechsler-Training](docs/bilder/lernen-verwechsler.png) **Verwechsler-Training:** Was du im Multiple Choice vertauscht hast, steht nebeneinander. Zweimal richtig, und das Paar verschwindet. | ![Feste Bildsprache](docs/bilder/lernen-bildsprache.png) **Feste Bildsprache:** Daten blau, Prozess orange, Mensch grün, Risiko rot, immer mit Symbol an der Ecke, dazu eine Legende. |
| ![Bildsprache im Design Papier](docs/bilder/bildsprache-paper.png) Dieselbe Bildsprache im hellen Design (angepasste Farben, gleiche Symbole). | ![Merkbild](docs/bilder/lernen-merkbild.png) **Merkbild:** nur auf Wunsch, nur für Auswendiges, auf der Antwortseite einer Karteikarte; nie bei «Klar strukturiert» und «Ruhig und vorhersehbar». |

## Kinder-Modus «Pico»

Ein zusätzlicher Modus für Kinder und Jugendliche, als **Prototyp**. Das Kind hilft der Figur Pico, die «über Nacht etwas vergessen hat», und wiederholt so selbst, in Abständen wie bei den Karteikarten. Keine Punkte, Ranglisten oder Serien. Quellen und Grenzen der Lernmethoden: [docs/Kinder-Modus.md](docs/Kinder-Modus.md).

**Einschalten:** Einstellungen → Lernen → «Weitere Modi» → «Kinder-Modus». Danach steht neben «Entdecken» und «Lernen» der Schalter **«Kinder»** (die Adresse `#kinder` wählt ihn ebenfalls). Schaltest du den Modus aus, während er gewählt ist, gilt wieder «Entdecken».

![Kopfzeile mit den vier Schaltern Entdecken, Lernen, Kinder und Firma](docs/bilder/kopfzeile-vier-modi.png)

**Startseite:** Pico wartet nicht mit einer Frage, das Kind wählt selbst: «Pico fragt», «Quiz», «Karten», «Selber legen» oder «Ansehen». «Picos Wand» zeigt je Thema ein Bild zum Antippen.

![Startseite für Kinder: Pico mit Landschaft, fünf Knöpfe und Picos Wand mit Bildern](docs/bilder/kinder-start.png)

| | |
|---|---|
| ![Quiz mit vier Antworten in Farbe und Form](docs/bilder/kinder-quiz.png) **Quiz:** jede Antwort hat Farbe und Form; ab 9 Jahren stehen Lösung und Grund sofort da. | ![Karte zum Umdrehen](docs/bilder/kinder-karten.png) **Karten:** zuerst überlegen, dann umdrehen. |
| ![Teile in die richtige Reihenfolge legen](docs/bilder/kinder-selber-legen.png) **Selber legen:** Teile in die richtige Reihenfolge tippen, bei Themen mit einem Ablauf. | Quiz, Karten und Selber legen sind freies Üben: Antworten werden nicht gespeichert, Picos Fragen des Tages bleiben gleich viele. |

**Drei Altersgruppen** (Einstellung «Altersgruppe»):

| | |
|---|---|
| ![Pico fragt, drei Antworten](docs/bilder/kinder-6-8.png) **6–8 Jahre:** eine Frage pro Bildschirm, drei grosse Antworten zur Auswahl. Falsch gewählt: «Versuch es nochmal», bis die richtige Antwort gefunden ist. | ![Erklären und vergleichen](docs/bilder/kinder-9-12.png) **9–12 Jahre:** in eigenen Worten erklären (freiwillig), die Lektion zeigt die richtige Antwort, das Kind sagt «Ja, genau so» oder «Noch nicht ganz». Bei der 2. und 5. Frage rät Pico manchmal selbst falsch, das Kind weiss es besser. Gefragt wird nur, was das Kind schon gesehen hat. |
| ![Ehrlicher Spiegel](docs/bilder/kinder-12-18-spiegel.png) **12–18 Jahre: «Ehrlicher Spiegel».** Keine Figur. Vor jeder Antwort die eigene Sicherheit schätzen; am Ende steht je Stufe, wie oft es stimmte («Sicher: 0 von 1 richtig»). | |

**Pro Tag** 3 (6–8), 5 (9–12) oder 7 (12–18) Fragen; danach «Heute geschafft». Pico fragt nur Lektionen, die im Modus «Kinder» entstanden sind (einfache Sprache, immer Schnellversion ohne Recherche und ohne Websuche); wer die übrigen Lektionen auch verwenden will, schaltet «Pico darf auch die übrigen Lektionen verwenden» ein.

**Weiterlernen:** Sind die Fragen des Tages geschafft, fragt Pico «Was zeigst du mir als Nächstes?» und bietet die angefangene Lektion, Folgethemen und ein eigenes Thema an. Neue Lektionen entstehen nach dem Antippen, ohne Grenze am Tag, und öffnen sich ab dem ersten fertigen Schritt; bis dahin steht eine Ratefrage da. Mit Eltern-Sperre steht nur die angefangene Lektion da.

![Pico bietet nach den Fragen neue Themen an](docs/bilder/kinder-weiterlernen.png)

**Drei Anpassungen**, einzeln wählbar und für alle offen (es wird nie nach einer Diagnose gefragt):

- **Kurze Schritte:** kürzere Runde (2, 3 oder 5 Fragen), «noch … Fragen» immer sichtbar.
- **Lesehilfe:** Fragen, Lösungen und Rückmeldungen werden von selbst vorgelesen; mehr Abstand zwischen Buchstaben, Wörtern und Zeilen.
- **Ruhig und vorhersehbar:** wörtliche Sprache ohne Spielgeschichte, Ablauf vorab, Pico rät nicht; kein Ton ohne Knopfdruck.

**Eltern-Sperre** (6–8 und 9–12, Standard aus): «Kinder-Modus mit PIN sperren» mit einer PIN aus 4 Ziffern. Gesperrt bleibt nur Pico; die Kopfzeile zeigt Logo, «Pico» und «Für Eltern». Hinter der PIN: Lernstand des Kindes, «Kinder-Lektion erstellen», «Zur App für Erwachsene», «PIN ändern», «Lernstand des Kindes löschen». Nach 5 falschen Versuchen 1 Minute Pause (danach doppelt); «PIN vergessen?» verlangt 30 Sekunden Warten und einen abgetippten Satz. Gespeichert wird nur ein Prüfwert, nie die PIN. Die Sperre gilt nur in dieser App und ersetzt keine Aufsicht.

| | |
|---|---|
| <img src="docs/bilder/kinder-sperre-pin.png" alt="PIN-Abfrage auf dem Handy" width="300"> **PIN-Abfrage:** Die Kopfzeile zeigt nur Logo, «Pico» und «Für Eltern». Ohne die 4-stellige PIN bleibt das Kind bei Pico. Nach 5 falschen Versuchen folgt eine Pause; «PIN vergessen?» verlangt 30 Sekunden Warten und einen abgetippten Satz. | ![«Für Eltern» mit Lernstand des Kindes](docs/bilder/kinder-sperre-eltern.png) **«Für Eltern»:** der Lernstand des Kindes (eigener Lernstand «Kind», getrennt von den Karteikarten) und die Knöpfe für Kinder-Lektion, App für Erwachsene, PIN ändern und Löschen. Nach 5 Minuten ohne Eingabe ist wieder gesperrt. |
| ![Einstellung «Kinder-Modus mit PIN sperren»](docs/bilder/kinder-sperre-einstellung.png) **Einstellung:** «Kinder-Modus mit PIN sperren» unter «Weitere Modi», nur für die Altersgruppen 6–8 und 9–12. | |

**Lernstand des Kindes:** Was das Kind bei Pico lernt, bleibt getrennt von den eigenen Karteikarten («Eigener Lernstand», Standard); wahlweise gemeinsam wie früher.

![Einstellungen: Weitere Modi](docs/bilder/kinder-einstellungen.png)

**Grenzen, ehrlich:**

- Das ist ein Prototyp und **kein abgeschlossener Kinderbereich**: Einstellungen, Wandtafel und die übrige App bleiben erreichbar. Kinder bis 12 nicht allein lassen.
- Die Eltern-Sperre gilt nur in dieser App (kein Schutz gegen Fachleute) und ersetzt keine Aufsicht.
- Die App prüft die Antworten nicht selbst; bei 9–12 und 12–18 urteilt das Kind. Die Beschreibung der Lernmethoden nennt, was die Forschung stützt und was eigene Festlegung ist.

## Firmen-Modus (Vorführung)

Eine **Vorführung** für Firmenkunden, kein fertiges Produkt: «Behalten-Nachweis statt Teilnahme-Nachweis». Alle Zahlen, Namen und Unterlagen sind **erfunden** («Muster AG»), nichts wird gespeichert oder ausgewertet.

**Einschalten:** Einstellungen → Lernen → «Weitere Modi» → «Firmen-Modus». Danach steht der Schalter **«Firma»** in der Kopfzeile (Adresse `#firma`). Die Ansicht ist auch auf Englisch; eine Vorführdatei ohne App liegt unter `demo/firma/index.html` (nur deutsch).

![Firma: Team-Übersicht mit geschätzter Haltbarkeit](docs/bilder/firma-team.png)

Fünf Reiter:

- **Team-Übersicht:** geschätzte Haltbarkeit des Wissens je Team und Thema, mit Zahl und Stufe (nicht nur Farbe). Gruppen unter 5 Personen werden nie ausgewertet.
- **Auffrischung:** drei kurze Fallfragen aus dem Alltag.
- **Behalten-Nachweis:** Ablauf der Gruppe ohne Namen; Ergebnisse von Gruppen nur in Stufen («über 80 %»), damit keine Restgruppe erkennbar wird. Als Beispieldatei speicherbar.
- **Unterlagen:** so würde der Import von PDF und Wiki-Seiten mit Freigabe durch eine Fachperson aussehen.
- **Forschung:** Nutzen, geplante Anpassungen und Belege, je mit Quelle und Grenze.

| | |
|---|---|
| ![Firma: Behalten-Nachweis](docs/bilder/firma-nachweis.png) | <img src="docs/bilder/firma-handy.png" alt="Firma auf dem Handy mit vier Schaltern" width="300"> |

**Grenzen:** Alle Prozentwerte sind Beispielwerte; ein geprüftes Schätzmodell für Teams gibt es nicht. Was es noch nicht gibt, steht als «So würde es aussehen» oder «Geplant». Der Nachweis ist kein Audit-Versprechen: Ob eine Prüfstelle ihn anerkennt, ist im Einzelfall zu klären.

## Stimme und Sprachbefehle

- **Claude-Stimme** (Weich, Luftig, Klar oder Rund) im Hauptfenster von Claude Desktop und in Chrome; sonst die **eingebaute Stimme** des Systems. Bei Limit oder Ausfall springt die eingebaute ein (abschaltbar); der Grund steht oben in der Lektion.
- Sprechtempo, Stumm, «Am Stück anhören», Pause bei Demos; ein Tempowechsel startet die Lesung nicht neu.
- **Satz und Tafel:** Erzählmodus (der Satz steht am Kasten, mit Bewegung), Ruhig oder Klassisch (Satz für Satz).
- **Sprachbefehle** (Einstellungen → «Stimme und Wiedergabe», dann Knopf «Hören» oder Taste H): «weiter», «zurück», «nochmal», «stopp», «los», «langsamer», «schneller», «anders erklären», «einfacher», «merken», «stumm», «Ton an», «Was ist …?». Nur wo das Diktat geht (Chrome, Claude Desktop). Mit der Claude-Stimme hält das Vorlesen an, solange «Hören» an ist; freihändig geht es mit der eingebauten Stimme.

## Recherche und Warteschlange

Ein **geplanter Task** in Claude (Connector «Claude Code Remote») recherchiert Aufträge aus der Warteschlange und schreibt die Lektion mit Quellen neu.

- **Aufträge:** «Gründlich recherchieren», «Aktualisieren», «Nur Probleme und Praxis prüfen» (Schritte, Bilder und Fortschritt bleiben), Lektionen aus Website oder PDF, «Alle Lektionen erneuern» (mit «Wozu?»).
- **Start:** Ein neuer Auftrag startet den Task sofort. Einstellungen → «Recherche-Task»: «Neue Lektion zu einem Thema» (Schnell oder Gründlich), «Nur von Hand» (Standard) oder «Automatisch» (alle 3 Stunden von 7 bis 22 Uhr). «Jetzt abarbeiten» erledigt die ganze Warteschlange Lauf um Lauf, solange das Fenster offen ist. Jeder Lauf erledigt einen Auftrag.
- **Quellen:** Hersteller, Wissenschaft und renommierte Fach-Blogs, mit Belegen pro Aussage («stützt Schritt 2, 5 · Probleme»). Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora zählen nie als Beleg. Bei Cloud-Themen ist eine Quelle älter als 12 Monate markiert.
- **Schutz vor Propaganda und Desinformation:**
  - Eine feste Sperrliste staatlich gelenkter Propaganda-Medien und bekannter Desinformationsseiten zählt nie als Beleg, auch nicht als Unterseite, Übersetzung oder archivierte Kopie.
  - Eigene Listen unter Einstellungen → «Quellen der Recherche»: «Immer vertrauen» und «Nie verwenden» (gilt sofort für alle Lektionen).
  - **Zwei unabhängige Belege** für jede tragende Aussage, ohne Ausnahme: Jede einzelne Quelle zählt als eine, auch Hersteller, Behörde und Wissenschaft. Dieselbe Agenturmeldung (Reuters, AP, AFP, dpa, Keystone-SDA …), Pressemitteilung oder Studie auf mehreren Seiten zählt als eine Quelle. Politik und Zeitgeschehen erkennt die App am Thema und lässt sie immer streng recherchieren.
  - **Warnzeichen:** Seiten mit zwei oder mehr Warnzeichen (alarmierende Sprache, Feindbilder, kein Impressum, einseitig, Kampagnen-Muster, Werbung als Bericht) schliesst der Task aus.
  - **Ampel:** Im Reiter «Quellen» stehen «N von M Schritten belegt» mit einem Strich je Schritt und «N belegt · N unsicher · N nicht belegt». Jede Quelle ist eine Zeile mit Punkt für die Glaubwürdigkeit, Marken (Hersteller, Fachblog, «deine Vertrauensliste»), Datum und was sie belegt; darunter «N Quellen ausgeschlossen» mit Grund (ohne Link auf die Seite).

![Quellen mit Ampel und ausgeschlossenen Quellen](docs/bilder/quellen.png)

- **Neufassung mit Grund:** Hat eine Änderungsprüfung die Lektion neu geschrieben, steht im Kopf «Neu geschrieben am … · N Gründe» mit bisheriger Aussage, neuer Aussage und Quelle.
- **Eigene Unterlage prüfen:** Eine Lektion aus eigenem Text, PDF oder Screenshot lässt sich gegen Hersteller-Quellen prüfen. Ins Web gehen nur die Suchbegriffe, die du bestätigst. Ergebnis: «N Stellen veraltet» mit «In der Unterlage / Heute / Quelle», oder «Keine veraltete Stelle gefunden».
- **Verbrauch dieser App:** Einstellungen → «Daten und Technik»: Claude-Aufrufe und ungefähre Tokens je Funktion, 7 oder 30 Tage, dazu die Aufträge des Tasks.

## Einstellungen

Was vom Standard abweicht, trägt links einen Strich und «Geändert (Standard: …) Zurücksetzen». Links die Abschnitte mit Suchfeld (Aussehen, Lernen, Neue Lektionen, Stimme, Recherche-Task, Quellen, Daten und Technik); der Abschnitt, in dem du liest, ist hervorgehoben. Die Suche springt zur passenden Einstellung und klappt Eingeklapptes auf, Enter zum nächsten Treffer. Rechts Gruppen als Karten: Name links, Wert rechts, Schalter, Umschalter für Textgrösse und Sprechtempo, Farbmuster für das Design. Auf dem Handy zuerst die Übersicht der Abschnitte, «‹ Einstellungen» führt zurück. Jede Änderung wird sofort gespeichert.

![Einstellungen](docs/bilder/einstellungen.png)

- **Aussehen:** Design, Textgrösse (Normal, Gross, Sehr gross), Kopf der Wandtafel (Kompakt oder Ausführlich), Sprache der Bedienoberfläche, «Ruhige Darstellung» (keinerlei Bewegung), Animationen einzeln.
- **Neue Lektionen:** Vorwissen, Interessen, «Fragebogen ausfüllen», Länge, Sprache.
- **Lernen:** Modus, Version «Klar strukturiert» (eindeutige, wörtliche Sprache, fester Aufbau, ruhige Darstellung; für Lernende im Autismus-Spektrum optimiert) oder «Standard», Lernhilfen einzeln.
- **Daten und Technik:** Sicherung, «Alle Lektionen erneuern», Lektionen übersetzen, «App aktualisieren», Verbrauch, Zustand des Fensters und Protokolle.

**Designs:** Kreidetafel mit Holzrahmen und Kreideschrift (oben links); Schiefertafel, fleXunite, Dunkel und Hell im Stil «Klar»: eine Karte mit Haarlinie statt Holzrahmen, Systemschrift. Dazu «Automatisch» nach dem System.

![Fünf Designs](docs/bilder/designs.png)

**Sprache:** Bedienoberfläche Deutsch oder Englisch. Bestehende Lektionen lassen sich übersetzen (Hinweis in der Lektion, Menü ⋯ oder alle auf einmal); Fortschritt, Karten, Bilder und Quellen bleiben.

**Fragebogen «Was du schon kannst»:** fünf kurze Fragen (Rolle, Gebiete, wie gut, Hobbies, Art der Erklärung), jede überspringbar. Die Zusammenfassung lässt sich ändern und erst dann in «Vorwissen» und «Interessen» übernehmen. Die Einladung erscheint in der Zeile «Heute» («Später», «Nicht mehr fragen»).

| | |
|---|---|
| ![Einladung zum Fragebogen](docs/bilder/fragebogen-einladung.png) | ![Fragebogen, erste Frage](docs/bilder/fragebogen.png) |

**Sicherung:** «Sicherung herunterladen» und «Sicherung einlesen» (Knopf). Enthält Lektionen, eigene Bilder, Notizen, eigene Karten, Auswahlfragen, Wandtafel, Fortschritt samt Kartenstand, offene Warteschlange, Tipps und Einstellungen. Die Lektionen liegen in der Datenbank des Artifacts, nicht in diesem Repository; weitergeben geht nur über eine Sicherungsdatei.

**Anleitung in der App:** Der Knopf «i» blendet «So funktioniert die App» ein, in sechs Abschnitten zum Aufklappen, mit allen Tastenkürzeln.

<img src="docs/bilder/anleitung.png" alt="Anleitung in der App" width="640">

## Auf dem Handy

Auf schmalen Fenstern rückt alles in eine Spalte. Oben stehen nur «Lernstudio», Entdecken · Lernen und das Menü «…»; unten eine Leiste mit **Wandtafel, Lektion, Karteikarten und Einstellungen**. «Neue Lektion» wird ein Plus-Knopf, der Umschalter zeigt nur Symbole, Merken und Vollbild wandern ins Menü ⋯, die Reiter rollen seitlich. Die Karte lässt sich verschieben. Startet die Wiedergabe, wird der Kopf der Lektion kürzer; «Details» öffnet ihn wieder (abschaltbar unter «Stimme»).

<img src="docs/bilder/handy-wandtafel.png" alt="Wandtafel auf dem Handy" width="300"> <img src="docs/bilder/handy-lektion.png" alt="Lektion auf dem Handy" width="300">

## Voraussetzungen und Grenzen

- Läuft nur in Claude; jede Person braucht ein eigenes Claude-Konto mit bezahltem Plan und ihre eigene Kopie der App.
- Die Claude-Stimme und das Mikrofon gibt es im Hauptfenster von Claude Desktop und in Chrome, nicht im Fenster der installierten Mac-App. Dort spricht die eingebaute Stimme von macOS.
- In claude.ai beendet die Seite das Browser-Vollbild, während die Claude-Stimme spricht; dann hilft das Vollbild des Browsers selbst (Windows F11, macOS Ctrl+Cmd+F).
- Bilder aus Hersteller-Dokumentationen lassen sich nicht automatisch holen; eigene Screenshots funktionieren.
- Die Sicherung enthält eigene Bilder als Text in der Datei; mit vielen Bildern wird sie entsprechend gross.
- Lektionen aus Claude-Wissen können veraltet sein. Die App kennzeichnet sie als «Schnellversion».

## Aufbau

Kein Build-Schritt: `index.html` lädt die ES-Module aus `src/` direkt.

| Datei | Aufgabe |
|---|---|
| `src/app.js` | Start, Zustand, Wechsel zwischen den Ansichten, Wandtafel, Verdrahtung aller Teile |
| `src/lesson-view.js`, `src/lesson-parts.js` | Ansicht «Lektion»; für sich stehende Teile (aktuelle Probleme, «In der Praxis», Spickzettel, Rückverweise) |
| `src/settings-view.js` | Ansicht «Einstellungen» |
| `src/listview.js`, `src/paths.js` | Lektionen als Liste; Lernpfade und Rückverweise |
| `src/practice-view.js`, `src/sheet.js` | Kasten «In der Praxis»; Spickzettel |
| `src/share.js`, `src/share-view.js` | Lektion als eigenständige Datei teilen (Datei mit Player; Kasten «Teilen») |
| `src/review.js` | Wiederholen nach Abstand (Fächer und Fälligkeit) |
| `src/schema.js` | Lektionsformat prüfen und bereinigen (`validateLesson`, `sceneOf`) |
| `src/generate.js` | Prompts und Erzeugung von Lektionen, Tipps und Bildschritten |
| `src/scene.js`, `src/icons.js` | Tafelbild zeichnen, Zeiger, Ablauf-Animation |
| `src/player.js` | Schritt-Ablauf: zeichnen, sprechen, spulen, Auto-Play |
| `src/voice.js` | Claude-Stimme, eingebaute Stimme, stumm |
| `src/demo.js` | Demos «Probier es aus» |
| `src/ask.js` | Fragen und Diktat |
| `src/map.js` | Wandtafel: Anordnung, Zeichnen, Verschieben |
| `src/store.js` | Datenbank: Lektionen, Netz, Fortschritt, Einstellungen, Warteschlange, Sicherung, Eigenes pro Lektion, Teil-Aktualisierung |
| `src/extras.js`, `src/notes-view.js`, `src/card-editor.js`, `src/cards-view.js` | Notizen und eigene Karteikarten (Sammlung `extras`) |
| `src/mc.js` | Multiple Choice: Auftrag an Claude, Prüfung der Antwort, Anzeige (Fragen liegen in `extras/{lessonId}.quiz`) |
| `src/selftest.js`, `src/week.js`, `src/backup.js` | Selbsttest, Wochenrückblick, Bilder in der Sicherung |
| `src/images.js`, `src/imageview.js`, `src/editor.js` | eigene Bilder, Bildschritte, Markierungen bearbeiten |
| `src/cards.js`, `src/quiz.js` | Karteikarten und «Zeig mir, wo» auf Screenshots |
| `src/queue.js`, `src/sources.js` | Warteschlange, Eingaben einordnen, PDF lesen |
| `src/i18n.js`, `src/i18n-en.js` | englische Bedienoberfläche: Übersetzer und Wörterliste |
| `task/build-prompt.js` | erzeugt den Text für den geplanten Task (`task/queue-prompt.md`) |
| `styles.css` | Darstellung und Designs |

Eine Lektion ist ein JSON-Dokument: Schritte mit einem Tafelbild auf einem Raster von 6 × 4 Feldern, gesprochenen Zeilen, optional Demo, Befehlen und Ablauf, dazu Begriffe, Karteikarten, Tipps und bekannte Probleme. Das Format steht in `src/generate.js` (`LESSON_FORMAT`, `LESSON_RULES`).

Sicherheitsregeln im Code: Werte von Claude oder aus der Datenbank werden nie als Markup eingesetzt (nur `textContent`), Links nur mit `https://`.

## Entwickeln

```
npm install
npm test
```

- Tests laufen mit Node 22 und jsdom (`node --test tests/*.test.js`).
- `npm run lint` prüft mit ESLint (kommt mit `npm install`) auf unbekannte Namen. Nach dem Verschieben von Code zwingend, weil die Tests nicht jeden Pfad ausführen.
- Regel: Eine neue Funktion kommt als eigene Datei mit eigenen Tests; `src/app.js` verdrahtet nur. Ansichten bekommen alles, was sie brauchen, als ein Paket (`ctx`); Werte, die sich ändern, als Abfrage- oder Setzfunktion, nie als Kopie. `tests/structure.test.js` hält die Grösse von `app.js` und `lesson-view.js` fest: Wird die Grenze erreicht, wird ausgelagert, nicht die Grenze erhöht.
- `tests/smoke/` enthält Durchläufe im Browser (Playwright mit Chrome), mit nachgestellten Claude-Fähigkeiten.
- Nach Änderungen an `src/generate.js` oder `task/build-prompt.js` den Task-Text neu erzeugen: `node task/build-prompt.js <slug> > task/queue-prompt.md`, dann den geplanten Task aktualisieren.


### Bilder neu erzeugen

```
pip install playwright pillow
python3 tests/smoke/readme_bilder.py            # alle Bilder nach docs/bilder
python3 tests/smoke/readme_bilder.py /tmp/b lektion poster   # nur einzelne
```

Das Skript startet die App mit nachgestellten Claude-Fähigkeiten (Datenbank, Antworten, Stimme) und den Beispieldaten aus `tests/smoke/beispiel_daten.py`. Nur erfundene IT-Themen, keine echten Lektionen.

Die Bilder der Lernideen (`lernen-*`, `bildsprache-paper`) erzeugt `node tests/smoke/lernideen_bilder.cjs` (Playwright, erfundene Beispieldaten).

Die Bilder der beiden Modi (`kinder-*` mit den drei `kinder-sperre-*` zur Eltern-Sperre, `firma-*`, `kopfzeile-vier-modi`) erzeugt `node tests/smoke/modi_bilder.cjs` (Playwright, Pillow optional); eigene Beispieldaten im Skript.

## Dokumente

- [EINRICHTUNG.md](EINRICHTUNG.md): eigene Kopie einrichten
- `docs/superpowers/specs/`: ursprüngliche Entwürfe (in Teilen überholt)
- `docs/abnahme.md`: Abnahme der ersten Fassung
- `docs/Stand-und-Bedienung.md`: Bedienung im Detail
- `docs/Neuerungen-3.md`: alle Änderungen seit PR 99, mit PR-Nummer
- `docs/Technik-und-Verlauf.md`: Technik, Veröffentlichen, Fehlersuche
- `docs/Uebergabe.md`: Stand der Arbeit und offene Punkte

## Stand

Automatisch getestet und von unabhängigen Reviews durchgesehen. Privates Projekt ohne Gewähr und ohne Support.
