# Wandtafel-Plattform

Die Plattform betreibt Guys **Wandtafel Lernstudio** ausserhalb von claude.ai. Jede Person wählt ihren KI-Anbieter selbst: Anthropic, GitHub Copilot oder Microsoft Foundry. Die Wandtafel bleibt eine statische Web-App. Die Plattform stellt ihr dieselbe Schnittstelle bereit, die sie in claude.ai vorfindet (`window.claude`): Datenbank, KI-Aufrufe, Bilder, Downloads und natürliche Stimmen.

Es gibt zwei Betriebsarten:

| Betriebsart | Wofür | Wo |
|---|---|---|
| **Lokaler Prototyp** | Entwicklung und Tests auf einem Windows-PC | ein Node-Prozess, Portal auf `127.0.0.1:8787`, App auf `localhost:8788` |
| **Plattform auf Azure** | Pilotbetrieb für mehrere Personen | AKS mit einem eigenen, VM-isolierten Container (Kata) je Person, nur im privaten Netz erreichbar, Anmeldung mit Entra ID |

```mermaid
flowchart LR
  B["Browser"] -->|"portal.&lt;zone&gt;<br/>Anmeldung, Anbieter, Modelle"| GW
  B -->|"app.&lt;zone&gt;<br/>Wandtafel + window.claude"| GW
  GW["Gateway<br/>(AKS, Namespace wandtafel)"] --> E[Entra ID]
  GW --> KV[(Key Vault<br/>KI-Schlüssel je Person)]
  GW --> BL[(Blob<br/>Profile)]
  GW --> SP[Azure AI Speech]
  GW -->|"Proxy mit Token je Person"| U["Container je Person<br/>(Kata-VM, eigene Disk)"]
  U -->|"über die Hub-Firewall"| AI["Anthropic / Copilot / Foundry"]
```

## Inhalt

| Dokument | Inhalt |
|---|---|
| [docs/architektur.md](docs/architektur.md) | Aufbau, Rollen, Anmeldung, Container je Person, Datenhaltung, Netz, Identitäten |
| [docs/lokaler-prototyp.md](docs/lokaler-prototyp.md) | Prototyp auf dem PC starten, Anbieter verbinden, Stimmen, Tests |
| [docs/azure-deployment.md](docs/azure-deployment.md) | Plattform von null auf in Azure aufbauen, aktualisieren und wieder abbauen |
| [docs/betrieb.md](docs/betrieb.md) | Starten und Stoppen, Zugang, Nutzerinnen und Nutzer, Logs, Kosten, Fehlerbehebung |
| [docs/sicherheit.md](docs/sicherheit.md) | Schutzschichten, Geheimnisse, Web-Sicherheit, bekannte Grenzen |
| [docs/konfiguration.md](docs/konfiguration.md) | `deploy/environment.json`, Bicep-Parameter, Skript-Parameter, Umgebungsvariablen |

## Zwei Repositories

| Repository | Inhalt |
|---|---|
| **wandtafel-host** (dieses) | Plattform: Portal, Gateway, Container je Person, Modell-Broker, Stimmen, Infrastruktur (Bicep), Kubernetes-Manifeste, Skripte, Tests |
| **wandtafel** (Fork von `guykru/Wandtafel-Lernstudio`, Branch `platform`) | die Wandtafel selbst, mit wenigen Anpassungen für die Plattform (siehe `docs/Plattform.md` im Fork) |

Beide Repositories liegen nebeneinander, zum Beispiel `C:\Repos\wandtafel-host` und `C:\Repos\wandtafel`. Der lokale Prototyp liefert die Dateien des Forks direkt aus. `deploy/deploy.ps1` baut daraus ein gemeinsames Image.

## Schnellstart

Lokaler Prototyp (Windows, Node.js 24 oder neuer):

```powershell
cd C:\Repos\wandtafel-host
npm ci
npm start          # gibt den Portal-Link aus (http://127.0.0.1:8787/?k=…); App: http://localhost:8788/
npm test           # Unit- und HTTP-Tests mit nachgebildeten Anbietern
```

Plattform auf Azure (PowerShell 7, Azure CLI, Details in [docs/azure-deployment.md](docs/azure-deployment.md)):

```powershell
Copy-Item deploy\environment.example.json deploy\environment.json   # ausfüllen
.\deploy\infra.ps1 login      # Anmeldung mit MFA, eigenes CLI-Profil
.\deploy\infra.ps1 whatif     # Vorschau
.\deploy\infra.ps1 deploy     # Netz, Hub-Regeln, AKS, Registry, Key Vault, Storage, Speech, DNS
.\deploy\entra.ps1            # App-Registrierung und Gruppe «Wandtafel Pilot»
.\deploy\deploy.ps1           # Image bauen, Gateway ausrollen, TLS
.\deploy\tunnel.ps1           # vom PC aus testen (ohne Client-VM)
.\deploy\infra.ps1 stop       # Cluster anhalten, Daten bleiben
```

## Verzeichnisse

```text
server.js            Einstieg; WT_MODE wählt die Rolle (local, gateway, user)
modes/               Start der drei Rollen
lib/                 Portal und App lokal (host.js), Laufzeit-API (app-api.js), Datenbank (store.js),
                     Bilder (assets.js), Modell-Broker (broker/), Stimmen (tts.js, speech.js),
                     Gateway (gateway/: Anmeldung, Benutzer, Kubernetes, Azure-Zugriff), Container je Person (user-server.js)
public/              Portal-Seiten, window.claude für die Wandtafel (runtime.js), Warteseite (preparing.js)
tests/               node --test; tests/db-contract.test.js vergleicht mit der Datenbank-Nachbildung im Fork
scripts/             Live-Prüfung eines Anbieters (conformance.js), Speech-Schlüssel lokal (set-speech.js)
deploy/              Bicep (main.bicep, modules/), Kubernetes (k8s/), Skripte, Selbsttest (checks/)
Dockerfile           ein Image für alle Rollen
```

## Stand

- Läuft: Anmeldung mit Entra ID, Portal auf Deutsch und Englisch mit geführter Einrichtung und Status der eigenen Umgebung, drei KI-Anbieter, Modell je Stufe, natürliche Stimmen (Azure AI Speech, Deutsch und Englisch), ein Container mit eigener Disk je Person, Leerlauf-Stopp, «Meine Daten löschen», Verwaltung für Admins (Personen, Auslastung, Kosten).
- Noch nicht: Recherche-Warteschlange (braucht Ersatz für `mcp` und `fire_trigger` im Fork), Spracheingabe (`dictation`), öffentlicher Zugang (siehe [docs/azure-deployment.md](docs/azure-deployment.md#später-öffentlich-machen)).

## Herkunft und Rechte

Wandtafel Lernstudio stammt von Guy (`guykru/Wandtafel-Lernstudio`, privates Repository). Der Fork und diese Plattform dürfen die Wandtafel als gehosteten Dienst betreiben. Beide Repositories sind privat zu halten; es gibt keine Lizenz für eine Veröffentlichung. Die Schrift Caveat im Fork steht unter der SIL Open Font License (`vendor/fonts/caveat/OFL.txt`).
