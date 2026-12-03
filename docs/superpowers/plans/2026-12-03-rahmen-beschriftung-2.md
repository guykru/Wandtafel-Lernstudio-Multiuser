# Rahmen, Teil 2, und Pfeile über Text – Plan

> Umsetzung durch Claude Code (Entscheid Guy 3.12.2026), nativ in einer Sitzung, danach unabhängiger Prüfer (Opus).

**Ziel:** Verschachtelte Rahmen klar getrennt (Beschriftung je im eigenen Rahmen, Linien nie zusammen), in B rückt nur, was ganz im Rahmen liegt, und keine Pfeillinie läuft durch Text.

**Design:** `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-2-design.md` (verbindlich; baut auf Teil 1 und PR 114 auf), Mockup `docs/mockups/rahmen-beschriftung/teil2.html`, Fehlerbild `fehler-pfeil-ueber-text.png`.

## Festlegungen beim Bau

- **Verschachtelt** heisst: die Zellen des inneren Rahmens liegen ganz in denen des äusseren (gleiche Zellen: der spätere in der Szene ist innen). Eltern = der kleinste umfassende Rahmen.
- **Abstand der Linien (Punkt 2):** je Seite. Teilt ein Rahmen eine Kante mit seinem Eltern-Rahmen, liegt seine Linie dort um einen Schritt weiter innen; sonst wie bisher 4 px vom Zellrand (8 px ausserhalb der Kästen). Schritt 6 px; hat die Szene an einer Kante mehr als eine innere Ebene (K), Schritt 6/K (K = 2: 3 px). Die innerste Linie liegt damit nie näher als 2 px am Kasten (Design: «innerer 2 px ausserhalb»). Ab K = 3 wird der Schritt kleiner als 3 px: melden (offener Punkt).
- **Reihenfolge:** Rahmen von aussen nach innen (Tiefe, dann Reihenfolge der Szene). Hindernisse im Band eines Rahmens: Kästen, Symbole, Texte, **innere Rahmen über ihre ganze Breite**, schon gesetzte Beschriftungen anderer Rahmen.
- **B (Punkte 1 und 3):** rückt nur Elemente, die waagrecht ganz im Rahmen liegen und im Band beginnen, auch innere Rahmen (26 px tiefer, 26 px niedriger); ihr Inhalt der obersten Reihe rückt mit, weil er im selben Band liegt. Ein innerer Rahmen bestimmt danach seine eigene Beschriftung in seinem verschobenen Band (kann selbst B auslösen). Alles andere bleibt und ist Hindernis; die Beschriftung nimmt den ersten passenden freien Abschnitt von links.
- **Pfeile unter Text (Punkt 4):** Ebenen im SVG: zuerst alle Pfeile, dann Rahmen, Kästen/Symbole, Texte. Texte bleiben in ihrem Element (`data-el`, Aufdecken, Hervorheben, Tab-Reihenfolge unverändert). Jeder Text der Tafel bekommt die Klasse `halo`: `stroke` in der Farbe der Fläche dahinter (Tafel bzw. Füllung des Kastens und seiner Zustände), `paint-order: stroke`, 4 px. Druck: weisser Halo.

## Aufgaben (je Test zuerst, rot → grün)

1. `tests/scene-rahmen-2.test.js`: innere Rahmen als Hindernis (A), B mit innerem Rahmen samt Inhalt, Linienabstände 6 / 3 px, gleiche Zellen, teilweise im Rahmen bleibt stehen, gleiche Szene gleiches Ergebnis. Umsetzen in `src/scene.js` (`layoutScene`).
2. Reihenfolge im SVG und Klasse `halo` (Test), CSS in `styles.css` (Test liest die Regel und die Druckregel). Umsetzen in `renderScene`.
3. Chrome: fünf Designs, 1200 / 390 px, ruhig; Erzählmodus mit Bewegung; Spickzettel-Druck (`emulate_media print`). Kriterien: keine Beschriftung überlappt ein Element, keine Pfeillinie sichtbar durch Text (Pfeil-Bbox vs. Text-Bbox nur mit Halo und Text darüber), keine Rahmenlinie auf Kasten oder anderer Rahmenlinie, keine neue Bewegung.
4. Prüfer (Opus), Befunde mit Test; Suite zweimal; Doku (`docs/Neuerungen-3.md`, Übergabe: Zu veröffentlichen, offene Punkte zu PR 114 nachführen); Merge per PR.
