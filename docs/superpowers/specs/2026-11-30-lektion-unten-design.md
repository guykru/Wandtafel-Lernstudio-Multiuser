# Lektion unten im Stil der Landkarte (30.11.2026)

**Wunsch:** Den Teil unter der Tafel einer Lektion gleich gestalten wie den unteren Teil der Landkarte (Mockup A). Nur die Ansicht, nicht die Themen.

**Ansätze:** (a) gleiche Kästen und Karten wie auf der Landkarte wiederverwenden; (b) eigenes Layout mit Reitern. Gewählt: (a), weil die App so an beiden Orten gleich aussieht und keine neue Bedienung nötig ist.

| Teil | Heute | Neu |
|---|---|---|
| Begriffe zum Vertiefen | Überschrift, Liste frei auf der Seite | Kasten (`#terms`) wie Lernpfade: Kopfzeile mit Anzahl, Zeilen mit Trennlinie, Begriff als Knopf, Erklärung daneben |
| Wie weiter? | Knopf mit Thema, Begründung daneben | Tippkarten im Raster wie «Das könntest du als Nächstes lernen»: Thema, Begründung, Knopf «Lektion erstellen» bzw. «Öffnen», wenn es die Lektion schon gibt |
| Wird erwähnt in | Überschrift und Knöpfe | eine kompakte Zeile: «Wird erwähnt in:» und die Lektionen als Knöpfe |
| Bild als neuen Schritt hinzufügen | offenes Formular | zugeklappt hinter «Bild als neuen Schritt hinzufügen» (`details#add-image`) |
| Lektion löschen | unten | bleibt unten |

Code: eigener Baustein `src/lesson-lower.js`, damit `lesson-view.js` (470/480 Zeilen) nicht wächst. Abstände und Farben übernimmt der Bau aus den Landkarten-Kästen.
