# Wandtafel-Plattform

Die Plattform betreibt Guys **Wandtafel Lernstudio** ausserhalb von claude.ai, als gehosteten Dienst für mehrere Personen. Jede Person meldet sich mit Microsoft Entra ID an, wählt ihren KI-Anbieter selbst (Anthropic, GitHub Copilot oder Microsoft Foundry) und bekommt einen eigenen, VM-isolierten Container mit eigener Disk.

Die Wandtafel bleibt eine statische Web-App. Die Plattform stellt ihr dieselbe Schnittstelle bereit, die sie in claude.ai vorfindet (`window.claude`): Datenbank, KI-Aufrufe, Bilder, Downloads und natürliche Stimmen.

![Wandtafel-Plattform auf Azure: Überblick](docs/bilder/architektur-ueberblick.svg)

## Inhalt

- [Auf einen Blick](#auf-einen-blick)
- [Weg einer Anfrage](#weg-einer-anfrage)
- [Ein Container je Person](#ein-container-je-person)
- [Sicherheit in Schichten](#sicherheit-in-schichten)
- [Vom Code in den Cluster](#vom-code-in-den-cluster)
- [Neue Fassungen von Guys Wandtafel](#neue-fassungen-von-guys-wandtafel)
- [Aufbau des Repositorys](#aufbau-des-repositorys)
- [Schnellstart](#schnellstart)
- [Dokumentation](#dokumentation)
- [Stand](#stand)
- [Herkunft und Rechte](#herkunft-und-rechte)

## Auf einen Blick

| Betriebsart | Wofür | Wo |
|---|---|---|
| **Lokaler Prototyp** | Entwicklung und Tests auf einem Windows-PC | ein Node-Prozess, Portal auf `127.0.0.1:8787`, App auf `localhost:8788` |
| **Plattform auf Azure** | Pilotbetrieb für mehrere Personen | AKS mit einem eigenen Container (Kata-VM) je Person, nur im privaten Netz erreichbar, Anmeldung mit Entra ID |

Ein Image, drei Rollen: `server.js` startet je nach `WT_MODE` das Portal mit App im lokalen Prototyp (`local`), das Gateway (`gateway`) oder den Container einer Person (`user`).

| Fähigkeit der Wandtafel | Auf der Plattform |
|---|---|
| `db` | SQLite auf der Disk der Person, gleiche Semantik wie in claude.ai (geprüft gegen `app/tests/fakes.js`) |
| `sample` | Modell-Broker im Container, Anbieter und Modell je Stufe (`quick`, `default`, `complex`) aus dem Portal |
| `assets` | Bilder auf der Disk der Person, nur PNG, JPEG, WebP, GIF |
| `tts` | Azure AI Speech, Stimmen je Sprache wählbar, ohne Schlüssel |
| `downloads` | im Browser |
| `dictation`, `desktop`, `mcp` | noch nicht; die Wandtafel blendet Mikrofon und Recherche-Warteschlange aus |

So sieht die Wandtafel aus (Bild aus Guys Dokumentation):

![Lektion an der Wandtafel](app/docs/bilder/lektion.png)

## Weg einer Anfrage

Die Wandtafel ruft `window.claude.use("sample")` auf, als liefe sie in claude.ai. `public/runtime.js` übersetzt das in Aufrufe der Laufzeit-API. Das Gateway ist der einzige Eingang. Es kennt die Person aus der Sitzung, holt ihren Schlüssel und reicht ihn nur für diesen einen Aufruf an ihren Container weiter.

```mermaid
sequenceDiagram
  autonumber
  participant W as Wandtafel im Browser<br/>(app-Host)
  participant G as Gateway
  participant S as Blob und Key Vault
  participant K as Kubernetes
  participant C as Container der Person
  participant A as KI-Anbieter
  W->>G: POST /api/sample (Cookie wt_app, Header x-wt)
  G->>G: Sitzung, Host und CSRF prüfen
  G->>S: Profil und Schlüssel der Person (Workload Identity)
  G->>K: Adresse des Containers, bei Bedarf Pod und Disk anlegen
  G->>C: Anfrage + Token x-wt-gw + Profil + Schlüssel
  C->>A: Modell-Broker ruft den Anbieter auf (über die Hub-Firewall)
  A-->>C: Antwort, gestreamt
  C-->>G: Text-Stücke
  G-->>W: Text-Stücke
  Note over C: Der Container speichert keinen Schlüssel.<br/>Datenbank und Bilder laufen gleich,<br/>nur ohne Schlüssel.
```

Anmeldung und Start der Wandtafel:

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as Gateway (portal.)
  participant E as Entra ID
  participant A as Gateway (app.)
  B->>P: Portal öffnen
  P-->>B: weiter zu Entra (PKCE, state, nonce)
  B->>E: Anmeldung (Gruppe «Wandtafel Pilot»)
  E-->>B: zurück mit Code
  B->>P: /auth/callback
  P->>E: Code einlösen, Client-Assertion = Service-Account-Token
  P-->>B: Sitzung wt_portal (SameSite=Strict, 12 h)
  B->>P: «Wandtafel öffnen»
  P-->>B: Einmal-Ticket (60 s)
  B->>A: /__launch?ticket=…
  A-->>B: Sitzung wt_app, Wandtafel lädt
```

## Ein Container je Person

Das Gateway legt beim ersten Öffnen eine Disk (4 GiB) und einen Pod mit der RuntimeClass `kata-vm-isolation` an. Jeder Container läuft so in einer eigenen leichten VM mit eigenem Kernel. Nach 30 Minuten ohne Aktivität stoppt das Gateway den Pod; die Disk bleibt, und der nächste Start dauert etwa 10 Sekunden.

```mermaid
stateDiagram-v2
  [*] --> fehlt
  fehlt --> startet: erster Aufruf (Disk und Pod anlegen)
  startet --> bereit: Readiness-Probe ok (17–20 s, Neustart ~11 s)
  bereit --> fehlt: 30 min ohne Aktivität (Pod gelöscht, Disk bleibt)
  bereit --> fehlt: «Meine Daten löschen» (Pod und Disk gelöscht)
  startet --> fehlt: Fehler (nächster Aufruf startet neu)
```

```mermaid
flowchart LR
  G["Gateway"]
  subgraph N["Namespace wandtafel-users"]
    subgraph C1["Kata-VM von Person A"]
      P1["Laufzeit-API<br/>SQLite, Bilder, Broker<br/>eigene Disk 4 GiB"]
    end
    subgraph C2["Kata-VM von Person B"]
      P2["Laufzeit-API<br/>SQLite, Bilder, Broker<br/>eigene Disk 4 GiB"]
    end
  end
  I(("KI-Anbieter"))
  G -->|"Token von A"| P1
  G -->|"Token von B"| P2
  P1 -->|"HTTPS über die Hub-Firewall"| I
  P2 --> I
```

- Höchstens 8 laufende Container je Knoten (`Standard_D4s_v5`, Grenze der Datendisks). Die neunte Person sieht «All places on the platform are in use right now».
- Container erreichen einander nicht, ebenso wenig andere private Adressen (API-Server, Knoten, Private Endpoints) oder den Metadatendienst. Nur das Gateway erreicht sie, und nur mit dem Token der Person.

## Sicherheit in Schichten

```mermaid
flowchart LR
  Z["<b>Zugang</b><br/>nur Entra ID<br/>Zuweisung erforderlich<br/>App-Rollen User, Admin"]
  N["<b>Netz</b><br/>nur intern erreichbar<br/>Hub-Firewall mit FQDN-Liste<br/>NSGs mit Deny-Regel<br/>Private Endpoints"]
  C["<b>Cluster</b><br/>Entra + Azure RBAC<br/>Audit-Log<br/>Pod Security «restricted»<br/>NetworkPolicies, Admission-Regeln"]
  P["<b>Container je Person</b><br/>Kata-VM, eigene Disk<br/>nur lesbares Root-Dateisystem<br/>keine Capabilities"]
  A["<b>Anwendung</b><br/>getrennte Hostnamen<br/>strenge Cookies, CSP<br/>CSRF-Schutz, Einmal-Tickets"]
  Z --> N --> C --> P --> A
```

Keine Geheimnisse im Cluster oder im Repository: Das Gateway meldet sich über seinen Service Account bei Entra an (Federated Credential), Speech und Storage laufen ohne Schlüssel. KI-Schlüssel liegen je Person im Key Vault; der Browser sieht nie einen Schlüssel. Einzelheiten und bekannte Grenzen: [docs/sicherheit.md](docs/sicherheit.md).

## Vom Code in den Cluster

```mermaid
flowchart LR
  subgraph PC["PC des Betriebs (PowerShell 7, Azure CLI)"]
    R["Repository<br/>Plattform + app/"]
    I["infra.ps1"]
    E["entra.ps1"]
    D["deploy.ps1"]
    T["tunnel.ps1"]
  end
  I -->|"Bicep: main.bicep"| AZ["Azure<br/>Spoke-VNet, Hub-Regeln, AKS,<br/>Registry, Key Vault, Storage,<br/>Speech, private DNS"]
  E -->|"Microsoft Graph"| EN["Entra ID<br/>App-Registrierung, Gruppe,<br/>Federated Credential, App-Rollen"]
  R --> D
  D -->|"Build-Kontext<br/>Plattform + app/src, vendor"| ACR["Container Registry<br/>wandtafel-host:h…-a…"]
  D -->|"kubectl apply"| K["AKS<br/>Gateway, Quota, RBAC,<br/>Admission, NetworkPolicies, TLS"]
  ACR -->|"Image"| K
  T -.->|"port-forward 443"| K
```

Alle Skripte sind idempotent. Ausführlich: [docs/azure-deployment.md](docs/azure-deployment.md).

## Neue Fassungen von Guys Wandtafel

Der Ordner `app/` ist Guys Repository `guykru/Wandtafel-Lernstudio` samt Geschichte, mit wenigen Anpassungen für die Plattform (neutrale Texte statt «Claude», Schrift lokal, Stimme je Sprache). Neue Fassungen kommen mit `git subtree pull` herein; Pushen zu Guy ist gesperrt.

```mermaid
gitGraph
  commit id: "Plattform"
  branch guy
  commit id: "Lernstudio"
  checkout main
  merge guy id: "app/ übernommen"
  commit id: "neutrale Texte"
  checkout guy
  commit id: "neue Funktionen"
  checkout main
  merge guy id: "subtree pull"
  commit id: "deploy.ps1"
```

Ablauf und Regeln: [app/docs/Plattform.md](app/docs/Plattform.md).

## Aufbau des Repositorys

```text
server.js            Einstieg; WT_MODE wählt die Rolle (local, gateway, user)
modes/               Start der drei Rollen
lib/                 Portal und App lokal (host.js), Laufzeit-API (app-api.js), Datenbank (store.js),
                     Bilder (assets.js), Modell-Broker (broker/), Stimmen (tts.js, speech.js),
                     Gateway (gateway/: Anmeldung, Benutzer, Kubernetes, Azure, Kosten), Container je Person (user-server.js)
public/              Portal-Seiten, window.claude für die Wandtafel (runtime.js), Warteseite (preparing.js)
tests/               node --test; tests/db-contract.test.js vergleicht mit app/tests/fakes.js
scripts/             Live-Prüfung eines Anbieters (conformance.js), Speech-Schlüssel lokal (set-speech.js)
deploy/              Bicep (main.bicep, modules/), Kubernetes (k8s/), Skripte, Selbsttest (checks/)
docs/                Architektur, Deployment, Betrieb, Sicherheit, Konfiguration, Bilder
Dockerfile           ein Image für alle Rollen
app/                 Wandtafel Lernstudio (Guy), Fassung für die Plattform; eigene Tests und Abhängigkeiten
```

## Schnellstart

Lokaler Prototyp (Windows, Node.js 24 oder neuer, nicht in einem OneDrive-Ordner):

```powershell
git clone <url-dieses-repos> C:\Repos\wandtafel-platform
cd C:\Repos\wandtafel-platform
npm ci
npm start          # gibt den Portal-Link aus (http://127.0.0.1:8787/?k=…); App: http://localhost:8788/
npm test           # Plattform: Unit- und HTTP-Tests mit nachgebildeten Anbietern
cd app; npm ci; npm test; cd ..   # Wandtafel: rund 2900 Tests
```

Plattform auf Azure (PowerShell 7, Azure CLI):

```powershell
Copy-Item deploy\environment.example.json deploy\environment.json   # ausfüllen, bleibt lokal
.\deploy\infra.ps1 login      # Anmeldung mit MFA, eigenes CLI-Profil
.\deploy\infra.ps1 whatif     # Vorschau
.\deploy\infra.ps1 deploy     # Netz, Hub-Regeln, AKS, Registry, Key Vault, Storage, Speech, DNS
.\deploy\entra.ps1            # App-Registrierung und Gruppe «Wandtafel Pilot»
.\deploy\deploy.ps1           # Image bauen, Gateway ausrollen, TLS
.\deploy\tunnel.ps1           # vom PC aus öffnen (ohne Client-VM)
.\deploy\infra.ps1 stop       # Cluster anhalten, Daten bleiben
```

## Dokumentation

| Dokument | Inhalt |
|---|---|
| [docs/architektur.md](docs/architektur.md) | Aufbau, Rollen, Anmeldung, Container je Person, Modell-Broker, Stimmen, Datenhaltung, Netz, Identitäten |
| [docs/lokaler-prototyp.md](docs/lokaler-prototyp.md) | Prototyp auf dem PC starten, Anbieter verbinden, Stimmen, Tests |
| [docs/azure-deployment.md](docs/azure-deployment.md) | Plattform von null auf in Azure aufbauen, aktualisieren und wieder abbauen |
| [docs/betrieb.md](docs/betrieb.md) | Starten und Stoppen, Zugang, Personen, Verwaltung, Logs, Kosten, Fehlerbehebung |
| [docs/sicherheit.md](docs/sicherheit.md) | Schutzschichten, Geheimnisse, Web-Sicherheit, bekannte Grenzen |
| [docs/konfiguration.md](docs/konfiguration.md) | `deploy/environment.json`, Bicep-Parameter, Skript-Parameter, Umgebungsvariablen |
| [app/docs/Plattform.md](app/docs/Plattform.md) | Anpassungen der Wandtafel für die Plattform, neue Fassungen übernehmen |
| [app/README.md](app/README.md) | die Wandtafel selbst (Guy) |

## Stand

- **Läuft:** Anmeldung mit Entra ID; Portal auf Deutsch und Englisch mit geführter Einrichtung und Status der eigenen Umgebung; drei KI-Anbieter mit Modell je Stufe; natürliche Stimmen (Deutsch und Englisch); ein Container mit eigener Disk je Person; Leerlauf-Stopp; «Meine Daten löschen»; Verwaltung für Admins (Personen, Auslastung, Kosten).
- **Noch nicht:** Recherche-Warteschlange (braucht Ersatz für `mcp` und `fire_trigger`), Spracheingabe (`dictation`), öffentlicher Zugang (siehe [docs/azure-deployment.md](docs/azure-deployment.md#später-öffentlich-machen)).

## Herkunft und Rechte

Wandtafel Lernstudio stammt von Guy (`guykru/Wandtafel-Lernstudio`, privates Repository). Guy hat zugestimmt, dass die Wandtafel als gehosteter Dienst auf dieser Plattform läuft. Das Repository ist **privat** zu halten; es gibt keine Lizenz für eine Veröffentlichung. Die Schrift Caveat steht unter der SIL Open Font License (`app/vendor/fonts/caveat/OFL.txt`).
