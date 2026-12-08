# Recherche für Lektionen aus eigenen Unterlagen – Umsetzungsplan

> **Für ausführende Agenten:** Superpowers `executing-plans` (Umsetzung in dieser Sitzung), Schritte mit Kästchen `- [ ]`.

**Ziel:** Lektionen aus einer eigenen Unterlage lassen sich mit bestätigten Suchbegriffen gegen Hersteller-Quellen prüfen; veraltete Stellen erscheinen nach Variante B, ohne dass Schritte geändert werden oder Text der Unterlage ins Web geht.

**Architektur:** Neuer Auftragstyp `verify` nach dem Muster von `check`: Die App legt den Auftrag mit `terms` an, der Task schreibt nur `result` in den Warteschlangen-Eintrag, `store.applyChecks` prüft das Ergebnis und schreibt nur `outdated`, `verifiedAt`, `verifyTerms` plus die Felder von `check` an die Lektion. Reine Logik in `src/verify.js`, Dialog und Anzeige in `src/verify-view.js`.

**Technik:** Vanilla-JS (ES-Module), `node --test` mit jsdom, Playwright (`channel: "chrome"`) für die Messung.

**Design:** `docs/superpowers/specs/2026-12-03-recherche-unterlagen-design.md`, Mockup `docs/mockups/recherche-unterlagen/VarianteB.dc.html` (dazu `Main.dc.html`, `Wandtafel.dc.html`).

## Globale Vorgaben

- `terms`: 1 bis 8 Einträge, je höchstens 60 Zeichen. Abgewiesen: `://`, `www.`, `@`, IP-Adressen, reine Zahlen, Zeilenumbrüche.
- `outdated`: höchstens 12 Einträge; `now` bis 200, `note` bis 500 Zeichen; `step` ab 1; Eintrag nur mit existierendem Schritt, nicht leerer `note` und `url` aus `result.sources` (https, nicht auf der Sperrliste).
- Der Task ändert `lessons/{id}` nie; die App ändert `status`, `sourceType`, `steps`, `asOf` nie (sonst ändert sich `signature` und der Fortschritt beginnt neu).
- Knopf nur bei `sourceType: "document"` ohne eigene Bilder und ohne Abzweigungen; nie im Stapel («Alle Lektionen erneuern» bleibt).
- Ruhe: keine Bewegung, keine Übergänge an den Markierungen. Kontrast der Markierung mindestens 4.5:1 in allen fünf Designs.
- Texte deutsch (ss), englisch in `src/i18n-en.js` mit “”. `src/app.js` unter 450 Zeilen.
- Die Stimme liest den Wortlaut der Unterlage; «veraltet» ist sichtbarer Text an der Stelle, aber nicht Teil der gesprochenen Wörter.

## Prüfschwerpunkte (nicht vom Design ausdrücklich geregelt)

1. Eigene Änderung «Hinweis ausblenden» darf im selben Fenster nicht als Prüfung aus einem anderen Fenster gelten (Meldung, Neuaufbau) und den Fortschritt nicht zurücksetzen → Test in Aufgabe 2.
2. Der Erzählmodus zerlegt den Text in Wörter (`wrapWords`): das eingefügte «veraltet» darf die Wortpositionen nicht verschieben → Test in Aufgabe 5.
3. `find` steht in einem Satz, der einen anklickbaren Begriff enthält → Markierung nur, wenn `find` in einem einzigen Textknoten steht; sonst entfällt nur die Textmarkierung, nichts bricht → Test in Aufgabe 5.
4. Ergebnis kommt an, während die Lektion abgespielt wird → wie bei `check`: Meldung «… Du siehst sie, sobald du die Lektion neu öffnest.» → Test in Aufgabe 2.
5. Ein Begriff, der doppelt (gross/klein) oder mit Leerzeichen eingegeben wird → einmal, getrimmt → Test in Aufgabe 1.

---

### Aufgabe 1: Logik und Datenfelder

**Dateien:** neu `src/verify.js`; `src/schema.js` (validateLesson); Test neu `tests/verify.test.js`.

**Schnittstellen (liefert):**
- `termProblem(t: string) -> string` – leer, wenn gültig, sonst die Meldung (deutsch).
- `cleanTerms(list: unknown) -> string[]` – getrimmt, ohne Dubletten (ohne Gross/Klein), nur gültige, höchstens 8.
- `cleanOutdated(raw: unknown, lesson, sources: object[]) -> object[]` – Regeln «Daten» des Designs; `element` fällt weg, wenn es im Schritt (`sceneOf(lesson, step-1).elements`) nicht vorkommt.
- `canVerify(lesson) -> boolean` – `sourceType === "document"`, keine Bilder, keine Abzweigungen.
- `visibleOutdated(lesson, i) -> object[]` – Einträge des Schritts `i` (0-basiert) ohne `hidden`.
- `findIn(text: string, find: string) -> number` – Position der wörtlichen Stelle oder -1.
- `buildTermsPrompt(lesson) -> string`, `suggestTerms(sample, lesson) -> Promise<string[]>` (leer bei Fehler).
- validateLesson behält `outdated` (Form und Längen wie oben, `hidden` nur `true`), `verifiedAt` (echtes Datum), `verifyTerms` (`cleanTerms`).

- [ ] Tests: Abweisungen (`https://x`, `www.x.ch`, `a@b.ch`, `10.0.0.1`, `2001:db8::1`, `12345`, `"a\nb"`, 61 Zeichen); Dubletten; 9 → 8. `cleanOutdated`: Schritt 0/99 weg, leere note weg, url nicht in sources weg, http weg, Sperrliste (reddit) weg, fremdes element entfernt, 13 → 12, Längen gekürzt. `canVerify`. validateLesson behält und begrenzt die Felder.
- [ ] Rot sehen, umsetzen, grün sehen, committen.

### Aufgabe 2: Speicher und Abgleich

**Dateien:** `src/store.js` (applyChecks, exportAll, importAll, pruneQueue, neu `setOutdatedHidden(id, index, hidden)`), `src/app.js` (sideOf, watchQueue-Filter), `src/sync.js`; Test neu `tests/verify-store.test.js`.

- `applyChecks` nimmt `check` und `verify`. Bei `verify` zusätzlich: Lektion muss `sourceType: "document"` sein, sonst Fehler «Das Ergebnis der Prüfung war unbrauchbar.»; Patch enthält `outdated: cleanOutdated(r.outdated, fresh, r.sources)`, `verifiedAt` (= checkedAt), `verifyTerms: cleanTerms(q.terms)`. Neue Prüfung ersetzt alle Hinweise (auch `hidden`).
- Sicherung: erledigte `verify` mit Ergebnis gehen mit; Import nimmt `verify` wie `check` (mit `terms` über `cleanTerms`).
- `sideOf` enthält `outdated`, `verifiedAt`, `verifyTerms`; `sync.js` übernimmt sie in die offene Lektion; Meldung bei `verify`: «Die Unterlage wurde mit der Recherche geprüft.»

- [ ] Tests: Übernahme (Schritte, Status, asOf, Karten, Fortschritt unverändert; Eintrag gelöscht); unbrauchbares Ergebnis → Fehler; Lektion keine Unterlage → Fehler; zweite Prüfung ersetzt ausgeblendete; Sicherung/Import; `setOutdatedHidden` schreibt nur `outdated`; Abgleich: fremde Prüfung baut die offene Lektion neu auf, eigene Ausblendung nicht (Schwerpunkt 1), laufende Wiedergabe → Hinweis (Schwerpunkt 4).
- [ ] Rot, umsetzen, grün, committen.

### Aufgabe 3: Task-Text

**Dateien:** `task/queue-prompt.md`, `EINRICHTUNG.md`; Test in `tests/verify-store.test.js`.

- Neuer Absatz «"verify"» nach «"check"» mit dem Wortlaut des Designs (Abschnitt «Task-Text»); `first` gilt auch für `verify`; Schritt 6 nennt `verify` wie `check`; Eigentumsregel nennt `verify`.
- [ ] Test: Text enthält `"verify"`, «Kein anderes Wort aus der Lektion», `"outdated"`, «Hersteller-Quelle ausdrücklich belegt», und die Regel `type "pdf"` ohne Websuche bleibt. Rot, umsetzen, grün, committen.

### Aufgabe 4: Knopf, Dialog, Auftrag

**Dateien:** neu `src/verify-view.js` (`verifyDialog(ctx, cur, lesson, { say, onStart }) -> { el, open(button) }`), `src/research-progress.js`, `src/lesson-regen.js`, `src/map-view.js`, `src/branch-view.js` (wie check behandeln), `src/lesson-view.js`; Test neu `tests/verify-app.test.js`.

- Knopf sichtbar, wenn `canVerify`; Beschriftung «Gründlich recherchieren», nach einer Prüfung «Aktualisieren»; Klick ohne wartenden/gescheiterten Auftrag öffnet den Dialog statt sofort anzulegen. Wartend, gescheitert, «Jetzt starten», Ladebalken und Texte wie bei `check` («Wird jetzt geprüft», «Prüfung fehlgeschlagen: …»).
- Dialog (Inline-Bereich, `role="dialog"`, Titel «Unterlage mit Recherche prüfen»): Abschnitte «Das bleibt», «Das kommt dazu», «Das geht ins Web: nur diese Suchbegriffe» mit Liste (je Begriff ein Knopf «Begriff entfernen: X»), Eingabe + «Begriff hinzufügen», Hinweis «Nie vorgeschlagen: …», «Recherche starten» / «Abbrechen», Hinweis zum Kontingent. Fokus auf den Titel; Escape/Abbrechen schliesst, Fokus zurück auf den Knopf. Vorbelegt: `verifyTerms`, sonst Vorschlag aus `suggestTerms`. Ungültige Eingabe: Meldung mit Grund, Begriff kommt nicht dazu. «Recherche starten» ohne Begriff: Meldung «Gib mindestens einen Suchbegriff an.», nichts startet.
- Auftrag: `{ type: "verify", first: true, lessonId, topic, terms, language, mode }`, dann `startQueue` wie bisher.
- [ ] Tests: Sichtbarkeit (Unterlage ja, mit Bild nein, Website nein, Claude-Lektion: bisheriger Knopf); Dialog-Fokus hin und zurück; Vorschlag erscheint, Entfernen/Hinzufügen; Abweisung `https://intern.firma.ch`; ohne Begriff kein Auftrag; Auftrag enthält genau die bestätigten Begriffe und keinen weiteren Lektionstext; «Alle Lektionen erneuern» lässt Unterlagen weiter aus. Rot, umsetzen, grün, committen.

### Aufgabe 5: Anzeige nach Variante B

**Dateien:** `src/verify-view.js` (`outdatedHead`, `outdatedBox`, `markBoard`, `markText`), `src/player.js` (Option `decorate(index)` nach `showLines`, vor `narr.prepare`), `src/narrate.js` (`wrapWords` überspringt Text in `[data-extra]`), `src/lesson-view.js`, `src/lesson-head.js`/Abzeichen, `src/sheet.js`, `src/map.js`, `styles.css`; Test in `tests/verify-app.test.js`.

- Kopf: Abzeichen «Eigene Unterlage · geprüft am T.M.JJJJ»; `details#outdated` «N Stellen veraltet» (1: «1 Stelle veraltet») mit Liste «Schritt N: find → now» als Knöpfe (Sprung zum Schritt); ausgeblendete mit «(ausgeblendet)» und «Wieder einblenden». Null: `span` «Keine veraltete Stelle gefunden».
- Schrittliste: Zusatz `span.old` «veraltet» am Schritt mit sichtbarem Eintrag.
- Unter der Tafel `section#outdated-box` «Seit deiner Unterlage geändert», «aus der Recherche vom …», je Eintrag «In der Unterlage» / «Heute» + note, Quelle (Host · Hersteller), «Hinweis ausblenden» (Fokus danach auf den Schritttitel).
- Tafel: Element mit `data-el = element` bekommt Klasse `outdated`; darunter `text.outdated-note` «heute: …» in eigener Ebene, ohne Animation, auch im Erzählmodus.
- Text: `span.outdated` um `find`, danach `span.old[data-extra]` «veraltet».
- Spickzettel: Abschnitt «Seit der Unterlage geändert».
- Wandtafel: geprüfte Unterlage mit gelbem Rahmen (Klasse `researched`) und Zusatz «N veraltet» am Blatt-Symbol; aria-label ergänzt.
- [ ] Tests: jede Stelle oben; ausblenden/einblenden; Stimme liest unveränderten Text (`voice.speak`-Zeilen gleich); Erzählmodus: Wörter decken sich weiter (Schwerpunkt 2); `find` über einen Begriff hinweg → keine Textmarkierung, Rest bleibt (Schwerpunkt 3); ruhige Darstellung: Markierung da, keine Animation/Transition-Klasse. Rot, umsetzen, grün, committen.

### Aufgabe 6: Englisch, Farben, Messung im Chrome

- Alle neuen Texte in `src/i18n-en.js` (Muster für Zahlen und Datum); `tests/i18n.test.js` grün.
- Farbe `--outdated` je Design; Kontrast im Chrome gemessen (alle fünf Designs ≥ 4.5:1), 390 px ohne waagrechtes Rollen, ruhige Modi: `transition`/`animation` an Markierungen `none`.
- Volle Suite zweimal, Lint, `src/app.js` < 450.

### Aufgabe 7: Prüfer, Doku, Merge

- Unabhängiger Prüfer (Subagent, Opus) über den ganzen Branch; Befunde mit Test beheben, nachprüfen.
- Doku: `docs/Neuerungen-2.md` (Abschnitt mit PR-Nummer), `docs/Stand-und-Bedienung.md` (Bedienung und Grenze der Vertraulichkeit), `EINRICHTUNG.md`, `docs/Technik-und-Verlauf.md`, `docs/Uebergabe.md` («Zu veröffentlichen»: PR, Dateien, neuer Task-Text mit Opus 5.5; offene Punkte).
- PR, Merge, Worktree aufräumen, «Veröffentlichen: PR N».
