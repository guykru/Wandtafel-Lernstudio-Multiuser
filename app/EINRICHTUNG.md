# Wandtafel Lernstudio einrichten

Diese Anleitung richtet eine **eigene, unabhängige Kopie** der App ein: mit eigener Datenbank, eigenen Lektionen und eigenem geplanten Task. Die Kopie hat keine Verbindung zur App der Person, von der du das Repository hast.

## Voraussetzungen

- Ein Claude-Konto mit bezahltem Plan. Die App speichert Daten und nutzt einen geplanten Task; beides gibt es nicht im Gratis-Plan.
- Zugriff auf dieses Repository. Es ist privat: Die Besitzerin oder der Besitzer muss dich einladen oder dir die Dateien als ZIP geben.
- Claude mit Code-Ausführung und der Möglichkeit, Artifacts zu veröffentlichen (Claude im Web oder Claude Desktop).

Du musst nichts von Hand programmieren. Claude erledigt die Schritte, du gibst die Aufträge.

## Schritt 1: App veröffentlichen

Gib Claude Zugriff auf das Repository (oder lade das ZIP hoch) und schreib:

> Veröffentliche aus diesem Repository ein privates Artifact mit dem Titel «Wandtafel Lernstudio». Die Seite besteht aus `index.html`, `styles.css` und allen Dateien unter `src/` und `vendor/` (ohne `vendor/pdfjs` lädt kein PDF). Verändere keine Datei. Deklariere danach genau die Fähigkeiten aus `EINRICHTUNG.md`, Abschnitt «Fähigkeiten».

Notier dir zwei Angaben aus Claudes Antwort:

- den **Link** der App
- den **slug** der App (eine Kennung in der Form `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`)

## Fähigkeiten

Die App braucht diese Deklaration (Claude setzt sie mit `declare_capabilities`):

```json
{
  "db": { "rules": [
    { "path": "lessons", "read": "owner", "write": "owner" },
    { "path": "edges", "read": "owner", "write": "owner" },
    { "path": "map", "read": "owner", "write": "owner" },
    { "path": "queue", "read": "owner", "write": "owner" },
    { "path": "queueText", "read": "owner", "write": "owner" },
    { "path": "progress", "read": "owner", "write": "owner" },
    { "path": "extras", "read": "owner", "write": "owner" },
    { "path": "former", "read": "owner", "write": "owner" },
    { "path": "crosscheck", "read": "owner", "write": "owner" },
    { "path": "settings", "read": "owner", "write": "owner" }
  ] },
  "user": {},
  "sample": { "images": true },
  "tts": {},
  "dictation": {},
  "assets": {},
  "desktop": {},
  "downloads": true,
  "mcp": { "servers": [ { "server": "Claude Code Remote", "tools": ["fire_trigger", "update_trigger"] } ] }
}
```

| Fähigkeit | Wozu |
|---|---|
| `db`, `user` | Lektionen, Wandtafel, Fortschritt und Einstellungen speichern |
| `sample` | Lektionen erzeugen, Fragen beantworten, Screenshots erklären |
| `tts` | Claude-Stimme (nur im Hauptfenster von Claude Desktop und in Chrome) |
| `dictation` | Fragen per Mikrofon |
| `assets` | eigene Screenshots speichern |
| `desktop` | als Mac-App installieren |
| `downloads` | Sicherung als Datei herunterladen |
| `mcp` | Knopf «Jetzt abarbeiten» startet den geplanten Task (`fire_trigger`), ebenso den Task «Wandtafel Gegenprüfung»; Einstellungen → «Recherche-Task» stellt seinen Zeitplan um (`update_trigger`, nur Zeitplan und Modell) |

Ohne `mcp` und den geplanten Task funktioniert die App trotzdem; es fehlen dann nur die recherchierten Fassungen.

## Schritt 2: Geplanten Task anlegen (für recherchierte Lektionen)

Der Task arbeitet die Warteschlange ab: «Gründlich recherchieren», «Nur Probleme und Praxis prüfen», die Prüfung eigener Unterlagen (Auftrag «verify», seit 3.12.2026), Websites und PDFs. Schreib Claude:

> Führe im Repository `node task/build-prompt.js <slug>` aus, mit dem slug meiner App, und lege mit dem ausgegebenen Text einen geplanten Task «Wandtafel Warteschlange» an. Er soll nur von Hand laufen (Zeitplan `CRON_TZ=Europe/Zurich 0 0 29 2 *`, Modell Opus 5.6) und ohne Rückfragen arbeiten.

**Sicherheit des Tasks (Sicherheitsprüfung 12.2026):** Der Task liest fremde Webseiten. Gib ihm darum nur, was er braucht: die Datenbank des Artifacts, Websuche und Seitenabruf. Kein Repository, keine weiteren Connectors (insbesondere nicht «Claude Code Remote» und «Claude Docs»): entferne sie in den Einstellungen des Tasks, falls sie voreingestellt sind. So kann eine manipulierte Seite den Task höchstens zu falschen Einträgen in der Datenbank verleiten, und die prüft die App beim Lesen nochmals.

Automatische Läufe (alle 3 Stunden von 7 bis 22 Uhr) schaltest du später in der App ein: Einstellungen → «Recherche-Task» → «Automatisch alle 3 Stunden».

Seit 4.12.2026 erledigt jeder Lauf genau einen Auftrag (weniger Nutzung pro Auftrag); «Jetzt abarbeiten» in der App startet Lauf um Lauf. Seit PR 126 (4.12.2026) prüft «Aktualisieren» bei belegten Lektionen zuerst, ob sich etwas geändert hat (Auftrag `refresh` mit `"ifChanged": true`), und schreibt nur dann neu. Hast du den Task vor diesem Stand angelegt, erzeuge den Task-Text neu (`node task/build-prompt.js <slug>`) und aktualisiere den Task mit Modell Opus 5.6. Ohne den neuen Text schreibt der alte Task jede Lektion wie bisher ganz neu (das Feld `ifChanged` kennt er nicht). Mit PR 129 (4.12.2026) ist dieser Absatz geschärft (Prüfung vor jeder anderen Recherche, Grund bei «geändert»); auch dafür den Task-Text neu erzeugen. Mit PR 135 (4.12.2026) prüft die Änderungsprüfung eine Seite «What's new», «Release notes» oder «Known issues» immer mit, und für Videos («watch») gelten zusätzlich 1 Suche und 3 Seiten; auch dafür den Task-Text neu erzeugen und den Task mit Modell Opus 5.6 aktualisieren. Mit PR 140 (4.12.2026) legt der Task zuerst eine Belegliste an, hat höhere Richtwerte und schreibt zu jeder Quelle, was sie belegt ("supports"); auch dafür den Task-Text neu erzeugen und den Task mit Modell Opus 5.6 aktualisieren.

Notier dir die **ID des Tasks** aus Claudes Antwort. Sie beginnt mit `trig_`.

Wichtig: Der Text des Tasks enthält den slug deiner App. Ein Task mit fremdem slug schreibt in die falsche App oder scheitert.

### Schritt 2b: Task «Wandtafel Gegenprüfung» anlegen (seit 24.12.2026)

Recherchen nach der neuen Vertrauenslogik schreiben zu jeder tragenden Aussage eine Belegstelle. «Belegt» zeigt die App erst, wenn ein zweiter Task jede Aussage unabhängig an ihrer Quelle geprüft hat. Bis dahin steht «in Prüfung». Schreib Claude:

> Führe im Repository `node task/build-crosscheck.js <slug>` aus, mit dem slug meiner App, und lege mit dem ausgegebenen Text einen geplanten Task «Wandtafel Gegenprüfung» an, nur von Hand (Zeitplan `CRON_TZ=Europe/Zurich 0 0 29 2 *`), mit demselben Modell wie der Recherche-Task.

Für ihn gilt dieselbe Sicherheit wie für den Recherche-Task: nur Datenbank, Websuche und Seitenabruf. Er liest und schreibt nur die Collection `crosscheck` (Aussagen ohne gesprochenen Text hinein, sein Urteil heraus); die App trägt das Urteil selbst in die Lektion ein. Die Datenbank-Regel `crosscheck` (oben) muss in der Deklaration der App stehen. Leg ihn darum wie den Recherche-Task ausserhalb eines Projekts an: Ein Task, den ein Projekt-Thread anlegt, startet jeden Lauf als neuen Thread mit allen Connectors des Projekts (geprüft am 24.12.2026), etwa Mail und Veröffentlichen; das ist für einen Task, der fremde Webseiten liest, zu viel. Die App startet den Task nur, wenn du auf «Jetzt prüfen» tippst (in der Lektion oder in den Einstellungen); erst dann legt sie die Aussagen in der Collection `crosscheck` ab. Trag seine ID in den Einstellungen unter «Gegenprüfung» ein. Wie beim Recherche-Task startet die App nur eine ID, die auf diesem Gerät eingetragen oder bestätigt wurde.

## Schritt 3: App einstellen

1. Öffne die App über den Link.
2. Geh auf «Einstellungen».
3. Trag im Abschnitt «Recherche-Task» bei «Geplanter Task» die ID aus Schritt 2 ein.
4. Wähl die Version («Klar strukturiert» oder «Standard»), das Design, dein Vorwissen und deine Interessen.
5. Jede Änderung wird sofort gespeichert.

## Schritt 4: Ausprobieren

1. Gib auf der Wandtafel ein Thema ein und klick auf «Lektion erstellen». Beim ersten Mal fragt Claude nach deiner Zustimmung.
2. Klick in der Kopfzeile der Lektion auf «Gründlich recherchieren» und danach auf der Wandtafel «Jetzt abarbeiten».
3. Prüf unter «Einstellungen» → «Daten und Technik» → «Dieses Fenster», was in deinem Fenster verfügbar ist.

## Als Mac-App installieren

In Claude Desktop lässt sich das Artifact als eigene App installieren. Im Fenster der installierten App gibt es die Claude-Stimme und das Mikrofon nicht; dort spricht die eingebaute Stimme von macOS. Eine natürlichere Stimme lädst du in den macOS-Systemeinstellungen unter «Bedienungshilfen» → «Gesprochene Inhalte» → «Systemstimme» → «Stimmen verwalten».

## Aktualisieren

Kommt eine neue Fassung ins Repository, schreib Claude:

> Veröffentliche die geänderten Dateien aus dem Repository (`index.html`, `styles.css`, `src/`, `vendor/`) in meinem Artifact «Wandtafel Lernstudio». Falls sich `task/build-prompt.js` oder `src/generate.js` geändert haben, erzeuge den Task-Text neu mit meinem slug und aktualisiere den geplanten Task.

Deine Lektionen bleiben dabei erhalten. In der App lädt «Einstellungen» → «App aktualisieren» die neue Fassung.

## Daten sichern und umziehen

«Einstellungen» → «Sicherung herunterladen» schreibt Lektionen, Wandtafel, Fortschritt und Einstellungen in eine Datei. «Sicherung einlesen» stellt sie wieder her, auch in einer anderen Kopie der App. Eigene Bilder sind mit in der Datei, soweit sie sich laden lassen; die Meldung nennt fehlende. Aufträge aus der Warteschlange erscheinen mit dem Hinweis «Aus einer Sicherung eingelesen» und laufen erst nach «Nochmals versuchen».

## Grenzen

- Die App läuft nur innerhalb von Claude. Wer sie nutzt, braucht ein eigenes Claude-Konto; die Nutzung zählt gegen das eigene Kontingent.
- Teilst du deine Kopie über «Share», sehen andere deine Lektionen, können aber keine eigenen speichern. Sie können dabei auch deine Einstellungen (inklusive Profil und Interessen), die Warteschlange und die ID des geplanten Tasks lesen. Teile die Kopie deshalb nur mit Personen, denen du das zeigen willst. Für eigenes Lernen braucht jede Person ihre eigene Kopie.
- Bilder aus Hersteller-Dokumentationen lassen sich nicht automatisch holen. Eigene Screenshots funktionieren.
- Prüfung eigener Unterlagen: Ins Web gehen nur die Suchbegriffe, die du im Dialog bestätigst. Das regelt der Task-Text (Anweisung an den Task) zusammen mit der Prüfung der Begriffe in der App; eine technische Sperre des Webzugriffs gibt es nicht. Ein Task mit älterem Text kennt den Auftrag «verify» nicht: Nach einem Update den Task-Text neu erzeugen (Schritt 2) und den Task aktualisieren.

## Für Entwickler

- Tests: `npm install`, dann `npm test` (Node 22).
- Kein Build-Schritt: Die Seite lädt die ES-Module aus `src/` direkt.
- In der App ist nichts kontospezifisch fest eingetragen. Die ID des Tasks steht in den Einstellungen, der slug nur im erzeugten Task-Text.
