# Wandtafel Lernstudio – Teil 2: Eigene Bilder und Klick-Rundgänge (Design)

Stand: 28.11.2026 · Status: von Guy freigegeben (alle Punkte einzeln bestätigt)

## Zweck und Warum

Guy lernt über das Auge. Bisher zeigt die Tafel nur Zeichnungen. Er will mit seinen eigenen Screenshots lernen, vor allem aus Admin-Portalen: sehen, was wo ist, und sich durchklicken wie in einer Produktdemo.

## Ziele

1. **Ein Screenshot, kein Thema nötig:** Guy lädt einen einzelnen Screenshot hoch. Die App erkennt das Thema selbst und baut eine Übersichtslektion zu allem, was darauf zu sehen ist. (Von Guy verlangt.)
2. **Mehrere Screenshots mit Thema:** Beim Erstellen einer Lektion lädt Guy bis zu 8 Screenshots mit hoch; Claude ordnet sie ein und erklärt sie. (Von Guy gewählt: Weg a.)
3. **Nachträglich:** In einer bestehenden Lektion hängt Guy ein Bild als neuen Schritt an. (Von Guy gewählt: Weg b.)
4. **Bildschritt im normalen Ablauf:** Ein Bild erscheint als eigener Schritt; Stimme, Weiter/Zurück, Auto-Play und Fortschritt funktionieren wie überall. Tafelbilder und Screenshots lassen sich mischen. (Von Guy bestätigt.)
5. **Klicken:** Info-Punkte auf dem Bild zeigen beim Klick eine Erklärung. Bei mehreren Bildern führt eine Hauptstelle zum nächsten Schritt; ein Klick daneben zeigt einen kurzen Hinweis. (Von Guy bestätigt.)

## Nicht-Ziele

- Bilder aus dem Internet oder aus PDFs übernehmen.
- Bilder erzeugen lassen.
- Der geplante Task verarbeitet keine Bilder.
- Bildbearbeitung (Zuschneiden, Schwärzen) in der App.

## Anti-Ziele

- Ein Screenshot löst viele Claude-Aufrufe auf einmal aus (Anfragegrenze, ungewollte Lektionen).
- Eine Recherche oder Aktualisierung ersetzt eine Lektion und Guys Bilder gehen verloren.
- Markierungen liegen daneben und lassen sich nicht korrigieren.
- Ein vertraulicher Screenshot geht an Claude, ohne dass Guy das vorher gesehen hat.

## Rahmenbedingungen (geprüft)

- `assets`: speichert hochgeladene Bilder privat (bis 20 MB pro Datei), liefert `id` und `url`; die `url` darf als Bildquelle dienen. Nur der Besitzer und Editoren bekommen die Fähigkeit; fehlt sie, ist die Bildfunktion ausgeblendet.
- `sample` mit Bildern: Die App muss `sample: {images: true}` deklarieren. Guy wird einmal neu um Erlaubnis gefragt, mit dem Hinweis, dass die App Bilder an Claude senden kann. `sample.limits().images` nennt Höchstzahl, Dateigrösse und Typen; fehlt der Eintrag, kann dieses Fenster keine Bilder senden.
- Claude bekommt Bilder auf etwa 1,2 Megapixel verkleinert. Kleine Schrift in grossen Screenshots ist dann nicht sicher lesbar, und Positionen sind Schätzungen.
- Fremde Bildadressen sind gesperrt; Bilder kommen nur über Datei-Auswahl oder Ablegen.

## Ansätze

**A – Bildschritt im bestehenden Lektionsformat (gewählt).** Ein Schritt bekommt statt einer Szene ein Bild mit Markierungen. Die Engine zeigt für diesen Schritt das Bild mit anklickbaren Flächen. Ein Ablauf, ein Format, ein Speicher. Der geplante Task bleibt unberührt.

**B – Rundgänge als eigene Sache neben den Lektionen.** Eigene Ansicht, eigener Speicher, eigener Abspieler. Mehr Code, zwei Abläufe, und es widerspricht dem bestätigten «Bildschritt im normalen Ablauf». Verworfen.

**C – Screenshots als Tafelzeichnung nachbauen lassen.** Kein echtes Bild, ungenau, verliert genau das, was Guy sehen will. Verworfen.

## Aufbau

### Format (abwärtskompatibel, weiter schemaVersion 1)

Ein Schritt kann zusätzlich tragen:

```
"image": { "assetId": "…", "alt": "kurze Beschreibung",
           "spots": [ { "id": "s1", "x": 12, "y": 30, "w": 20, "h": 8,
                        "label": "Host pools", "text": "Erklärung in 1–2 Sätzen", "next": false } ] }
```

- `x, y, w, h` sind Prozent der Bildbreite bzw. -höhe (0–100). Markierungen ausserhalb des Bildes werden beim Prüfen entfernt.
- Höchstens eine Markierung pro Bildschritt hat `next: true` (die Hauptstelle).
- `lines[].reveal` darf Markierungs-ids nennen: Beim Vorlesen einer Zeile blinken diese Stellen auf.
- Ein Bildschritt hat keine Szene und keine Demo.

### Screenshot ohne Thema (Ziel 1)

Ein Claude-Aufruf mit dem Bild. Die Antwort ist eine Lektion: Schritt 1 ist der Bildschritt mit einem Info-Punkt pro erkanntem Bereich; danach normale Tafelschritte zu den Zusammenhängen; jeder erkannte Bereich ist ein Begriff zum Vertiefen. Vertiefungslektionen entstehen erst beim Anklicken. Der Titel kommt von Claude.

### Mehrere Screenshots mit Thema (Ziel 2)

Die Bilder gehen in Upload-Reihenfolge mit dem Thema an Claude. Claude verteilt sie auf Bildschritte, mischt Tafelschritte dazwischen und setzt pro Bild die Hauptstelle, die zum nächsten führt.

### Bild nachträglich anhängen (Ziel 3)

In der Lektion gibt es «Bild hinzufügen». Das Bild wird ein neuer Schritt nach dem aktuellen. Claude schlägt Erklärung und Markierungen vor, mit dem Inhalt der Lektion als Zusammenhang.

### Bearbeiten-Modus (von Guy bestätigt)

Pro Bildschritt: Markierungen mit der Maus verschieben und in der Grösse ändern, löschen, neue setzen, Beschriftung und Erklärung ändern, Hauptstelle wählen, den Bildschritt löschen. Speichern schreibt die Lektion. Auch per Tastatur bedienbar (Pfeiltasten verschieben die gewählte Markierung).

### Vertrauliches (von Guy bestätigt)

Beim Auswählen eines Bildes steht ein Hinweis: «Das Bild wird privat in der App gespeichert und zum Erklären an Claude gesendet.» Bei Ziel 2 und 3 gibt es pro Bild die Wahl «nicht an Claude senden»; dann entsteht ein leerer Bildschritt, den Guy im Bearbeiten-Modus selbst beschriftet. Bei Ziel 1 entfällt die Wahl, weil Claude das Bild sehen muss.

### Grenzen (von Guy bestätigt)

Bis zu 8 Bilder pro Lektion, PNG, JPEG oder WebP, sonst die kleinere Grenze der Plattform. Bilder über 2000 Pixel Kantenlänge werden vor dem Speichern verkleinert.

### Weitere Entscheide von Claude

- Lektionen mit Bildschritten zeigen «Gründlich recherchieren» und «Aktualisieren» nicht, damit der Task sie nicht ersetzt.
- Wird eine Lektion gelöscht, werden ihre Bilder mitgelöscht. Wird nur ein Bildschritt gelöscht, ebenfalls.
- Ohne `assets` oder ohne Bild-Erlaubnis bleibt die App wie bisher; die Bildfunktionen sind dann ausgeblendet, mit einer Zeile Erklärung unter «Profil» (Statusanzeige).
- Die Markierungen sind echte Knöpfe mit Beschriftung, also auch per Tastatur und Screenreader erreichbar.

## Abnahme

- Ein einzelner Portal-Screenshot ohne Thema ergibt eine Lektion, deren erster Schritt das Bild mit Info-Punkten zeigt; ein Klick auf einen Punkt zeigt die Erklärung; ein Begriff erzeugt eine Vertiefungslektion.
- Drei Screenshots mit Thema ergeben einen Rundgang: Klick auf die Hauptstelle führt weiter, Klick daneben zeigt den Hinweis.
- Eine verschobene Markierung liegt nach dem Neuladen an der neuen Stelle.
- Ein Bild mit «nicht an Claude senden» löst keinen Claude-Aufruf mit Bild aus.
- Lektion löschen entfernt auch ihre Bilder.

## Dem Bauenden überlassen

- Wortlaut der Prompts, Darstellung der Markierungen, genaue Bedienung des Bearbeiten-Modus, Verkleinerungsverfahren.
