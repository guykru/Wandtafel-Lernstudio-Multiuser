# Wandtafel auf der Plattform

Der Ordner `app/` ist die Fassung der Wandtafel, die auf der **Wandtafel-Plattform** läuft. Er stammt aus dem Branch `platform` eines Forks von `guykru/Wandtafel-Lernstudio` und wurde mit `git subtree` samt Geschichte übernommen. Die Plattform ersetzt claude.ai als Laufzeit: Sie stellt `window.claude.use()` mit Datenbank, KI-Aufrufen, Bildern, Downloads und Stimmen bereit, und jede Person wählt ihren KI-Anbieter (Anthropic, GitHub Copilot, Microsoft Foundry). Aufbau, Betrieb und Sicherheit der Plattform beschreibt dieses Repository in `docs/` (eine Ebene höher).

## Änderungen gegenüber `main`

Seit PR 224 (8.12.2026) steht alles, was die Plattform früher allein änderte, auch in `guykru/Wandtafel-Lernstudio` `main`: Texte neutral («die KI», «KI-Wissen», «natürliche Stimme»), Stimme je Sprache wählen (`src/voice-choice.js`), eingebaute Stimme je Sprache, Schrift Caveat in `vendor/fonts/caveat` (SIL OFL) statt bei Google Fonts, Windows-fester Testpfad. `app/` unterscheidet sich von `main` nur noch in dieser Datei und in einer Zeile in `app/CLAUDE.md`. Ein `git subtree pull` läuft deshalb ohne Konflikte.

Neue Texte der Wandtafel bleiben anbieter-neutral (Regel in `app/CLAUDE.md`).

## Zusammenspiel mit der Plattform

- Die Plattform liefert nur `index.html`, `styles.css`, `src/*.js` und `vendor/**` aus. `deploy/deploy.ps1` kopiert genau diese Dateien ins Image.
- Vor den Skripten der Wandtafel lädt die Plattform `runtime.js`. Es bildet `window.claude` nach und tut nichts, wenn die echte Laufzeit (claude.ai) vorhanden ist.
- `dictation`, `desktop` und `mcp` bietet die Plattform nicht an. Die Wandtafel blendet Mikrofon und Recherche-Warteschlange dann aus.
- Die Datenbank der Plattform verhält sich wie `tests/fakes.js`. Die Plattform prüft das mit `tests/db-contract.test.js` (im Hauptordner) gegen diese Datei.

## Neue Fassung von `main` übernehmen

Guys Repository ist als Remote `guy` eingetragen. Das Arbeitsverzeichnis muss sauber sein.

```powershell
cd C:\Repos\wandtafel-platform
git fetch guy
git subtree pull --prefix=app guy main -m "Merge guykru/Wandtafel-Lernstudio main into app/"
cd app; npm ci; npm test; npm run lint; cd ..
npm test
.\deploy\deploy.ps1
```

- Konflikte entstehen meist dort, wo Guy Texte geändert hat, die hier neutral formuliert sind. Seine Änderung übernehmen und die Formulierung neutral halten («die KI», «the AI», «KI-Aufruf»).
- Neue Texte von Guy, die «Claude» nennen, ohne Konflikt durchsuchen und ebenfalls neutral formulieren; Tests, die den alten Wortlaut prüfen, mitziehen.
- `npm test` in `app/` dauert einige Minuten; bei einer hängenden Konsole im Hintergrund starten und die Ausgabe in eine Datei schreiben.

Pushen in `guy` ist absichtlich gesperrt (Push-URL `DISABLED-do-not-push-to-guys-repo`).
