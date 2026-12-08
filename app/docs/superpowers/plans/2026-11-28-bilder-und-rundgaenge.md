# Teil 2: Bilder und Klick-Rundgänge – Plan

Spec: docs/superpowers/specs/2026-11-28-bilder-und-rundgaenge-design.md. Jede Aufgabe: Test zuerst, rot, dann Code, grün.

1. `src/schema.js`: Bildschritt prüfen (`cleanImage`), Markierungen in Prozent, höchstens eine Hauptstelle, `reveal` darf Markierungs-ids nennen; `hasImages(lesson)`, `imageAssetIds(lesson)`.
2. `src/imageview.js`: Bild mit anklickbaren Markierungen, Info-Text, Hauptstelle führt weiter, Klick daneben gibt Hinweis; `src/player.js` zeigt Bildschritte, Auto-Play wartet dort.
3. `src/images.js`: Dateien prüfen (Typ, Anzahl), verkleinern (max. 2000 px), hochladen, löschen.
4. `src/generate.js`: Lektion aus einem Screenshot ohne Thema, Lektion aus Thema + Bildern, einzelner Bildschritt; Bild-Index der Antwort wird zur assetId; nicht gesendete und vergessene Bilder werden als leere Bildschritte angehängt.
5. `src/editor.js`: Markierungen verschieben (Maus, Pfeiltasten), Grösse ändern, löschen, neu setzen, Texte, Hauptstelle wählen.
6. `src/app.js`: Bild-Auswahl im Erstellen-Formular mit Hinweis und «nicht an Claude senden», «Bild hinzufügen» in der Lektion, Bearbeiten-Modus, Recherche-Knopf bei Bild-Lektionen aus, Bilder mitlöschen, Status unter «Profil». Deklaration `sample: {images: true}` vor dem Veröffentlichen.
