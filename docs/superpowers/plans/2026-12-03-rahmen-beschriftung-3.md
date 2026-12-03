# Rahmen, Teil 3: Reiter und Pfeilbeschriftung – Plan

> Umsetzung durch Claude Code (Entscheid Guy 3.12.2026), nativ in einer Sitzung, danach unabhängiger Prüfer (Opus).

**Ziel:** Ein innerer Rahmen ohne Lücke bekommt einen Reiter auf seiner Linie statt einer zweiten Titelzeile; Pfeilbeschriftungen berühren keine Elemente.

**Design:** `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-3-design.md` (verbindlich, baut auf Teil 1 und 2 auf), Mockup `docs/mockups/rahmen-beschriftung/teil3.html` (Punkte 2 und 3).

## Festlegungen beim Bau

- **Reiter (Festlegung 1):** nur für innere Rahmen (mit Eltern-Rahmen), wenn A keine Lücke findet. Grundlinie = Linie + 6 (senkrecht zentriert); geschätzte Fläche Linie − 12 bis Linie + 12. Linksbündig 16 px vom linken Rand; liegt dort ein festes Hindernis (ragt hinaus oder von oben herein), der erste freie Abschnitt von links (wie B); zu lang: gekürzt mit «…», ganzer Text im Tooltip.
- **Platz für den Reiter:** Der Reiter überlappt nichts. Liegt über ihm eine Beschriftung oder die Linie des Eltern-Rahmens näher als 2 px, rückt die Linie (der Rahmen wird oben niedriger). Was im Rahmen oben beginnt (Kästen, Symbole, Texte, innere Rahmen, waagrecht ganz im Rahmen), rückt so weit, dass es 2 px unter dem Reiter beginnt – wie im Mockup steht der Inhalt deutlich unter der Linie. Die Kästen rücken dabei in einem Zug (nicht zweimal 26 px); die Höhe wird gemeldet.
- **Reiter und andere Beschriftungen:** Überlappt der Reiter eine gesetzte Beschriftung (darüber oder auf gleicher Höhe, z. B. kreuzende Rahmen), rückt seine Linie darunter (Prüfer).
- **Richtung eines Pfeils** (waagrecht/senkrecht) wie `edgePoints` aus den Mittelpunkten der Kästen.
- **Symbol niedriger Kästen:** 30 px; passt es nicht (Kasten nach dem Rücken niedrig), kleiner, unter 16 px weggelassen. Die Unterzeile aus Animationen rechnet mit der wirklichen Grösse.
- **Notiz im ruhigen Modus** weicht der Pfeilbeschriftung an ihrer wirklichen Stelle aus.
- **Halo des Reiters:** 8 px (Mockup), damit die gestrichelte Linie auch zwischen den Buchstaben unterbrochen ist.
- **Pfeilbeschriftung (Festlegung 2):** in `layoutScene` (Felder `lx`, `ly`, `anchor` am Pfeil). Fläche geschätzt mit `estWidth × 0,75` (Unterzeile 18 px zu 24 px), Höhe Grundlinie − 18 bis + 6 (gemessen im Chrome, Kreide 18 px). Hindernisse: Kästen, Symbole, Texte, Rahmenbeschriftungen, schon gesetzte Pfeilbeschriftungen. Reihenfolge: Mitte (wie heute) → waagrecht: über den Kästen (Unterkante 8 px über dem höheren), sonst darunter → senkrecht: rechts der Linie (8 px), wenn das die Kästen berührt rechts der Kästen; sonst links (spiegelbildlich) → sonst wie heute (Grenze, gemeldet). Nie über den Rand der Tafel.

## Aufgaben (je Test zuerst, rot → grün)

1. `tests/scene-rahmen-3.test.js`: doppeltes B wird Reiter (Variante «T», Grundlinie, kein zweites B, Kästen höher als heute, keine Überlappung), Reiter bei drei Ebenen, Reiter gekürzt mit Tooltip, äusserster Rahmen weiter A/B, gleiche Szene gleiches Ergebnis. Umsetzen in `placeTitles` (`src/scene.js`).
2. Pfeilbeschriftung: Mitte frei → unverändert; nahe Kästen waagrecht → über der Lücke; senkrecht → rechts; blockiert → andere Seite; nie ausserhalb der Tafel. Umsetzen in `layoutScene` und `renderScene`.
3. Rendern: Reiter mit Klasse `tab` (Halo 8 px, Test liest CSS), Tooltip.
4. Chrome: fünf Designs, 1200/390 px, ruhig; Erzählmodus mit Bewegung; Spickzettel-Druck; Tafeln aus PR 117 und neu (doppeltes B, drei Ebenen, nahe Kästen waagrecht und senkrecht). Kriterien: keine Beschriftung überlappt ein Element; Kästenhöhe gemessen.
5. Prüfer (Opus), Befunde mit Test; Suite zweimal; Doku; Merge per PR.
