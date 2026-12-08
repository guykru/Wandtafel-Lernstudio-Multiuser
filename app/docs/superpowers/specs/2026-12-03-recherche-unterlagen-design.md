# Wandtafel Lernstudio – Design: Recherche für Lektionen aus eigenen Unterlagen

Stand: 3.12.2026, von Guy zur Umsetzung freigegeben (Auftrag an Claude Code). Mockup: https://claude.ai/artifact/DeGz2PFeXFBA8hkMd2UumL (Kopie der Dateien: `docs/mockups/recherche-unterlagen/`).

## Absicht

Eine Lektion aus einer eigenen Unterlage (PDF, Text) zeigt, was in der Unterlage steht. Unterlagen altern: Namen ändern, Befehle werden abgekündigt. Guy soll auf Wunsch sehen, was seit der Unterlage anders ist, ohne dass die Lektion zu einer Web-Lektion über das Thema wird und ohne dass Inhalte der Unterlage ins Web gelangen.

## Entscheide von Guy

- Die Unterlage bleibt der Kern: Schritte, Texte und Tafelbilder bleiben. Die Recherche prüft gegen Hersteller-Quellen, markiert Veraltetes und ergänzt aktuelle Probleme, «In der Praxis» und Quellen (3.12.2026, Übergabe).
- Veraltetes wird nach **Variante B** gezeigt: Kopfzeile, Schrittliste, Hinweis unter der Tafel, dazu direkt an der Tafel und im Text (3.12.2026, Mockup).
- «Alle Lektionen erneuern» lässt Unterlagen weiterhin aus.

## Festlegungen von Claude (Guy vorgelegt, mit dem Auftrag übernommen)

1. **Suchbegriffe bestätigen:** Vor dem Start zeigt ein Dialog die Suchbegriffe; Guy kann sie entfernen und ergänzen. Ohne mindestens einen Begriff startet nichts.
2. **Vorschlag der Begriffe:** Ein Claude-Aufruf in der App schlägt bis zu 8 Produkt- und Technologienamen aus der Lektion vor, mit dem Auftrag, keine Personen-, Firmen-, Kunden- und Servernamen, Adressen oder Kennwörter zu nennen. Scheitert der Aufruf, bleibt die Liste leer und Guy tippt selbst. Die eigentliche Kontrolle ist die Bestätigung, nicht der Vorschlag.
3. **Lektionen aus eigenen Bildern** bekommen den Knopf nicht (kein Text, der sich prüfen lässt). Lektionen aus Websites bleiben unverändert ohne Knopf.
4. **Der Hinweis lässt sich pro Stelle ausblenden**; eine neue Prüfung ersetzt alle Hinweise.
5. **Die Stimme liest weiterhin den Wortlaut der Unterlage.** Die Markierung ist nur sichtbar; für Vorleseprogramme steht «veraltet» als Text an der Stelle.
6. **Abzeichen:** «Eigene Unterlage · geprüft am T.M.JJJJ»; auf der Wandtafel gelber Rahmen plus Zusatz «N veraltet» am Blatt-Symbol.

## Nicht-Ziele

- Die Recherche schreibt keine Schritte um und korrigiert nichts selbständig. Kein Knopf «Korrektur übernehmen» in dieser Runde.
- Keine Prüfung im Stapel, kein automatischer Lauf.
- Kein neuer Recherche-Weg ausserhalb des bestehenden Recherche-Tasks.

## Was nicht passieren darf

- Ein Satz, ein Name oder eine Zahl aus der Unterlage erscheint in einer Suchanfrage oder Adresse, ohne dass Guy den Begriff bestätigt hat.
- Die Prüfung verändert oder verliert Schritte, Bilder, Notizen, Karteikarten oder den Lernstand.
- Eine veraltete Stelle wird ohne Hersteller-Beleg behauptet.

## Rahmen

- Der Recherche-Task liest die Lektion in der Datenbank, um sie zu prüfen. Das ist kein neuer Abfluss: Claude hat die Lektion schon erstellt. Die Grenze gilt für Websuche und Seitenabruf.
- Diese Grenze ist eine Anweisung im Task-Text plus Prüfung der Begriffe in der App, keine technische Sperre des Webzugriffs. So steht es auch in `docs/Stand-und-Bedienung.md`.
- Jeder Lauf braucht Claude-Kontingent; der Dialog sagt das.
- Feste Regeln der App gelten: Quellenregeln und Sperrliste, Ruhe (keine Bewegung), Tastatur und Fokus, Texte deutsch/englisch.

## Wege

- **A – Neuer Auftragstyp nach dem Muster von «Nur Probleme und Praxis prüfen» (gewählt).** Der Task schreibt nur ein Ergebnis in den Warteschlangen-Eintrag; die App prüft es und legt es an die Lektion. Der Task fasst `lessons/{id}` nie an, also können Schritte nicht verloren gehen. Der Weg, die Fortschrittsanzeige und die Fehlerbehandlung bestehen schon.
- **B – Der Task schreibt die Lektion neu und markiert dabei.** Verworfen: Genau das ersetzt Schritte durch Web-Wissen, und ein unvollständiges Ergebnis würde die Unterlage beschädigen.
- **C – Prüfung direkt in der App ohne Task.** Verworfen für diese Runde: Recherche läuft heute nur im Task; ein zweiter Weg wäre ein eigenes Vorhaben.

## Ablauf

1. Lektion mit `sourceType: "document"`, ohne eigene Bilder: In der Kopfzeile steht «Gründlich recherchieren» (nach einer Prüfung «Aktualisieren»).
2. Klick öffnet den Dialog «Unterlage mit Recherche prüfen»: «Das bleibt», «Das kommt dazu», «Das geht ins Web: nur diese Suchbegriffe», Hinweis zum Kontingent, «Recherche starten» / «Abbrechen». Fokus geht in den Dialog und nach dem Schliessen zurück auf den Knopf. Bei «Aktualisieren» sind die zuletzt bestätigten Begriffe vorbelegt.
3. «Recherche starten» legt einen Auftrag `type: "verify"` an (`first: true`, `lessonId`, `terms`, `language`, `mode`) und startet den Task wie heute. Knopf, Ladebalken, «Nochmals versuchen» und «Jetzt starten» verhalten sich wie bei «check».
4. Der Task liest die Lektion, sucht nur mit den Begriffen, schreibt `result` in den Auftrag und setzt ihn auf «done».
5. Die App übernimmt das Ergebnis (wie `applyChecks`), zeigt die Markierungen und räumt den Auftrag weg.

## Daten

Auftrag: `terms` – 1 bis 8 Einträge, je höchstens 60 Zeichen. Die App weist ab: Adressen (`://`, `www.`), `@`, IP-Adressen, reine Zahlen, Zeilenumbrüche.

Ergebnis im Auftrag (`result`):

```
{ "checkedAt": "JJJJ-MM-TT",
  "outdated": [ { "step": 2, "find": "Azure Active Directory", "now": "Microsoft Entra ID",
                  "note": "ein bis zwei Sätze: was sich geändert hat und seit wann",
                  "element": "b", "url": "https://…" } ],
  "issues": [...], "requirements": [...], "pitfalls": [...], "sources": [...] }
```

- `step`: Nummer des Schritts (ab 1). `find`: wörtliche Stelle aus einem gesprochenen Satz dieses Schritts. `element`: id eines Tafel-Elements dieses Schritts (optional). `url`: eine der `sources`.
- Die App übernimmt einen Eintrag nur, wenn der Schritt existiert, `note` nicht leer ist und `url` in `sources` steht, mit https beginnt und nicht auf der Sperrliste ist. Kommt `find` im Schritt nicht wörtlich vor, entfällt nur die Markierung im Text; existiert `element` nicht, entfällt nur die Markierung an der Tafel. Höchstens 12 Einträge, `now` bis 200, `note` bis 500 Zeichen.
- An der Lektion: `outdated` (geprüfte Liste, je Eintrag optional `hidden`), `verifiedAt`, `verifyTerms`. `issues`, `practice` und Quellen werden wie bei «check» übernommen; die Quellen tragen `check: true` (sie belegen die Prüfung, nicht die Schritte). `status`, `sourceType`, `steps`, `asOf` bleiben.
- Sicherung und Import nehmen die neuen Felder mit; `validateLesson` begrenzt sie.

## Anzeige (Variante B)

- Kopfzeile: Knopf «N Stellen veraltet» (gestrichelt, eigene Farbe, nicht die der «Aktuellen Probleme») öffnet die Liste aller Stellen mit Sprung zum Schritt. Null Stellen: Text «Keine veraltete Stelle gefunden».
- Schrittliste: Zusatz «veraltet» am betroffenen Schritt.
- Unter der Tafel: Kasten «Seit deiner Unterlage geändert» mit «In der Unterlage» / «Heute», Quelle, «Hinweis ausblenden».
- Tafel: betroffener Kasten gestrichelt, Kreide-Notiz «heute: …» darunter. Erscheint ohne Bewegung, auch im Erzählmodus.
- Text im Reiter «Erklärung»: Stelle gestrichelt unterstrichen, dahinter «veraltet».
- Spickzettel zum Drucken: Liste «Seit der Unterlage geändert» am Schluss.
- Farbe der Markierung mit Kontrast mindestens 4.5:1 in allen fünf Designs.

## Task-Text (`task/queue-prompt.md`)

Neuer type "verify":

- Lies `lessons/{lessonId}`; fehlt sie, Auftrag löschen. Schreibe keine Lektion und kein `progress`.
- Suchanfragen bestehen nur aus Einträgen von `terms`, allein oder mit festen allgemeinen Zusätzen (z. B. «deprecated», «retirement», «known issues», «release notes», «renamed», Jahreszahl). Kein anderes Wort aus der Lektion geht in eine Suchanfrage, eine Adresse oder ein anderes Werkzeug. Abgerufen werden nur Seiten aus den Suchergebnissen.
- Vergleiche die Aussagen der Schritte mit den gefundenen Hersteller-Quellen. Veraltet ist nur, was eine Hersteller-Quelle ausdrücklich belegt (Umbenennung, Abkündigung, geändertes Vorgehen, geänderte Voraussetzung). Im Zweifel kein Eintrag.
- Probleme, Praxis und Quellen wie bei "check"; «Quellen und Aktualität» gilt.
- Reihenfolge und Vorrang wie "check" (`first` gilt). Die Regel «bei type "pdf" keine Websuche» bleibt unverändert.

Der geplante Task bekommt den neuen Text beim Veröffentlichen (Modell Opus 5.5 mitgeben); `EINRICHTUNG.md` wird nachgeführt.

## Dem Bau überlassen

- Dateischnitt (voraussichtlich ein neues Modul für Dialog und Anzeige; `src/app.js` bleibt unter 450 Zeilen).
- Genaue Farbwerte je Design, Wortlaut der englischen Texte.
- Wie die Liste hinter «N Stellen veraltet» aufklappt (gleiches Muster wie «Aktuelle Probleme»).

## Vorgehen

Erst nachdem Prüfung 16 zusammengeführt ist. Worktree, Tests zuerst (Begriffsprüfung, Übernahme und Abweisung von Ergebnissen, unveränderte Schritte, Knopf-Sichtbarkeit, Dialog-Fokus, Sicherung, «Alle Lektionen erneuern», ruhige Modi), Darstellung im echten Chrome nachmessen, unabhängiger Prüfer, PR, veröffentlichen, Dokumente nachführen.
