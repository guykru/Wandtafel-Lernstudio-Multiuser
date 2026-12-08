# Lokaler Prototyp

Der Prototyp betreibt die ganze Plattform in einem Node-Prozess auf einem Windows-PC. Er dient der Entwicklung, den Tests und Live-Prüfungen gegen echte KI-Anbieter.

## Voraussetzungen

- Windows (die Schlüssel werden mit DPAPI für das Windows-Konto verschlüsselt).
- Node.js 24 oder neuer (`node:sqlite`).
- Das Repository geklont; die Wandtafel liegt darin im Ordner `app/`:

  ```powershell
  cd C:\Repos
  git clone <url-dieses-repos> wandtafel-platform
  ```

- Das Repository nicht in einen OneDrive-Ordner legen. `npm ci` legt `node_modules` mit fremden README-Dateien an, deren Beispiele DLP-Richtlinien als Zugangsdaten erkennen können.

## Starten

```powershell
cd C:\Repos\wandtafel-platform
npm ci
npm start
```

- Portal: der Link, den `npm start` ausgibt (`http://127.0.0.1:8787/?k=…`). Der Schlüssel im Link schützt das Portal vor anderen Konten und Programmen auf dem PC, die `127.0.0.1` ebenfalls erreichen. Nach dem ersten Öffnen genügt <http://127.0.0.1:8787/>, solange der Browser offen bleibt. Hier verbindet man einen Anbieter, wählt ein Modell je Stufe und öffnet die Wandtafel.
- App: <http://localhost:8788/>. Das ist die Wandtafel aus `app/`. Sie wird aus dem Portal geöffnet, das ein Einmal-Ticket übergibt.

Portal und App laufen absichtlich auf verschiedenen Hostnamen (`127.0.0.1` und `localhost`), damit sie wie auf der Plattform getrennte Cookies haben. Andere Loopback-Adressen (zum Beispiel `127.0.0.2`) sind auf verwalteten Windows-PCs durch einen Netzwerkfilter pro Anfrage 0,5–2 s langsamer.

Daten liegen in `%LOCALAPPDATA%\wandtafel-host`, also ausserhalb von OneDrive:

| Datei | Inhalt |
|---|---|
| `store.db` | Datenbank (SQLite), alle Personen getrennt nach Kennung |
| `assets\` | Bilder je Person |
| `secrets.json` | Schlüssel, jeder Wert mit DPAPI verschlüsselt |
| `platform.json` | Einstellungen für Speech (optional) |
| `tts-cache\` | erzeugte Stimmen |

Umgebungsvariablen: siehe [konfiguration.md](konfiguration.md#lokaler-prototyp).

## Anbieter verbinden

| Anbieter | Im Portal eingeben |
|---|---|
| Anthropic | API-Schlüssel `sk-ant-…` |
| GitHub Copilot | Fine-grained Token (`github_pat_…`) oder «Mit GitHub anmelden» (nur mit `GITHUB_CLIENT_ID`) |
| Microsoft Foundry | Endpunkt, API-Art (Azure OpenAI oder Claude in Foundry) und Schlüssel |

**GitHub-Token erstellen:** GitHub › Settings › Developer settings › Personal access tokens › Fine-grained tokens.

| Einstellung | Wert |
|---|---|
| Resource owner | das eigene Konto |
| Repository access | «Public repositories» (kein Repository-Zugriff nötig) |
| Account permissions | nur **Copilot Requests** |
| Ablauf | kurz, zum Beispiel 30 Tage |

Das Portal prüft den Schlüssel, indem es die Modellliste lädt, und speichert ihn erst danach. GitHub-App-Tokens (`ghu_`) laufen nach 8 Stunden ab; das Erneuern ist nicht umgesetzt. Darum besser ein Fine-grained Token oder eine OAuth-App (`gho_`) verwenden.

## Natürliche Stimmen

Ohne Speech liest die Wandtafel mit den eingebauten Stimmen des Browsers vor. Mit Azure AI Speech gibt es die natürlichen Stimmen der Plattform.

**Ohne Schlüssel (empfohlen, wie auf der Plattform):** eine Speech-Ressource mit eigener Domäne, die Rolle *Cognitive Services Speech User* für das Azure-CLI-Konto, und in `%LOCALAPPDATA%\wandtafel-host\platform.json`:

```json
{
  "speechEndpoint": "https://wt-speech-<suffix>.cognitiveservices.azure.com",
  "azureConfigDir": "C:\\Users\\<konto>\\AppData\\Local\\wandtafel-ops\\azcfg"
}
```

Der Server holt sich über dieses CLI-Profil ein Token (`az account get-access-token`) und erneuert es vor Ablauf. Das Azure-Deployment gibt der Betreiberin oder dem Betreiber diese Rolle auf der Speech-Ressource der Plattform; der Prototyp kann also dieselbe Ressource nutzen.

**Mit Schlüssel** (nur wo Richtlinien Schlüssel erlauben):

```powershell
az cognitiveservices account keys list -g <rg> -n <name> --query key1 -o tsv | node scripts/set-speech.js <region>
```

## Tests

```powershell
npm test                                        # Unit- und HTTP-Tests, nachgebildete Anbieter
node scripts/conformance.js                     # Live-Prüfung des im Portal verbundenen Anbieters
node scripts/conformance.js --provider github --skip-lesson
```

- `npm test` deckt Portal, App, Datenbank, Bilder, Geheimnisse, Broker, Stimmen und das Gateway ab, mit Anmeldung, Containern, Proxy, Leerlauf-Stopp und Löschen. Das Gateway wird dabei mit nachgebildetem Entra, Key Vault, Blob und Kubernetes geprüft.
- `tests/db-contract.test.js` führt dieselben Operationen gegen die Datenbank-Nachbildung der Wandtafel (`app\tests\fakes.js`) und gegen die Plattform aus und erwartet gleiche Ergebnisse.
- `scripts/conformance.js` prüft gegen den echten Anbieter: Zugang, reine JSON-Antwort, Streaming, Abbruch wegen Länge, Bildeingabe, Ablehnung eines falschen Schlüssels und eine ganze Lektion, erzeugt mit `generateQuick` der Wandtafel.

Die Tests der Wandtafel laufen getrennt, mit eigenen Abhängigkeiten:

```powershell
cd C:\Repos\wandtafel-platform\app
npm ci
npm test       # rund 2900 Tests, 4–6 Minuten
npm run lint
```
