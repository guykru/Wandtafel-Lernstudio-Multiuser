# Rahmen, Teil 3: Reiter und Pfeilbeschriftung – Design

Stand: 3.12.2026, freigegeben von Guy. Baut auf `2026-12-03-rahmen-beschriftung-design.md` (PR 114) und `2026-12-03-rahmen-beschriftung-2-design.md` (PR 117) auf; wo dieses Dokument jenen widerspricht, gilt dieses. Mockup: `docs/mockups/rahmen-beschriftung/teil3.html` (https://claude.ai/artifact/DYGcQkYBvQNzzYohnBWW6V), Punkte 2 und 3; Punkt 1 nicht übernommen.

## Entscheid Guy zu den offenen Punkten aus PR 117

- **Pfeile hinter gefüllten Kästen:** bleibt wie gebaut (Punkt 1 im Mockup nicht übernommen).
- **Doppeltes B macht Kästen niedrig:** wird geändert (Festlegung 1).
- **Pfeilbeschriftung auf Kästen:** wird geändert (Festlegung 2).
- Die übrigen Punkte aus PR 117 bleiben vorerst offen.

## Festlegungen

1. **Reiter statt zweiter Titelzeile:** Findet ein *innerer* Rahmen (liegt in einem anderen Rahmen) keine Lücke für seine Beschriftung (A), gilt für ihn nicht mehr B. Seine Beschriftung steht stattdessen **auf seiner eigenen oberen Linie**, linksbündig 16 px vom linken Rand, senkrecht auf der Linie zentriert; die Linie ist hinter dem Text durch den Halo unterbrochen (Halo in der Farbe der Fläche dahinter, wie in PR 117). Dafür rückt nichts nach unten. Damit rücken die Kästen der obersten Reihe höchstens einmal (durch das B des äusseren Rahmens). Der Reiter darf kein Element und keine andere Beschriftung überlappen; zu lang wird er wie in B mit «…» gekürzt (ganzer Text im Tooltip). Der äusserste Rahmen behält A mit Rückfall B wie bisher.
2. **Pfeilbeschriftung zwischen nahen Kästen:** Die Beschriftung eines Pfeils steht wie heute mittig auf dem Pfeil, wenn sie dort kein Element (Kasten, Symbol, Text, Rahmenbeschriftung) berührt. Sonst:
   - **waagrechter Pfeil** (mehr waagrecht als senkrecht): knapp über den beiden Kästen, mittig über der Lücke (über dem Mittelpunkt des Pfeils), Unterkante rund 8 px über dem höheren der beiden Kästen;
   - **senkrechter Pfeil:** rechts neben dem Pfeil, auf der Höhe der Mitte der Lücke, linksbündig rund 8 px rechts der Linie und rechts der beiden Kästen, wenn diese breiter sind als die Linie;
   - in beiden Fällen nie über ein Element oder eine andere Beschriftung; findet sich so keine freie Stelle, die andere Seite (unter den Kästen bzw. links), sonst wie heute und melden (Grenze, nicht still lösen);
   - innerhalb der Tafel (nicht über den Rand hinaus).
3. Halo, Ebenen, Aufdecken, Hervorheben und Erzählmodus wie in PR 117. Keine neue Bewegung; ruhige Modi unverändert.
4. Gleiches Ergebnis bei gleicher Szene; für alle bestehenden Lektionen, ohne Neuerzeugen.

## Für den Bau offen (darf Claude Code entscheiden, im echten Chrome nachmessen)

- Genaue Abstände (8 px sind Richtwerte), Breite des Reiter-Halos.
- Wie «berührt» mit der geschätzten Breite (`estWidth`) bzw. der Messung im Browser abgeglichen wird.
