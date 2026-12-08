# Mehrere Lektionen löschen – Design

**Wunsch (Guy, 29.11.2026):** Auf der Landkarte mehrere Lektionen gleichzeitig löschen. Vorschlag bestätigt («Punkt 3 ja»).

## Ansätze
1. **Markieren im bestehenden Modus «Lektionen löschen», eine Rückfrage für alle (gewählt).**
2. Rahmen aufziehen (Lasso): auf der Karte heikel, weil Ziehen schon Punkte verschiebt.
3. Eigener Dialog mit Liste aller Lektionen: ein zweiter Ort für dasselbe.

## Verhalten
- Modus «Lektionen löschen»: Ein Klick markiert eine Lektion (nochmals: hebt auf). Markierte sind hervorgehoben (`aria-pressed`).
- Darunter: «n Lektionen markiert», «n Lektionen löschen», «Auswahl aufheben».
- «n Lektionen löschen» fragt einmal nach und nennt die Titel. Unterlektionen bleiben erhalten.
- Scheitert es mittendrin: Meldung «x von n gelöscht …», der Rest bleibt markiert.
- «Fertig» hebt die Auswahl auf. Anderswo gelöschte Lektionen fallen aus der Auswahl.
- «Als Liste» im Löschmodus: Liste nach Thema mit einem Kästchen pro Zeile; die Auswahl gilt für Karte und Liste gemeinsam.
- Änderung gegenüber vorher: Auch eine einzelne Lektion wird zuerst markiert und dann gelöscht (ein Klick mehr, dafür ein Ablauf).
