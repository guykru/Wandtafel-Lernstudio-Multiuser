# Wandtafel Lernstudio – Neuerungen 3

Stand: 3.12.2026 (zuletzt: Beschriftung von Rahmen auf der Tafel, PR 114). Fortsetzung von «Wandtafel Lernstudio – Neuerungen 2» (am 3.12.2026 ab Prüfung 16 abgetrennt, damit beide Dokumente in einem Stück lesbar bleiben). Wo dieses Dokument älteren widerspricht, gilt dieses. Kopie im Repository unter `docs/Neuerungen-3.md`.

## Prüfung 16 (3.12.2026, PR 102)

In Claude Code: drei unabhängige Prüfer (Daten, Abgleich und Sprache; Lernen, Üben und Barrierefreiheit; Stimme, Abzweigungen, Tafel und Kreide im echten Chrome, auch bei 390 px und mit 6-fach gedrosselter CPU), danach ein unabhängiger Nachprüfer über den ganzen Branch. Kein kritischer Befund. Alle Befunde sind behoben, jeder mit einem Test, der den Fehler zuerst zeigte (`tests/pruefung16.test.js`). Wo dieser Abschnitt älteren widerspricht, gilt dieser.

**Lektionen, Abzweigungen und Recherche**
- **«Als Abzweigung anhängen» scheiterte bei Lektionen des Recherche-Tasks immer** («inzwischen geändert»; Fehler aus Prüfung 15): Der Vergleich mit dem gespeicherten Stand rechnete mit einer anderen Form der Lektion. Jetzt zählen beide Formen. Gleiche Ursache: Ein gespeicherter Störfall kam bei solchen Lektionen nie in die Fünf-Minuten-Runde.
- «Neu erzeugen», «Gründlich recherchieren» und «Aktualisieren» behalten die Sprache der Lektion (vorher galt die Sprache für neue Lektionen; mit englischer Oberfläche wurde eine deutsche Lektion englisch).
- «Gründlich recherchieren» fehlt bei Lektionen mit eigenen Abzweigungen (wie bei eigenen Bildern und bei «Alle Lektionen erneuern»; der Task ersetzt die ganze Lektion). Wartet eine Recherche, lässt sich keine Antwort anhängen: «Für diese Lektion läuft eine Recherche, sie ersetzt die Lektion. Speichere die Antwort stattdessen als Notiz.»
- Erzählmodus: Die Pfeilspitze erscheint mit dem fertigen Strich (vorher stand sie allein da, während die Kreide anfuhr; im Chrome vorher 32 Bilder, jetzt 0). Ruhige Modi unverändert.

**Daten**
- Ein hängendes Speichern der Einstellungen blockierte jedes spätere (Zeitlimit 5 s je Speichern). Landet ein abgelaufenes Speichern später doch, gilt danach wieder der neuere Wert.
- Löschen einer Lektion: zuerst die wartenden Aufträge, dann die Lektion, danach der Rest. Vorher waren bei einem gescheiterten Löschen Notizen, eigene Karten und Fortschritt schon weg.
- Sperrliste: auch wikipedia.com, Nebenadressen von Reddit, Kopien im AMP-Cache von Google und unter google.…/amp/s/, Google Übersetzer (jede Länder-Domain).

**Barrierefreiheit**
- Fokus bleibt: Fünf-Minuten-Runde beim Öffnen («Runde starten») und nach «Zur Wandtafel» («5-Minuten-Runde»); «N Lektionen zeigen» in «Heute», wenn die Wandtafel neu zeichnet (auch mit englischer Oberfläche); ein Reiter («Befehle»), der beim Schrittwechsel gesperrt wird; Schliessen eines Hinweisbands.
- Vorleseprogramme: Lektionsinhalte in Üben, Notizen, Karteikarten, Runde und gemischter Wiederholung tragen die Sprache ihrer Lektion (eine englische Lektion wurde bei deutscher Oberfläche deutsch vorgelesen). Karteikarten sagen Umdrehen und Weiterblättern in einer unsichtbaren Statuszeile an, wenn der Fokus auf der Karte bleibt. «Weg zeigen» meldet von Anfang an, dass es aufklappt. Jede Tafel hat ihre eigene Kennung der Pfeilspitze (vorher doppelte ids).

**Stimme**
- Probehören, das die Plattform ablehnt, zeigt den Hinweis fürs Probehören (vorher den einer Lektion: «läuft ohne Ton weiter»). Der Stimmen-Hinweis verschwindet beim Wechsel der Ansicht.

**Nachprüfung (unabhängig):** behoben: Fokus nach der Runde und auf «N Lektionen zeigen» wirkte im Browser nicht bzw. nicht auf Englisch (die jsdom-Tests waren grün; im Chrome nachgemessen); spät landendes Speichern; Sprache von Inhalten anderer Lektionen; Rat beim Sperren des Anhängens; doppelte Ansagen; Aufträge beim Löschen; weitere Lücken der Sperrliste.

**Gemessen im Chrome:** ruhige Modi ohne jede laufende Animation (1200 und 390 px); Kreide bei 390 px immer im Rahmen, auch mit 6-fach gedrosselter CPU (grösster Rollschritt 45 px); «Ablauf abspielen» 0 Bilder ausserhalb.

**Nur gemeldet:** Am Schrittende liegt der Ablauf-Punkt bei 390 px während 8–15 Bildern ausserhalb, bis der Rahmen ihn eingeholt hat (Regel «kein Sprung», höchstens 40 px je Bild).

**Tests:** 1826 grün, zwei volle Läufe hintereinander.

## Eigene Unterlagen mit der Recherche prüfen (3.12.2026, PR 104)

Umgesetzt von Claude Code nach `docs/superpowers/specs/2026-12-03-recherche-unterlagen-design.md` und dem Mockup Variante B (`docs/mockups/recherche-unterlagen/`). Plan: `docs/superpowers/plans/2026-12-03-recherche-unterlagen.md`. Bedienung: «Stand und Bedienung», Abschnitt «Eigene Unterlage mit der Recherche prüfen».

- **Knopf:** Lektionen aus einer eigenen Unterlage (Text oder PDF, ohne eigene Bilder und Abzweigungen) haben «Gründlich recherchieren», nach einer Prüfung «Aktualisieren». Ein Klick öffnet den Dialog «Unterlage mit Recherche prüfen» (Das bleibt / Das kommt dazu / Das geht ins Web: nur diese Suchbegriffe).
- **Suchbegriffe:** Claude schlägt sie vor (Modell «quick»), Guy bestätigt, entfernt oder ergänzt (höchstens 8, je 60 Zeichen). Die App lehnt Adressen, E-Mail-Adressen, IP-Adressen, Rechner- und Domänennamen (auch gross geschrieben), Pfade und reine Zahlen ab; Vollbreite wird zu gewöhnlichen Zeichen, unsichtbare Zeichen fallen weg. Versionsnummern und Produktnamen wie «Node.js», «ASP.NET», «.NET 8» bleiben erlaubt.
- **Auftrag `verify`:** enthält nur `lessonId`, `terms`, `language`, `mode` und `first` (kein Titel, kein Text). Der Task sucht nur mit den Begriffen, liest die Lektion nur zum Vergleich und schreibt `result` in den Warteschlangen-Eintrag; die App prüft es (`cleanOutdated`: Schritt vorhanden, Wortlaut steht im Schritt, Hinweis vorhanden, Quelle aus dem Ergebnis und vertrauenswürdig, höchstens 12) und legt `outdated`, `verifiedAt`, `verifyTerms` sowie Probleme, Praxis und Quellen an die Lektion. Schritte, Stand und Fortschritt bleiben.
- **Anzeige (Variante B):** Abzeichen «Eigene Unterlage · geprüft am …», im Kopf «N Stellen veraltet» mit Sprung je Stelle bzw. «Keine veraltete Stelle gefunden», «veraltet» in der Schrittliste, Kasten «Seit deiner Unterlage geändert» unter der Tafel mit «Hinweis ausblenden», gestrichelter Rahmen und «heute: …» an der Tafel, Unterstreichung und «veraltet» im Text (nicht vorgelesen, nicht Teil der Wörter im Erzählmodus). Die Satz-Notiz im ruhigen Modus weicht der Kreide-Notiz aus. Spickzettel: «Seit der Unterlage geändert». Wandtafel: gelber Rahmen, «N veraltet» unter dem Blatt-Symbol; Legende und Liste zählen die geprüfte Unterlage als «Recherchiert».
- **Daten:** Veraltete Stellen wandern beim Anhängen einer Abzweigung oder eines Bildschritts mit ihrem Schritt; auch während eines offenen Entwurfs stehen sie am richtigen Schritt. Eigene Änderungen behalten ein inzwischen übernommenes Prüfergebnis. Ausblenden gilt im Abgleich nicht als neue Prüfung; eine Neuprüfung am selben Tag meldet sich. Sicherung: erledigte `verify`-Aufträge mit Ergebnis gehen mit.
- **Gescheiterte Prüfung:** «Nochmals versuchen» öffnet den Dialog mit den Begriffen des gescheiterten Auftrags; der neue Auftrag ersetzt ihn.
- **Task-Text:** neuer Absatz `"verify"` in `task/build-prompt.js` / `task/queue-prompt.md`. Der geplante Task braucht diesen Text (beim Veröffentlichen, siehe Übergabe).
- **Grenze der Vertraulichkeit:** Anweisung im Task-Text plus Begriffsprüfung in der App; keine technische Sperre (der Task kann die Lektion lesen).
- **Gemessen im Chrome:** alle fünf Designs bei 1200 px und 390 px (ruhig, «Bewegung reduzieren»): alle neuen Texte mit Kontrast ≥ 4.5:1, keine Animation und kein Übergang, kein waagrechtes Rollen, Kreide-Notiz innerhalb der Tafel, Fokus nach Ausblenden (Schritttitel), Einblenden (Knopf im Kopf), Dialog (Titel) und Escape (Knopf). Behoben nach der Messung: «veraltet» auf dem aktiven Schritt (1.2:1), «N veraltet» überlappte den Titel auf der Karte, Satz-Notiz verdeckte «heute: …».
- **Prüfung:** unabhängiger Prüfer (10 Befunde, alle mit Test behoben, `tests/verify-pruefung.test.js`), zwei Nachprüfungen (5 und 3 weitere Befunde, behoben). Tests: `tests/verify*.test.js`.
- **Tests:** 1879 grün, zwei volle Läufe; Lint sauber; `src/app.js` 449 Zeilen.

## Abzeichen im Kopf einer geprüften Unterlage (3.12.2026, PR 107)

- **Fehlerbild (Guy):** «Keine veraltete Stelle gefunden» stand in einem dicken, eckigen, weiss gestrichelten Kasten und passte nicht zu den übrigen Abzeichen.
- **Ursache:** Die Elemente stehen in `.outdated-wrap` (`display: contents`); die Abzeichen-Regeln galten nur für direkte Kinder von `.lesson-info`. Übrig blieb `#outdated-none { border-style: dashed }` mit dem Standardrand des Browsers. Dieselbe Ursache traf «N Stellen veraltet» (eckiger Kasten um die ganze Liste) und bei schmalen Fenstern `.lesson-info > * { flex: none }`: Das Abzeichen brach Wort für Wort um, der Kopf war bei 390 px 449 px hoch.
- **Jetzt:** «✓ Keine veraltete Stelle gefunden» wie die übrigen Abzeichen (13 px, `var(--chalk-dim)`, 1 px durchgezogen, rund); das Häkchen ist für Vorleseprogramme verborgen. «N Stellen veraltet» ist ein gestricheltes Abzeichen in Warnfarbe (Mockup Variante B), offen wie die anderen Aufklapper im Kopf. Texte und Englisch unverändert.
- **Gemessen im Chrome:** alle fünf Designs, 1200 und 390 px: Höhe 27 px wie «Stand», gleiche Mitte, Kontrast ≥ 5.48:1, keine Bewegung, kein waagrechtes Rollen; Screenshots vorher/nachher verglichen.
- **Tests:** `tests/kopf-abzeichen.test.js` (berechnet die Kaskade aus `styles.css` in der Test-DOM); 1883 grün, zwei volle Läufe; Lint sauber.

## Eigene Unterlagen mit Bildern und Abzweigungen prüfen (3.12.2026, PR 110)

- **Anlass (Guy):** «Microsoft Defender XDR im Überblick» (eigene Unterlage mit einem Bildschritt) hatte keinen Knopf «Gründlich recherchieren». `canVerify` schloss jede Unterlage mit eigenem Bild oder Abzweigung aus, obwohl die Prüfung die Lektion nie ersetzt.
- **Jetzt:** Eine Lektion mit `sourceType: "document"` zeigt «Gründlich recherchieren» bzw. «Aktualisieren», sobald mindestens ein *prüfbarer* Schritt (ohne `image`, ohne `branch`) gesprochenen Text hat. Ohne prüfbaren Schritt bleibt der Knopf weg. Gilt auch für Lektionen aus Screenshots (sie sind ebenfalls eigene Unterlagen).
- Geprüft werden nur prüfbare Schritte: `cleanOutdated` verwirft Einträge auf Bildschritte und Abzweigungen; die Vorschläge für Suchbegriffe kommen nur aus prüfbaren Schritten.
- **Schrittnummer:** `"step"` im Ergebnis ist der Index in `steps` ab 1, Bild- und Abzweigungsschritte mitgezählt. Die Anzeige bleibt bei der Nummer wie im Inhalt («Schritt 3», «2a»).
- **Task-Text** (Absatz `"verify"`): prüft nur Schritte ohne `"image"` und ohne `"branch"` und legt die Schrittnummer so fest. Der geplante Task braucht den neuen Text.
- Erledigt damit der offene Punkt aus PR 104: Nach dem Anhängen einer Abzweigung bleibt «Aktualisieren» sichtbar.
- Themen-Lektionen und Websites unverändert (dort ersetzt die Recherche die Lektion).
- **Befund des Prüfers (behoben, mit Test):** Kam das Ergebnis während eines offenen Entwurfs (Frage noch nicht angehängt), stellte «Verwerfen» die Fassung ohne Ergebnis wieder her; der Knopf hiess wieder «Gründlich recherchieren». `src/sync.js` übernimmt das Ergebnis jetzt auch in die ursprüngliche Fassung. Nachprüfung ohne Befund.
- **Tests:** `tests/verify-bilder.test.js` und «P108» in `tests/verify-pruefung.test.js`; angepasst `tests/verify.test.js`, `tests/verify-app.test.js`, `tests/app.test.js` (Screenshot-Lektion zeigt den Knopf). 1895 grün, zwei volle Läufe; Lint sauber.

## Beschriftung von Rahmen auf der Tafel (3.12.2026, PR 114)

- **Anlass (Guy):** Die Beschriftung eines gestrichelten Rahmens («Header») stand oben in der Mitte und wurde vom Kasten «x-api-key» verdeckt; die Rahmenlinie lag genau auf dem Kasten. Design: `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-design.md` (Variante A mit Rückfall B), Plan: `docs/superpowers/plans/2026-12-03-rahmen-beschriftung.md`.
- **Jetzt** (in `layoutScene`, `src/scene.js`, für alle bestehenden Lektionen):
  - Ein Rahmen liegt 8 px ausserhalb seiner Zellen; Kästen behalten ihr Rechteck.
  - **A:** Die Beschriftung steht linksbündig in der breitesten freien Lücke oben im Rahmen, 16 px vom linken Ende der Lücke. Hindernisse sind Kästen, Symbole und Texte im Band oben (30 px); bei gleich breiten Lücken gewinnt die linke.
  - **B:** Passt sie nirgends (auch nicht verkleinert bis zur Mindestgrösse), steht sie oben links; Elemente der obersten Reihe rücken 26 px tiefer und werden 26 px niedriger. Pfeile, Zeiger, Ablauf, Erzählmodus, Markierungen der Unterlagen-Prüfung, Spickzettel und Gesamtbild nutzen dieselben Rechtecke. Erst hier wird eine zu lange Beschriftung mit «…» gekürzt; der ganze Text steht im Tooltip.
  - Erzählmodus: Das gesprochene Wort landet bei der Beschriftung des Rahmens.
- **Beim Bau festgelegt** (vom Design offen gelassen): Grundlinie 28 px unter der Zelloberkante. Platz der Beschriftung = Lücke minus 32 (16 px links, 16 px Abstand rechts; in B genau «Rahmenbreite minus 32»). Verschachtelte Rahmen: innere zuerst, ihre Beschriftung ist ein Hindernis für die äussere. Ein Element rückt höchstens einmal. Rahmen ohne Beschriftung verschieben nichts. Was von oberhalb in den Rahmen ragt, rückt nicht und bleibt Hindernis; die Beschriftung nimmt in B dann den ersten freien Abschnitt von links.
- **Gemessen im Chrome:** alle fünf Designs, 1200 und 390 px, ruhige Modi; vier Tafeln (Mockup-Beispiel, oberste Reihe voll, verschachtelt, schmaler Rahmen mit Kürzung). Neu: keine Beschriftung überlappt ein Element oder eine andere Beschriftung, keine Rahmenlinie liegt auf einem Kasten, kein waagrechtes Rollen (vorher 50 Verstösse). Keine neue Bewegung.
- **Unabhängiger Prüfer (Opus):** 3 Befunde, behoben mit Test (Rahmen ohne Beschriftung schob Kästen; verschachtelt landete die äussere Beschriftung in B am rechten Rand mit «G…»; ein von oben hereinragender Kasten verdeckte die Beschriftung trotz B).
- **Grenze (Nachprüfung):** Überdeckt ein Kasten, der von oben hereinragt, die ganze Breite des Rahmens, gibt es oben im Rahmen keine freie Stelle; die Beschriftung steht dann oben links auf dem Kasten. Solche Tafeln verbietet schon die Regel «Kästen überlappen sich nicht» im Prompt.
- **Tests:** `tests/scene-rahmen.test.js`; 1909 grün, zwei volle Läufe; Lint sauber.
