# Plattform-Branch

Der Branch `platform` dieses Forks ist die Fassung der Wandtafel, die auf der **Wandtafel-Plattform** läuft (Repository `wandtafel-host`). Die Plattform ersetzt claude.ai als Laufzeit: Sie stellt `window.claude.use()` mit Datenbank, KI-Aufrufen, Bildern, Downloads und Stimmen bereit, und jede Person wählt ihren KI-Anbieter (Anthropic, GitHub Copilot, Microsoft Foundry). Aufbau, Betrieb und Sicherheit der Plattform beschreibt das Repository `wandtafel-host` in `docs/`.

Die Änderungen halten die Wandtafel in claude.ai lauffähig. Sie betreffen Texte, Stimmen und eine Schrift, nicht die Logik der Lektionen.

## Änderungen gegenüber `main`

| Commit | Änderung | Warum |
|---|---|---|
| `235cf75` | Tests finden `task/build-prompt.js` auch unter Windows (`fileURLToPath`) | Tests laufen auf dem Entwicklungs-PC |
| `8779a58` | Schrift Caveat liegt selbst in `vendor/fonts/caveat` (SIL OFL) statt bei Google Fonts | Die Seite läuft mit `font-src 'self'` und lädt nichts von fremden Hosts |
| `4ba0a93` | Fehlermeldungen der KI ohne Bezug auf Claude (`no_sample`, `not_granted`, `image_rejected`, `images_unavailable`) | Der Anbieter ist frei wählbar |
| `784d790` | Eingebaute Stimme: die beste natürliche weibliche Stimme je Sprache, nie eine Stimme einer anderen Sprache; ohne passende Stimme laufen die Sätze still mit einem einmaligen Hinweis | Keine englische Stimme, die Deutsch liest |
| `7ec8f99` | Texte neutral: «die KI», «KI-Wissen», «natürliche Stimme» statt Claude (Deutsch und Englisch) | Der Anbieter ist frei wählbar |
| `2d7c7db` | Einstellungen: Stimme je Sprache wählen (natürliche Stimme der Plattform und eingebaute Stimme), neu `src/voice-choice.js` | Die Plattform bietet mehrere natürliche Stimmen an (`tts.voices`); jede Zeile trägt die Wahl (`voiceId`). Ohne diese Liste (claude.ai) bleibt die bisherige Auswahl |

## Zusammenspiel mit der Plattform

- Die Plattform liefert nur `index.html`, `styles.css`, `src/*.js` und `vendor/**` aus. `deploy.ps1` im Host-Repository kopiert genau diese Dateien ins Image.
- Vor den Skripten der Wandtafel lädt die Plattform `runtime.js`. Es bildet `window.claude` nach und tut nichts, wenn die echte Laufzeit (claude.ai) vorhanden ist.
- `dictation`, `desktop` und `mcp` bietet die Plattform nicht an. Die Wandtafel blendet Mikrofon und Recherche-Warteschlange dann aus.
- Die Datenbank der Plattform verhält sich wie `tests/fakes.js`. Das Host-Repository prüft das mit `tests/db-contract.test.js` gegen diese Datei.

## Neue Fassung von `main` übernehmen

```powershell
cd C:\Repos\wandtafel
git fetch upstream
git switch platform
git merge upstream/main
npm ci
npm test
```

Danach im Host-Repository `npm test` (Datenbank-Vertrag) und `.\deploy\deploy.ps1`.

Der Remote `upstream` zeigt auf `guykru/Wandtafel-Lernstudio`; Pushen dorthin ist absichtlich gesperrt (Push-URL `DISABLED-do-not-push-to-guys-repo`). Gepusht wird nur in das eigene Repository des Forks.
