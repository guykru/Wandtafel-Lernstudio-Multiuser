# Bedienung: sieben Verbesserungen – Design

Von Guy am 30.11.2026 bestellt («alles umsetzen bis auf Punkt 8»). Ziel: weniger Unterbrechungen, mehr über die Tastatur, besser lesbar.

| Nr. | Was | Entscheid |
|---|---|---|
| 1 | Rückgängig statt Rückfrage beim Löschen **einer** Lektion (Knopf in der Lektion) | Die Lektion verschwindet sofort aus allen Ansichten dieses Fensters; ein Hinweis mit «Rückgängig» steht 10 Sekunden. Erst danach wird wirklich gelöscht. Wird die App in dieser Zeit geschlossen oder neu geladen, bleibt die Lektion. Scheitert das Löschen, erscheint sie wieder, mit Meldung. Löschmodus der Landkarte und «Alle löschen» behalten ihre Rückfrage. `src/undo-delete.js`; `confirm-delete.js` entfällt |
| 2 | Tastenkürzel | Bestehend: Leertaste, ←, →. Neu: R (Schritt wiederholen), F (Vollbild), 1–9 (Schritt), ? (Hilfe). Buchstaben, Ziffern und Pfeile gelten auch, wenn der Fokus auf einem Knopf liegt – nicht in Feldern, Reitern, Menüs oder auf der Tafel. Hilfe: Eintrag «Tastenkürzel» im Menü «Mehr» und Taste «?» |
| 3 | Schriftgrösse | Einstellung «Textgrösse»: Normal, Gross, Sehr gross (`textSize`). Vergrössert Erklärtext, Reiter-Inhalte, Begriffe, Karteikarten und Notizen. Die Tafel skaliert mit dem Fenster und bleibt, wie sie ist |
| 4 | Schnellsuche | Cmd+K / Ctrl+K und Knopf «Suchen» in der Kopfzeile: Feld, Trefferliste nach Titel und Inhalt (wie die Suche der Landkarte), ↑ ↓ Enter, Escape schliesst. `src/quick-open.js` |
| 5 | Wischen | Auf dem Textbereich unter der Tafel: nach links = weiter, nach rechts = zurück. Nicht auf der Tafel selbst, weil sie sich auf schmalen Fenstern seitlich verschieben lässt. `src/swipe.js` |
| 6 | Design nach System | Neues helles Design «Hell» (`paper`) und die Wahl «Automatisch (wie das System)» (`auto`): helles System → Hell, dunkles → Kreidetafel |
| 7 | Einführung | Drei Hinweise und die Liste der Tastenkürzel in einem Kasten hinter dem Info-Knopf «i» der Kopfzeile (Wunsch von Guy am 30.11.: nicht von selbst zeigen). `?` in der Lektion schaltet denselben Kasten. `src/intro.js` |

Alle neuen Texte deutsch und englisch. Animationen der neuen Teile respektieren «Ruhige Darstellung».
