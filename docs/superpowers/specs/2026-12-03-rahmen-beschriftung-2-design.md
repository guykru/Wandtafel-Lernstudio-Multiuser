# Beschriftung von Rahmen, Teil 2, und Pfeile über Text – Design

Stand: 3.12.2026, freigegeben von Guy. Baut auf `2026-12-03-rahmen-beschriftung-design.md` und PR 114 auf; wo dieses Dokument jenem widerspricht, gilt dieses. Mockup: `docs/mockups/rahmen-beschriftung/teil2.html` (https://claude.ai/artifact/1FyoWbh8p8FW9B7fC3Trto). Fehlerbild zu Punkt 4: `docs/mockups/rahmen-beschriftung/fehler-pfeil-ueber-text.png`.

## Entscheid Guy zu den offenen Punkten aus PR 114

- **Gekürzte Beschriftung in B sehr klein:** bleibt wie gebaut (Punkt 1 im Mockup nicht übernommen).
- Die drei übrigen Punkte werden wie folgt geändert.

## Festlegungen

1. **Verschachtelte Rahmen:** Ein innerer Rahmen (liegt ganz im äusseren) ist für die Beschriftung des äusseren Rahmens ein Hindernis, über die ganze Breite des inneren Rahmens im Band oben. Die äussere Beschriftung steht also nur in einer Lücke ausserhalb aller inneren Rahmen (Regeln von A unverändert: breiteste Lücke, linksbündig, 16 px). Gibt es keine solche Lücke, gilt B für den äusseren Rahmen: Seine Beschriftung steht oben links, und alle Elemente seiner obersten Reihe, die ganz im Rahmen liegen, rücken 26 px nach unten, **ein innerer Rahmen samt seinem Inhalt** (der innere Rahmen um 26 px nach unten und 26 px niedriger; sein Inhalt so, dass er innen bleibt und die Beschriftung des inneren Rahmens weiterhin frei steht). Nie steht eine äussere Beschriftung innerhalb eines inneren Rahmens.
2. **Rahmen in derselben Zelle:** Ein Rahmen, der in einem anderen liegt, liegt 6 px weiter innen als dieser (äusserer 8 px ausserhalb der Zellen, innerer 2 px ausserhalb, eine weitere Ebene entsprechend). Die Linien verschachtelter Rahmen fallen nie zusammen. Eine Rahmenlinie berührt oder schneidet nie einen Kasten; reicht der Platz für eine tiefere Ebene nicht, darf der Abstand zwischen den Ebenen kleiner werden (mindestens 3 px), aber nie auf einem Kasten liegen. Was bei sehr tiefer Verschachtelung nicht aufgeht, melden, nicht still lösen.
3. **Kasten nur teilweise im Rahmen:** Im Rückfall B rücken nur Elemente, die waagrecht ganz im Rahmen liegen. Ein Element, das waagrecht hinausragt, bleibt stehen und bleibt Hindernis für die Beschriftung; sie nimmt dann den ersten freien Abschnitt von links (wie heute bei Elementen, die von oben hereinragen).
4. **Pfeil über Text (Fehlerbild):** Ein Pfeil lief schräg durch die Beschriftung «Incidents». Ursache: `renderScene` zeichnet alle Pfeile zuletzt, also über jedem Text. Neu:
   - Kein Text auf der Tafel wird von einer Linie durchgestrichen: Beschriftungen von Kästen, Symbolen, Texten (`label`), Rahmen, Unterzeilen und Pfeilbeschriftungen liegen über den Pfeillinien.
   - Jeder solche Text bekommt einen schmalen Rand in der Farbe der Tafel (Halo, z. B. `stroke: var(--board)`, `paint-order: stroke`, rund 4 px), damit eine Linie hinter dem Text sichtbar unterbrochen ist statt durch die Buchstaben zu laufen. Das gilt für alle Designs und alle Zustände (auch hervorgehoben, Zeiger, Ablauf, Gesamtbild); im Druck (Spickzettel) gilt die Druckregel (`stroke: none`), dort wird der Halo weiss bzw. entfällt, ohne dass Linien durch Text laufen.
   - Pfeile bleiben, wo sie sind (keine Umleitung).
   - Der Erzählmodus (Kreide zeichnet Linien, Wörter erscheinen) und die Reihenfolge des Aufdeckens bleiben gleich; ruhige Modi ohne Bewegung.
5. Gleiches Ergebnis bei gleicher Szene; für alle bestehenden Lektionen, ohne Neuerzeugen.

## Für den Bau offen (darf Claude Code entscheiden, im echten Chrome nachmessen)

- Wie die Ebenen im SVG angeordnet werden (z. B. Linien eines Pfeils vor den Texten einfügen oder eine eigene Textebene), solange Aufdecken, Hervorheben und `data-el` je Element unverändert funktionieren.
- Genaue Breite des Halos; Kontrast der Schrift darf nicht sinken.
