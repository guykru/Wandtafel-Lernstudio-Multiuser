# Beschriftung von Rahmen auf der Tafel – Design

Stand: 3.12.2026, freigegeben von Guy (Variante A mit Rückfall auf B). Mockup: `docs/mockups/rahmen-beschriftung/index.html` (https://claude.ai/artifact/XBkKqfwZgEtWEV1Hk17jvY).

## Anlass

Guy hat in einer Lektion ein Tafelbild gemeldet: Der Rahmen «Header» (Typ `group`, gestrichelt) schreibt seine Beschriftung oben in die Mitte; der Kasten «x-api-key» reicht bis dorthin und überdeckt die Schrift. Ausserdem liegt die Rahmenlinie genau auf dem Kasten und verschwindet.

Ursache (`src/scene.js`):
- `rectOf` gibt Rahmen und Kästen derselben Rasterzelle dasselbe Rechteck (Innenabstand `PAD` = 12).
- `renderScene` setzt die Beschriftung eines Rahmens immer bei `cx, b.y + 24`, mittig, ohne die Kästen darin zu beachten.

## Ziel

Die Beschriftung eines Rahmens ist nie von einem Element verdeckt, und die Rahmenlinie bleibt sichtbar. Ohne neue Bewegung, für alle bestehenden Lektionen, ohne Neuerzeugen.

## Festlegungen

1. **Rahmen 8 px grösser:** Ein `group` liegt 8 px ausserhalb seiner Rasterzellen (auf allen Seiten, also `PAD - 8` = 4 px vom Zellrand). Kästen behalten ihr Rechteck. Damit liegt die gestrichelte Linie nie auf einem Kasten.
2. **Variante A – freie Lücke:** Oben im Rahmen wird das Band der Beschriftung betrachtet (Höhe einer Zeile, rund 30 px ab der Oberkante der Rasterzelle). Hindernisse sind alle Elemente vom Typ `box`, `icon` und `label`, deren Rechteck dieses Band schneidet und waagrecht im Rahmen liegt. Andere Rahmen und Pfeile zählen nicht. Aus der Breite des Rahmens minus Hindernisse entstehen freie Abschnitte. Der breiteste Abschnitt gewinnt; die Beschriftung steht dort **linksbündig**, 16 px vom linken Ende des Abschnitts (Rahmenrand oder rechter Rand des Hindernisses).
3. **Passt nicht:** Reicht der breiteste Abschnitt nicht für die Beschriftung bei Mindestgrösse (geschätzt mit `estWidth` und dem Faktor der kleinen Beschriftung; Kürzen auf «…» ist erst in Variante B erlaubt), gilt **Variante B**.
4. **Variante B – Titelzeile:** Die Beschriftung steht oben links im Rahmen (16 px vom linken Rand). Alle Hindernisse aus Punkt 2 rücken um 26 px nach unten und werden um 26 px niedriger (Breite unverändert). Das gilt in `layoutScene`, damit Pfeile, Zeiger, Zoom, Ablauf, die Markierungen der Unterlagen-Prüfung, Spickzettel und Gesamtbild dieselben Rechtecke nutzen. Ist ein Kasten dann zu niedrig, greift die vorhandene kompakte Darstellung.
5. **Lesbarkeit:** Die Beschriftung bleibt einzeilig wie heute; `room` ist die Breite des gewählten Abschnitts (in B die Rahmenbreite minus 32). `fitLabels` im Browser darf weiterhin verkleinern bzw. stauchen.
6. **Keine Bewegung neu.** Ruhige Modi unverändert.
7. **Gleiches Ergebnis bei gleicher Szene** (keine Zufälle, keine Messung im Browser für die Wahl der Variante), damit Tests und mehrere Fenster übereinstimmen.

## Nicht Teil

- Kein neues Feld im Schema, kein geänderter Prompt. Lektionen bleiben, wie sie sind.
- Keine Änderung an Kästen ausserhalb von Rahmen.

## Für den Bau offen (darf Claude Code entscheiden)

- Genaue Höhe des Bands und Grundlinie der Beschriftung, solange nichts überlappt (im echten Chrome nachmessen).
- Verschachtelte Rahmen: Ein Rahmen, der einen anderen ganz enthält, darf die Beschriftung des inneren nicht verdecken; Rahmen sind keine Hindernisse.
- Gleich breite Abschnitte: der linke gewinnt.
