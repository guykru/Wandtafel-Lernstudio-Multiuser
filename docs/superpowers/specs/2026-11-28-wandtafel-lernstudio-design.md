# Wandtafel Lernstudio – Design (Version 1)

Stand: 28.11.2026 · Status: Entwurf zur Freigabe durch Guy

## 1. Zweck und Warum

Guy lernt am besten optisch: wenn ihm jemand etwas erklärt oder zeigt, gerne mit Demos. Das Wandtafel Lernstudio ist eine persönliche Lern-App, die zu beliebigen Themen (IT/Zertifizierungen, eigene Unterlagen, Websites, andere Themen und Sprachen) animierte Tafel-Lektionen mit Stimme und Klick-Demos erzeugt.

Charakter: **Entdeckungswerkzeug, kein Prüfungstrainer.** Man folgt der Neugier, verzweigt von Begriff zu Begriff, und die App merkt sich, was entdeckt wurde.

Guy will **nicht** für den Alltag den Claude-Chat benutzen müssen: alles Wichtige läuft in der App; der Chat ist nur Notweg.

## 2. Ziele

- Lektion auf Abruf zu einem Thema, aus PDF, aus eingefügtem Text oder aus einer Website-URL.
- Lektion = 5–8 Schritte; pro Schritt ein animiertes Tafelbild + gesprochener Text, Weiter/Zurück, Auto-Play.
- Klick-Demos: (a) interaktive Diagramme (Schalter umlegen → Folge sehen), (b) schematische Admin-Fenster zum Durchklicken (vereinfacht, kein Nachbau echter Konsolen/Marken).
- Sprachfrage mitten in der Lektion: Lektion pausiert, kurze Antwort auf der Tafel + gesprochen, Knopf «Als Unterlektion vertiefen».
- Jeder Begriff auf der Tafel anklickbar → Unterlektion, verknüpft mit der Ursprungslektion.
- Startseite = **Wissenslandkarte** (Knoten = Lektionen, Kanten = «vertieft von»).
- Karteikarten automatisch pro Lektion, freiwillige Wiederholung.
- Fortschritt gespeichert: Lektionen, Landkarte, Karteikarten, gesehene Schritte.
- Jede Lektion zeigt **Stand (Datum) und Quelle** (Claude-Wissen / Unterlage / Website / recherchiert) und eine Markierung «Schnell» oder «Recherchiert».
- Vorwissen-Profil, in der App einstellbar (Standard: «Citrix-/FSLogix-Admin»). Bei IT-Themen erklärt die App über Vergleiche (z. B. Host Pool ≈ Delivery Group) und überspringt bekannte Grundlagen; bei Themen ohne IT-Bezug wird das Profil nicht verwendet bzw. ist abschaltbar.
- Pilotthema für Abnahme: **Azure Virtual Desktop (AVD)**.

- **Hauptgerät:** installierte Mac-App (via `desktop`) mit Claude-Stimme und präzisem Takt. Zweitweg: iPad und Safari mit eingebauter Stimme. Sprachfragen haben überall zusätzlich Tastatureingabe (falls `dictation` fehlt).
- **Mehrsprachigkeit im Format:** Jede Sprechzeile und jede Karteikartenseite trägt ein Sprachfeld (`language`), damit später Fremdsprachen gelernt werden können (gemischte Sätze, Karten in beide Richtungen). Eine eigene Fremdsprachen-Ansicht ist nicht Teil von Version 1.

## 3. Nicht-Ziele (Version 1)

- Mehrbenutzer, Login, getrennte Fortschritte, Teilen mit Kunden/Kollegen.
- Streaks, Punkte, Erinnerungen, Prüfungsmodus.
- Word-, PowerPoint- und andere Formate als Quelle (nur PDF, Text, URL).
- Premium-Stimme über externen Dienst.
- Native macOS-App.

## 4. Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Guy muss für normale Nutzung in den Claude-Chat wechseln.
- Lektionen sehen jedes Mal anders aus oder brechen in der Darstellung.
- Die App erzeugt Druck (Pflicht-Wiederholungen, Abzeichen).
- Veraltete Cloud-Infos ohne sichtbaren Hinweis.
- Stimme und Animation laufen spürbar auseinander, wo die Claude-Stimme verfügbar ist.

## 5. Rahmenbedingungen (geprüft)

Plattform: eine Web-App, veröffentlicht als privates Claude-Artifact; auf dem Mac über die Fähigkeit `desktop` als App installierbar (GUI, kein Terminal). Läuft auch auf iPad/iPhone im Browser.

Verfügbare Fähigkeiten der Artifact-Laufzeit (Contract 0.2.99):
- `sample` – Claude aus der Seite fragen (gedächtnislos; Anweisungen + Daten + Format bei jedem Aufruf mitsenden; **keine Websuche**; erste Nutzung fragt Zustimmung; Ratenlimits möglich).
- `tts` – Claude-Stimme; meldet per `onLine` den Beginn jeder Zeile → Animations-Takt. **Nicht verfügbar in Safari und den Mobile-Apps** (liefert `null`). Max. 2000 Zeichen pro Aufruf, Sprache per `language` setzbar.
- `dictation` – Sprache zu Text (für Sprachfragen).
- `db` – persistente Daten; von Claude-Sitzungen über db_get/db_list/db_query/db_write lesbar und schreibbar. Pfad `data/users/<id>/` ist privat selbst vor dem Besitzer und damit für Claude unerreichbar → **alles, was Claude lesen/schreiben muss, liegt in geteilten Pfaden mit Schreibrecht nur für den Besitzer.**
- `assets` – PDF-Uploads speichern.
- `mcp` – Connectors des Nutzers (aktuell keiner, der Webseiten abruft).
- Sicherheitsregel der Plattform: Antworten von Claude, DB-Inhalte und Connector-Daten dürfen **nie als Markup** eingesetzt werden (nur textContent / escapen). Links nur, wenn sie mit https:// beginnen.
- Die Seite selbst kann fremde Websites nicht abrufen (CORS / Sandbox).

## 6. Ansätze (betrachtet)

**A – Tafel-Engine + Szenenbeschreibung.** Die App enthält eine feste Zeichen- und Animations-Engine mit einem Baustein-Katalog. Claude liefert pro Lektion nur strukturiertes JSON (Bausteine, Positionen, Animationen pro Schritt, Sprechtext, Karteikarten). Einheitlicher Look, zuverlässig, sicher (kein Markup von Claude), kleine Datenmengen. Grenze: nur, was die Bausteine können.

**B – Claude zeichnet jede Tafel frei (SVG/HTML).** Flexibel, aber durch die Plattform-Sicherheitsregel ausgeschlossen, uneinheitlich und fehleranfällig. **Verworfen.**

**C – Lektionen ausserhalb der App mit Websuche bauen, App spielt nur ab.** Höchste Qualität und Aktualität, aber ohne spontanes Entdecken in der App.

**Gewählt (von Guy): Kombination A + C, mit C automatisiert.**
- Spontan in der App → **Schnellversion** über A (`sample`), sofort.
- Knopf «Gründlich recherchieren», «Aktualisieren» oder eine URL → Eintrag in die **Warteschlange** in der App-DB.
- Ein **geplanter Task** (Claude-Sitzung in der Cloud, alle 3 Stunden zwischen 07 und 22 Uhr, Zeitzone Europe/Zurich) liest die Warteschlange, recherchiert mit Websuche bzw. ruft die URL ab, erzeugt eine Lektion im **gleichen JSON-Format** und schreibt sie per db_write zurück; Markierung wechselt auf «Recherchiert», mit Quellen. Leere Warteschlange → sofort beenden.
- Notweg: Guy kann im Chat «arbeite die Warteschlange ab» sagen.

## 7. Festgelegter Aufbau (Entscheide von Guy)

### 7.1 Lektionsablauf
- 5–8 Schritte, Weiter/Zurück, Auto-Play (Schritt läuft durch, sobald der Sprechtext fertig ist).
- Pro Lektion: Stimme umschaltbar (Claude-Stimme / eingebaute Stimme / aus).
- Stimme: Claude-Stimme, wo verfügbar; sonst automatisch eingebaute deutsche Systemstimme (Web Speech API). Bei eingebauter Stimme folgt die Animation dem Schritt ungefähr (Satzgrenzen über `boundary`-Events, falls vorhanden, sonst zeitbasiert).
- Sprache: Erklärtext Deutsch mit Schweizer Schreibweise (kein ß); Fachbegriffe englisch wie im jeweiligen Produkt.

### 7.2 Klick-Demos
- Beide Formen: interaktive Diagramme und schematische Admin-Fenster. Ein Schritt kann eine Demo enthalten; die Demo ist ebenfalls JSON-beschrieben und wird von der Engine aus festen Bausteinen gebaut.

### 7.3 Sprachfragen
- Mikrofon-Knopf → Lektion pausiert → `dictation` → `sample` mit Kontext (Lektion, aktueller Schritt, Profil) → kurze Antwort auf der Tafel (Textfeld/Overlay) + gesprochen → Knopf «Als Unterlektion vertiefen» legt einen neuen Knoten an.

### 7.4 Landkarte und Verzweigung
- Startseite ist die Landkarte. Jeder Begriff in einer Lektion, den Claude als Begriff markiert, ist anklickbar → Unterlektion (Schnellversion) → neuer Knoten, mit Kante zur Ursprungslektion.
- Neue Wurzelthemen über ein Eingabefeld auf der Landkarte (Thema, PDF-Upload, Text einfügen, URL).

### 7.5 Quellen
- Thema: Schnellversion sofort.
- PDF / Text: Text wird in der Seite extrahiert und an `sample` übergeben; Quelle = Unterlage. **Grosse PDFs** (über einer vom Bauenden festgelegten Textmenge) gehen in die Warteschlange und werden vom geplanten Task verarbeitet.
- URL: Eintrag in die Warteschlange (Seite kann nicht selbst abrufen). Anzeige «wird verarbeitet, nächster Lauf um HH:MM». Ausweichweg in der App: Seitentext einfügen oder Seite als PDF hochladen.
- Connector-Weg: Option erscheint nur, wenn ein passender Connector verbunden ist (heute keiner).

### 7.6 Aktualität
- Jede Lektion: «Stand: Datum · Quelle: …».
- Bei Cloud-Themen und Schnellversionen ein Hinweis «evtl. veraltet» mit Knopf «Aktualisieren» (→ Warteschlange).

### 7.7 Wiederholung
- Karteikarten automatisch pro Lektion; Wiederholungsansicht freiwillig; keine Streaks, Punkte oder Erinnerungen.

### 7.8 Look
- **Variante A – klassische Kreidetafel**: dunkelgrüne Tafel mit Holzrahmen, kreideweisse Linien mit leicht unregelmässigem Strich, Kreidegelb für Hervorhebungen, handschriftliche Schrift für Titel und Beschriftungen; für längere Texte (Sprechtext, Antworten) eine ruhigere, gut lesbare Schrift. Animation: Linien «zeichnen sich» (Strich-Animation), Elemente erscheinen schrittweise.

## 8. Datenmodell (Vorschlag, alles in geteilten DB-Pfaden, Schreiben nur Besitzer)
- `lessons/{id}` – Titel, Thema, Status (schnell/recherchiert), Stand, Quellen, Profil-Verwendung, Schritte[] (Szenen-JSON, Sprechtext mit `language` pro Zeile, Demo), Begriffe[], Karteikarten[] (mit `language` pro Seite).
- `edges/{id}` – Verbindungen zwischen Lektionen (von, nach, Begriff). Die Landkarte ist ein **Netz**: Wird ein Begriff angeklickt, zu dem schon eine Lektion existiert (Abgleich über normalisierten Titel), wird die bestehende Lektion geöffnet und nur eine Kante ergänzt – kein Duplikat.
- `map/{id}` – Landkarten-Positionen.
- **Ersetzen statt Versionieren:** «Gründlich recherchieren» / «Aktualisieren» ersetzt die Lektion unter derselben id. Kanten zu Unterlektionen bleiben bestehen (auch wenn der Begriff in der neuen Fassung fehlt); `progress` wird zurückgesetzt; Karteikarten werden neu erzeugt.
- `queue/{id}` – Typ (recherche/aktualisieren/url), Lektion oder URL, Status (offen/in Arbeit/fertig/Fehler), Zeitstempel, Fehlermeldung.
- `progress/{lessonId}` – gesehene Schritte, letzter Besuch.
- `settings/main` – Vorwissen-Profil, Standardstimme, Auto-Play.
- Lektions-JSON hat eine Versionsnummer (`schemaVersion`), damit Engine und Task dasselbe Format sprechen.

## 9. Risiken und erster Bauschritt
1. **Probelauf geplanter Task** (zuerst): prüfen, ob eine geplante Cloud-Sitzung die Artifact-DB-Werkzeuge hat und in die DB schreiben darf. Falls nein: Guy sofort informieren, Ansatz neu besprechen (der Chat-Notweg allein widerspricht dem Anti-Ziel).
2. Ratenlimits und Ausgabelänge von `sample`: Schnellversion braucht höchstens 3 Aufrufe (z. B. Gliederung, dann Schritte in Teilen); Fehler sichtbar, kein Endlos-Wiederholen.
3. Qualität der Szenen-JSON: Engine validiert das JSON und fällt bei ungültigen Teilen auf einen einfachen Text-Schritt zurück statt abzubrechen.

## 10. Abnahme (Pilot AVD)
- Guy startet «Azure Virtual Desktop» auf der Landkarte und erhält eine Schnellversion mit 5–8 animierten, gesprochenen Schritten im Kreidetafel-Look, inkl. mindestens einer Klick-Demo und Citrix-Vergleichen.
- Klick auf einen Begriff (z. B. «Scaling Plan») erzeugt eine Unterlektion, sichtbar auf der Landkarte.
- Sprachfrage während der Lektion liefert eine kurze Antwort.
- «Gründlich recherchieren» liefert spätestens nach dem nächsten Task-Lauf eine recherchierte Version mit Quellen, ohne dass Guy den Chat öffnet.
- Eine URL wird über die Warteschlange zu einer Lektion.
- Nach erneutem Öffnen sind Landkarte, Lektionen, Karten und Fortschritt da.

## 11. Dem Bauenden überlassen
- Exakter Baustein-Katalog und JSON-Schema der Szenen (muss Kästen, Pfeile, Beschriftungen, Gruppen, Hervorhebungen, Schalter-Diagramme und schematische Fenster abdecken).
- Layout der Landkarte (Algorithmus, Zoom).
- Prompt-Texte für `sample` und den geplanten Task.
- PDF-Textextraktion (Bibliothek aus erlaubten CDNs).
- Details der Fehleranzeige.

## Entscheide, die Claude selbst getroffen hat (zur Kontrolle)
- Connector-Weg nur sichtbar, wenn ein passender Connector verbunden ist.
- Zeitzone Europe/Zurich für den Task-Takt.
- Daten in geteilten DB-Pfaden statt privatem Benutzerpfad (sonst kann der Task nicht schreiben).
- Engine-Fallback auf Text-Schritt bei ungültigem JSON.
- Recherchierte Fassung ersetzt die Lektion an derselben Stelle (keine Versionen).
- Grosse PDFs über die Warteschlange; Schnellversion bis 3 `sample`-Aufrufe.
- Landkarte als Netz mit Wiederverwendung bestehender Lektionen.
- Tastatureingabe als Ersatz für Sprachfragen überall.
