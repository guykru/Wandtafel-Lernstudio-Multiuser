# Multiple Choice im Modus «Lernen» – Design

**Absicht:** Im Modus «Lernen» soll man das Gelernte mit Auswahlfragen prüfen können. Der Lerneffekt hängt an plausiblen falschen Antworten, darum schreibt Claude die Fragen.

**Ziele**
- Ein Bereich «Multiple Choice» im Reiter «Üben» der Lektion: Frage, vier Antworten, sofortige Rückmeldung mit kurzer Begründung, am Schluss das Ergebnis.
- Nur im Modus «Lernen», abschaltbar unter Einstellungen → «Lernen» (`aidQuiz`, Standard ein), wie die anderen Lernhilfen.
- Ein Aufruf von Claude pro Lektion beim ersten Aufklappen; die Fragen werden gespeichert und überstehen eine neue Fassung der Lektion.
- Knopf «Neue Fragen erzeugen».

**Nicht-Ziele:** keine Bewertung für das Wiederholen nach Abstand, keine Fragen über mehrere Lektionen, kein Bearbeiten der Fragen von Hand.

**Darf nicht passieren:** ein Aufruf von Claude im Modus «Entdecken» oder bei abgeschalteter Hilfe; Antworten von Claude als Markup; richtig/falsch nur über Farbe erkennbar.

**Ansätze**
- A: aus den Karteikarten (Rückseiten anderer Karten als falsche Antworten) – ohne Aufruf, aber leicht zu durchschauen.
- B (gewählt von Guy): Claude schreibt pro Lektion fünf Fragen mit je vier Antworten und Begründung; gespeichert in `extras/{lessonId}` im Feld `quiz`.
- C: Teil des Lektionsformats – bestehende Lektionen hätten keine, ändert Auftrag und geplanten Task.

**Festlegungen**
- Speicherort: `extras` (schon in der Sicherung, schon mit Regel in der Deklaration). `cleanExtras` prüft: höchstens 8 Fragen; Frage bis 300 Zeichen; genau 4 verschiedene Antworten bis 200 Zeichen; `correct` 0–3; `why` bis 300 Zeichen.
- Der Auftrag an Claude rahmt den Lektionsinhalt als Material (wie «Erklär es selbst»), Modellstufe «default», Sprache der Lektion, Regeln der Version «Klar strukturiert».
- Die Reihenfolge der Antworten wird bei jeder Anzeige gemischt.
- Rückmeldung in Worten («Richtig.» / «Nicht richtig. Richtig ist: …»), nicht nur farblich.
- Ohne Claude im Fenster und ohne gespeicherte Fragen fehlt der Bereich.
