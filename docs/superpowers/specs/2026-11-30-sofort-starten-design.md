# Schneller erstellen: «Sofort starten» und «Anhang auslagern» (30.11.2026)

**Auftrag von Guy:** Die Lektion öffnet, sobald Schritt 1 fertig geschrieben ist; die übrigen Schritte erscheinen laufend. Karteikarten, Begriffe, «Wie weiter?», Probleme und Praxis kommen in einem zweiten Aufruf, der parallel läuft. Die Gesamtdauer bleibt etwa gleich; Schritte weiter hinten sind anfangs noch nicht da.

## Ansätze

| Ansatz | Vorteil | Nachteil |
|---|---|---|
| A – Lektion erst am Schluss öffnen, nur den Anhang parallel | kleiner Umbau | Wartezeit bis zum Start bleibt |
| **B – beim ersten fertigen Schritt öffnen, die offene Lektion wächst ohne Neuaufbau (gewählt)** | Start nach einem Bruchteil der Zeit; Wiedergabe läuft ungestört weiter | Die Lektionsansicht muss wachsen können |
| C – bei jedem neuen Schritt die Ansicht neu aufbauen | einfach | unterbricht Wiedergabe und Stimme |

## Entscheide

1. **Erzeugen (`generate.js`):** Normale und «Nach Thema»-Lektionen kommen in zwei Aufrufen: einer schreibt Titel, Plan (`outline`) und alle Schritte, der zweite den Anhang. Der zweite startet, sobald der Plan im Antwortstrom steht (ohne Strom: nach dem ersten). Eine Antwort, die den Anhang schon enthält, braucht keinen zweiten Aufruf. Lange Lektionen bleiben bei ihren Teilen; auch sie melden fertige Schritte laufend.
2. **Laufende Meldung:** `generateQuick` ruft `onDraft(lektion, { outline })` auf, sobald ein weiterer Schritt vollständig ist (zuerst bei Schritt 1). Die Lektion ist dabei geprüft wie eine fertige.
3. **Landkarte → neue Lektion (`map-create.js`):** Beim ersten Entwurf wird die Lektion gespeichert und geöffnet. Weitere Schritte werden nachgespeichert und in die offene Lektion eingefügt. Am Schluss kommt die vollständige Fassung mit Anhang.
4. **Lektionsansicht:** `cur.grow(steps, outline)` hängt Schritte an (Schrittleiste, Zähler, «Als Nächstes»). Geplante, noch nicht geschriebene Schritte stehen als gesperrte Knöpfe da («wird noch geschrieben»). War die Wiedergabe am letzten vorhandenen Schritt von selbst zu Ende, läuft sie weiter, sobald der nächste da ist.
5. **Anhang trifft ein:** Begriffe, Karten, Tipps, Probleme und Praxis erscheinen, sobald die Wiedergabe anhält und nichts getippt wird (Neuaufbau an derselben Stelle); vorher sagt ein Hinweis, dass sie da sind.
6. **Abgleich:** Solange eine Lektion in diesem Fenster entsteht, gilt keine ihrer Zwischenfassungen als «neue Fassung» (kein Zurücksetzen des Fortschritts, kein Neuaufbau).
7. **Fehler unterwegs:** Was da ist, bleibt als Lektion; die Meldung «unvollständig» erscheint wie bisher. Scheitert schon Schritt 1, entsteht keine Lektion.
8. **Geltung:** nur neue Lektionen aus der Eingabe der Landkarte (Thema oder Text). Tipps, «Als Lektion vertiefen», «Neu erzeugen» und Bilder öffnen weiterhin am Schluss, profitieren aber vom parallelen Anhang.

## Dem Bau überlassen

Wortlaut der Hinweise, Aussehen der gesperrten Schritt-Knöpfe.
