# Gegenprüfung einrichten und Probelauf (Stufe 2, 24.12.2026)

Kurzanleitung für Guy. Stufe 1 der Vertrauenslogik ist live. Stufe 2 (PR «Stufe 2: Gegenprüfung blind …») bringt den zweiten Task, der jede Aussage an ihrer Quelle prüft. Erst danach zeigt die App «belegt».

**Schalter (Entscheid Guy, 24.12.2026):** Die Gegenprüfung ist eine Option unter Einstellungen → «Recherche-Task» → «Gegenprüfung jeder Aussage einschalten (Probe)», Standard **aus**. Aus: Die App startet keinen zweiten Task, und neue Aufträge tragen kein `"trust": 2`; der Recherche-Task schreibt dann keine Aussagen und recherchiert und bewertet wie bisher. Ein: Neue Recherchen (research, refresh) bekommen `"trust": 2`, schreiben jede Aussage mit Belegstelle, und die App startet die Gegenprüfung. Der Schalter liegt in `settings/crosscheck` (Feld `on`), nicht in der Sicherung.

## A. Task «Wandtafel Gegenprüfung» anlegen (etwa 5 Minuten)

Den Task **ausserhalb eines Projekts** anlegen, wie den Recherche-Task. Ein Task, den ein Projekt-Thread anlegt, bekommt alle Connectors des Projekts (Gmail, Microsoft 365, Chrome, Veröffentlichen) und läuft jeden Lauf als neuer Thread (geprüft am 24.12.2026).

1. Öffne in claude.ai einen **neuen Chat ausserhalb jedes Projekts**. Der Connector «Claude Code Remote» muss eingeschaltet sein.
2. Öffne die Datei «gegenpruefung-auftrag.md», die Claude dir im Thread angehängt hat (abgelegt unter `/mnt/project-files/anleitungen/`). Sie ist schon mit dem slug deiner App erzeugt und gleich wie `node task/build-crosscheck.js <slug>`. Kopiere ihren ganzen Text.
3. Schreib in den Chat diesen Satz und füge darunter den kopierten Text ein:

   ```
   Lege mit create_trigger einen geplanten Task «Wandtafel Gegenprüfung» an. Zeitplan CRON_TZ=Europe/Zurich 0 0 29 2 * (nur von Hand), Modell claude-opus-5-6 (wie der Task «Wandtafel Warteschlange», laut get_trigger am 24.12.2026), ohne Repository und ohne Connectors. Der Auftrag ist genau der Text unter dieser Zeile, unverändert. Nenne mir danach nur die ID (trig_…).
   ```

4. Prüfe die Antwort: Die ID beginnt mit `trig_`. Bitte den Chat danach immer, mit `get_trigger` Modell, Repository und Connectors zu zeigen, und vergleiche mit dem Recherche-Task. Offen und erst im Probelauf geklärt: wie der Task die Datenbank erreicht. Der Recherche-Task hat die Connectors «Claude_Docs» und «Claude_Code_Remote»; schreibt die Gegenprüfung im Leerlauf (Teil B, Schritt 4) «keine Datenbank», braucht sie dieselben.
5. Gib die ID an Claude im Projekt weiter. **Eintragen tust du sie selbst**, erst nach dem Live-Gang, in der App unter Einstellungen → «Gegenprüfung»: Die App startet nur eine ID, die auf diesem Gerät eingetragen oder bestätigt ist.

## B. Probelauf an 2–3 Lektionen (etwa 30 Minuten)

Neue Aussagen nach der neuen Regel entstehen nur mit dem neuen Recherche-Auftrag. Der Probelauf ist darum ein kleiner Live-Gang.

1. **Andere Fenster schliessen:** Schliesse alle anderen Fenster und Geräte mit der App. Ein Fenster mit der alten Fassung könnte geprüfte Lektionen speichern.
2. **Sichern (nur als Notnetz):** App → Einstellungen → «Daten und Technik» → «Sicherung» → herunterladen. Den heutigen Recherche-Auftrag hat Claude schon gesichert (`/mnt/project-files/anleitungen/recherche-auftrag-vor-stufe2.md`, 64 374 Bytes, gelesen am 24.12.2026).
3. **Stand notieren:** Version der App (heute live: 1798074993-583c) und deinen Verbrauch in claude.ai (Einstellungen → Nutzung).
4. **Einschalten (Claude, nach deinem Ja):** Stufe 2 zusammenführen und veröffentlichen, mit Datenbank-Regel `crosscheck` in der Deklaration, Recherche-Auftrag neu setzen. Danach schaltest du in den Einstellungen «Gegenprüfung jeder Aussage einschalten (Probe)» ein, trägst die ID der Gegenprüfung ein (Teil A, Schritt 5) und drückst einmal «Jetzt prüfen». Erwartet: «Keine Lektion wartet auf die Gegenprüfung.» Der Task-Lauf auf claude.ai/code sagt «kein offener Eintrag».
5. **2–3 Lektionen recherchieren:** am besten **neue Themen** («Gründlich»), z. B. eines mit klarer Behörde (BAG) und eines mit Studien. «Aktualisieren» einer alten Lektion schreibt sie ganz neu. Die App sichert vorher die heutige Fassung, und du kannst sie mit «Frühere Fassung zurückholen» wiederherstellen; gesehene Schritte beginnen in der neuen Fassung neu.
6. **Gegenprüfung:** startet nur mit «Jetzt prüfen», in der Lektion oder in den Einstellungen (seit 26.12.2026; vorher auch von selbst). Nach 5–10 Minuten zeigt die Lektion je Aussage «belegt», «eine Quelle», «noch nicht erwiesen», «nicht geprüft» oder «nicht belegt» mit Grund.
   - «Gegenprüfung nicht eingerichtet»: ID fehlt oder ist auf diesem Gerät nicht bestätigt.
   - «letzte Prüfung ohne Ergebnis»: Der Start scheiterte, oder der Lauf brach ab. Lauf auf claude.ai/code ansehen, dann «Jetzt prüfen».
   - «Quelle war nicht lesbar»: «Jetzt prüfen» versucht es nochmals und liest nur die fehlenden Quellen.
7. **Ansehen:** Stimmen die Stufen? Steht bei «nicht belegt» ein verständlicher Grund? Blieb dein Lernstand erhalten?
8. **Kosten messen:** Verbrauch wieder ablesen; Dauer je Lauf auf claude.ai/code unter den geplanten Tasks. Claude rechnet daraus die Kosten für alle Lektionen hoch (am 24.12.2026 rund 112).
9. **Entscheiden:** Passt es, bleibt alles so. Sonst der Rückweg unten.

## C. Rückweg ohne Sicherung einlesen

«Sicherung einlesen» mischt und ersetzt nicht: Es setzt den Lernstand und den Kartenstand aller Lektionen in der Datei auf den Stand der Sicherung zurück und löscht frühere Fassungen. Deshalb ist es nur das Notnetz. Der Rückweg in dieser Reihenfolge:

1. **Du:** Einstellungen → «Gegenprüfung» → Schalter aus. Das genügt meist schon: Neue Recherchen laufen wie bisher, kein zweiter Task startet. Für den ganzen Rückweg zusätzlich die ID leeren, sonst startet die ältere Fassung den Task bei jedem Öffnen.
2. **Claude:** Einträge in `crosscheck` löschen, den alten Recherche-Auftrag aus der gesicherten Datei setzen, App-Version 1798074993-583c wiederherstellen.
3. **Du:** Probelektionen löschen, wenn du sie nicht behalten willst. Mit der älteren Fassung zeigen sie Aussagen mit dem Urteil «nicht belegt» als «in Prüfung», nie als belegt.
4. Aktualisierte alte Lektionen: vor dem Rückweg «Frühere Fassung zurückholen».

Gut zu wissen: Das Einlesen einer Sicherung bringt kein «bestätigt» mit. Die eingelesenen Lektionen nach neuer Regel werden erst nach «Jetzt prüfen» neu gegengeprüft (seit PR 309). Das kostet Kontingent.

## D. Im Probelauf ansehen (neu, ohne Mockup gebaut)

- Karteikarten zu einer nicht belegten Aussage sind pausiert; in «Karteikarten» steht oben, wie viele und warum. Unsicher zugeordnete Karten tragen einen Hinweis. Die Zuordnung ist eine Näherung über gleiche Wörter: Eine Karte mit anderen Worten (z. B. «Wie viel Prozent? / 40») bleibt ohne Hinweis.
- Am Ende eines Schritts mit nicht belegter Aussage steht ein Hinweis-Satz zum Lesen; vorgelesen wird er nicht (Entscheid Guy, 24.12.2026).
- Gefällt dir das Aussehen nicht, sag es: es lässt sich ändern oder abschalten.
