# Liste nach Thema – Design

**Wunsch (Guy, 29.11.2026):** «Als Liste» zeigt dieselbe Abhängigkeit wie die Karte: Hauptthema, Unterthema usw.

## Ansätze
1. **Eigene Sortierung «Nach Thema» als verschachtelte Liste (gewählt).** Nutzt die Eltern-Berechnung der Karte (`tree` in `map.js`). Die drei flachen Sortierungen bleiben als Tabelle.
2. Tabelle mit eingerückter erster Spalte: einfacher, aber die Ebene ist für Screenreader nicht erkennbar und Zuklappen passt schlecht.
3. Tabelle ersetzen: nimmt die flachen Sortierungen weg, die bei vielen Lektionen nützlich sind.

## Entscheide (von Guy bestätigt)
- «Nach Thema» ist der Standard der Liste; Titel, «Zuletzt gelernt», Fortschritt bleiben wählbar. Eine früher gespeicherte Wahl bleibt gültig.
- Jede Lektion steht genau einmal, unter demselben Elternthema wie auf der Karte (erste Verbindung; Kreise werden gebrochen).

## Verhalten
- Verschachtelte `ul`; Geschwister nach Titel sortiert; beliebig tief.
- Zeile: Knopf zum Auf-/Zuklappen (nur mit Unterthemen, `aria-expanded`), Titel als Knopf (öffnet die Lektion), «n / m gesehen», «k Unterthemen», im Modus Lernen «x Karten fällig» (nur wenn > 0).
- Zu Beginn alles offen; Zugeklapptes bleibt, solange das Fenster offen ist (auch wenn die Liste neu gezeichnet wird).
- Titel `translate="no"`, alles über `textContent`.

- Nachtrag (Guy): Erwähnt ein weiteres Thema eine Lektion, die schon anderswo hängt, steht sie dort als markierter Verweis («↪ Titel – steht schon unter: Elternthema»), kursiv und ohne eigene Unterthemen. Verweise zählen nicht als Unterthema.

## Dem Bauenden überlassen
CSS, genaue Wortlaute der Knopf-Beschriftungen.
