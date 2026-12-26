# Kindermodus: schöner, schneller, zum Selbermachen (25.12.2026)

Auftrag Guy: Kinder haben wenig Geduld und probieren lieber selbst aus; dazu Multiple Choice und Karten, alles schöner.
Entwurf zum Anklicken: https://claude.ai/artifact/C8wVcsHuFQx6J9LpTyw2Vw. Entscheid per Karte, 25.12.2026: «Alles aus dem Entwurf».

## Was gebaut wird
1. **Start** statt sofort einer Frage: Pico gross mit Landschaft, Knöpfe für Aktivitäten, Picos Wand mit Bildern zum Antippen.
2. **Quiz** und **Karten** als freies Üben: nichts wird gespeichert, Picos Tageszahl und die Abstände bleiben unberührt.
   Gefragt wird nur, was das Kind gesehen hat (`shownFilter`). Fragen der KI erst nach der ganzen Lektion, bis dahin aus den Karten der Lektion.
3. **Selber legen**: nur, wenn die Lektion eine Reihenfolge nennt (KI schreibt sie, die App prüft, dass jedes Stück im Text der Lektion steht).
4. **Neue Lektion öffnet beim ersten Schritt** (`live.start`, wie auf der Wandtafel). Solange nichts da ist, eine Ratefrage.

## Regeln
- 6–8: drei Antworten, nochmals probieren bis richtig. Ab 9: vier Antworten, die richtige und der Grund stehen sofort da
  (Rückmeldung verhindert, dass falsche Antworten hängen bleiben: Marsh, Fazio & Goswick 2012).
- Schmuck nur am Start, Fragen bleiben ruhig (Fisher et al. 2014). «Ruhig und vorhersehbar»: keine Landschaft, wörtliche Texte, nichts öffnet
  mit Ton. 12–18: keine Figur, Ton bleibt sachlich.
- KI-Aufrufe je neue Lektion: eine Ratefrage und einmal Quiz mit Reihenfolge. Mit der Eltern-Sperre keiner.

## Geprüfte Wege
- Quiz-Ansicht der Erwachsenen (`renderMc`) übernehmen: ohne Bilder, ohne Vorlesen je Antwort, ohne «nochmals probieren». Verworfen.
- Bilder von der KI zeichnen lassen: langsam, teuer, Ergebnis ungewiss. Stattdessen feste Sammlung nach Stichwort (`kids-art.js`), sonst ein neutrales Bild.

## Dateien
`kids-order.js` (Reihenfolge prüfen), `kids-play.js` (Regeln), `kids-make.js` (KI), `kids-art.js` (Bilder), `kids-home.js` (Start), `kids-play-view.js`
(Quiz, Karten, Legen); geändert: `pico-view.js`, `pico-more.js`, `pico-figure.js`, `live-create.js`, `extras.js`.
