# Architektur

![Wandtafel-Plattform auf Azure: Überblick](bilder/architektur-ueberblick.svg)

## Idee

Die Wandtafel ist eine statische Web-App (HTML, CSS, JavaScript ohne Build-Schritt). In claude.ai bekommt sie über `window.claude.use(name)` Fähigkeiten der Artifact-Laufzeit: eine Datenbank, KI-Aufrufe, Bilder, Downloads, Stimmen. Die Plattform bietet dieselben Fähigkeiten über ihre eigene API an. Dafür lädt sie vor den Skripten der Wandtafel `public/runtime.js`, das `window.claude` nachbildet. In claude.ai bleibt die echte Laufzeit aktiv, weil `runtime.js` nichts tut, wenn `window.claude` schon existiert.

| Fähigkeit | Plattform | Bemerkung |
|---|---|---|
| `db` | SQLite je Person (`lib/store.js`) | gleiche Semantik wie die Datenbank-Nachbildung der Wandtafel (`app/tests/fakes.js`), geprüft durch `tests/db-contract.test.js` |
| `sample` | Modell-Broker (`lib/broker/`) | Anbieter und Modell je Stufe wählt die Person im Portal |
| `assets` | Bilder je Person (`lib/assets.js`) | nur PNG, JPEG, WebP, GIF; der Dateianfang wird geprüft |
| `downloads` | im Browser | |
| `tts` | Azure AI Speech (`lib/tts.js`, `lib/speech.js`) | nur, wenn Speech eingerichtet ist |
| `dictation`, `desktop`, `mcp` | nicht angeboten | die Wandtafel blendet Mikrofon und Recherche-Warteschlange dann aus |

## Ein Image, drei Rollen

`server.js` startet je nach `WT_MODE` eine von drei Rollen. Alle Rollen nutzen denselben Code für die Laufzeit-API (`lib/app-api.js`).

| Rolle | Datei | Läuft | Aufgabe |
|---|---|---|---|
| `local` (Standard) | `modes/local.js` | auf dem PC | Portal, App, Laufzeit-API, Broker und Geheimnisse in einem Prozess |
| `gateway` | `modes/gateway.js` | AKS, Namespace `wandtafel` | einziger Eingang: Anmeldung, Portal, Wandtafel-Dateien, Stimmen, Start und Stopp der Container, Proxy |
| `user` | `modes/user.js` | AKS, Namespace `wandtafel-users`, ein Pod je Person | Laufzeit-API für genau eine Person: Datenbank, Bilder, KI-Aufrufe nur mit GitHub Copilot |

## Weg einer Anfrage

Was das Gateway selbst beantwortet und was es an den Container der Person weiterreicht:

```mermaid
flowchart LR
  B["Wandtafel im Browser<br/>(runtime.js)"] --> G{"Gateway<br/>app-Host"}
  G -->|"index.html, styles.css,<br/>src, vendor, runtime.js"| F["Dateien im Image<br/>(feste Liste)"]
  G -->|"/api/session"| S["Sitzung: Anbieter,<br/>Modelle, Stimmen"]
  G -->|"/api/tts"| SP["Azure AI Speech<br/>(Cache im Gateway)"]
  G -->|"/api/db/*, /api/assets*, /_blob/*<br/>+ Token x-wt-gw"| C["Container der Person"]
  G -->|"/api/sample*<br/>Modell-Broker im Gateway"| AI["KI-Anbieter"]
  G -->|"/api/sample* nur GitHub Copilot<br/>+ Token, Profil, GitHub-Token"| C
  C --> DB[("SQLite und Bilder<br/>auf der eigenen Disk")]
  C -->|"GitHub Copilot"| AI
```

- Läuft der Container noch nicht, legt das Gateway Pod und Disk an. Die App zeigt so lange «Deine Wandtafel wird vorbereitet».
- KI-Aufrufe an Anthropic und Foundry macht das Gateway selbst, mit dem eigenen Schlüssel der Person oder, ohne eigenen Anbieter, mit der KI der Plattform (`lib/gateway/shared-ai.js`).
- Für KI-Aufrufe über GitHub Copilot fragt das Gateway Kubernetes jedes Mal nach der aktuellen Adresse des Containers, damit der Schlüssel nie an einen veralteten Pod geht.

## Komponenten auf Azure

```mermaid
flowchart TB
  subgraph Client["Client-Netz (z. B. Test-VM über Bastion)"]
    B[Browser]
  end
  subgraph Hub["Hub-VNet"]
    FW[Azure Firewall]
  end
  subgraph Spoke["Spoke-VNet wt-vnet"]
    ILB["Interner Load Balancer<br/>:443"]
    subgraph AKS["AKS wt-aks (Kata-Knoten)"]
      GW["Gateway<br/>ns wandtafel"]
      U1["wt-u-…<br/>ns wandtafel-users"]
      U2["wt-u-…"]
    end
    PE["Private Endpoints<br/>Key Vault, Blob"]
    API["API-Server<br/>(VNet-Integration)"]
  end
  B -->|"portal./app.&lt;zone&gt; → ILB"| FW --> ILB --> GW
  GW --> U1 & U2
  GW --> PE
  GW --> API
  GW -->|Entra, Speech| FW
  U1 -->|KI-Anbieter| FW
  FW --> I((Internet))
```

| Baustein | Zweck |
|---|---|
| AKS `wt-aks` | Free-Tier, ein Knoten `Standard_D4s_v5` mit Kata-VM-Isolation, Azure Linux, Cilium, Entra-Anmeldung mit Azure RBAC, lokale Konten aus, Workload Identity |
| Registry (Basic) | Image `wandtafel-host:<tag>` für Gateway und Container |
| Storage (Blob) | ein JSON-Dokument je Person: Profil, gewählte Modelle, Container-Token |
| Key Vault | KI-Schlüssel und -Tokens je Person |
| Azure AI Speech | natürliche Stimmen, ohne Schlüssel (Entra-Token) |
| Log Analytics `wt-law` | Audit-Log des Clusters (`kube-audit-admin`), 30 Tage, Tageslimit 0,1 GB |
| Private DNS-Zone (`wandtafel.internal`) | `portal` und `app` zeigen auf den internen Load Balancer |

## Anmeldung

Portal und App liegen auf zwei Hostnamen (`portal.<zone>`, `app.<zone>`), damit sie getrennte Cookies haben. Die Anmeldung läuft nur über das Portal. Die App bekommt ihre Sitzung über ein Einmal-Ticket.

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as Gateway (portal.)
  participant E as Entra ID
  participant A as Gateway (app.)
  B->>P: GET /
  P-->>B: 302 /auth/login
  B->>P: GET /auth/login
  P-->>B: 302 zu Entra (PKCE, state, nonce)<br/>Cookie wt_auth (Lax, Pfad /auth, 10 min)
  B->>E: Anmeldung (Gruppe «Wandtafel Pilot»)
  E-->>B: 302 /auth/callback?code&state
  B->>P: GET /auth/callback
  P->>E: Code einlösen, Client-Assertion = Service-Account-Token
  E-->>P: ID-Token
  P-->>B: 200 Weiterleitungsseite, Cookie wt_portal (Strict, 12 h)
  B->>P: GET / (eigene Navigation, Cookie wird gesendet)
  B->>P: POST /api/portal/launch
  P-->>B: https://app.<zone>/__launch?ticket=… (einmalig, 60 s)
  B->>A: GET /__launch?ticket=…
  A-->>B: 302 /, Cookie wt_app (Strict, 12 h)
```

Einzelheiten:

- **Kein Client-Geheimnis.** Die App-Registrierung vertraut dem Kubernetes-Service-Account `wandtafel/gateway` (Federated Credential). Das Gateway reicht dessen Token als Client-Assertion ein.
- **Prüfung des ID-Tokens.** Aussteller, Zielgruppe, Tenant, Ablauf und Nonce werden geprüft. Die Signatur wird nicht geprüft, weil das Token direkt über TLS vom Token-Endpunkt kommt (OIDC Core 3.1.3.7).
- **Weiterleitungsseite statt Redirect.** Entra schickt den Browser seitenübergreifend zum Callback. Browser senden `SameSite=Strict`-Cookies für den Rest einer solchen Redirect-Kette nicht. Ein 302 direkt nach `/` käme deshalb ohne Sitzung an und führte zurück zur Anmeldung (Endlosschleife). Die kleine Seite startet eine eigene Navigation vom Portal aus, und die sendet das Cookie.
- **Kennung der Person.** Die ersten 32 Hex-Zeichen von `sha256("<tid>:<oid>")`. Sie ist in jedem Tenant gleich, verrät aber weder Name noch Mailadresse.
- **Sitzungen liegen im Speicher des Gateways.** Nach einem Neustart des Gateways (zum Beispiel nach `deploy.ps1`) melden sich alle neu an. Profile, Schlüssel und Daten bleiben.

## Portal

Das Portal (`public/portal.*`) ist für Personen ohne technisches Vorwissen gedacht. Es spricht Deutsch oder Englisch (nach Browsersprache, umschaltbar) und kennt drei Ansichten:

| Ansicht | Wer | Inhalt |
|---|---|---|
| Anmeldung | ohne Sitzung (nur Plattform) | kurze Erklärung, «Mit Microsoft anmelden», drei Schritte bis zur eigenen Wandtafel |
| Meine Wandtafel | alle | Begrüssung, Status der eigenen Umgebung mit der passenden Hauptaktion, Einrichtung in drei Schritten (Anbieter, Modelle, Stimmen), die danach zu «Einstellungen» zusammenklappt, «Deine Daten verwalten» |
| Verwaltung | App-Rolle `Wandtafel.Admin` | Anfragen neuer Personen, Warnungen, Kennzahlen, Auslastung, Kosten, Personen, Gateway |

Status der Umgebung (aus `/api/portal/environment`: Pod und Disk der Person, Speicherbelegung aus dem Container):

| Zustand | Bedeutung | Hauptaktion |
|---|---|---|
| Neu | weder Anbieter noch Umgebung | «Jetzt einrichten» (springt zum offenen Schritt) |
| Einrichtung offen | Umgebung vorhanden, aber kein Anbieter mehr | «Jetzt einrichten» |
| Bereit | eingerichtet, Umgebung noch nicht angelegt | «Umgebung anlegen und öffnen» |
| Ruht | Disk vorhanden, kein Container | «Wandtafel öffnen» (Start in etwa 10 s) |
| Startet / Hält an | Container im Übergang; das Portal fragt alle 3 s nach | «Wandtafel öffnen» |
| Läuft | Container bereit, mit Speicherbelegung | «Wandtafel öffnen» |

Neue Personen können sich [selbst registrieren](betrieb.md#registrierung) (`/auth/signup`, `/auth/account`, eigener externer Mandant). Bis ein Admin sie über `/api/admin/access` freigibt, zeigt ihnen das Portal nur den Stand ihrer Anfrage.

Die Verwaltung (`/api/admin/overview`, `/api/admin/costs`) zeigt:

- **Warnungen:** Knoten nicht bereit, CPU oder Arbeitsspeicher über 85 %, alle Plätze belegt, fehlgeschlagene oder wiederholt neu startende Umgebungen, Speicher einer Person über 80 %, fehlende Messwerte, Hochrechnung über Budget.
- **Kennzahlen:** Personen (angemeldet, aktiv diesen Monat), laufende Umgebungen und Plätze, CPU und Arbeitsspeicher des Knotens, KI-Aufrufe und Fehler, Kosten.
- **Kosten:** Ist-Kosten des Monats beider Ressourcengruppen aus Azure Cost Management, pro Tag und Dienst, Hochrechnung und Budget. Cost Management liefert mit bis zu 24 Stunden Verzögerung; das Gateway hält die Werte eine Stunde im Speicher.
- **Personen:** Status der Umgebung, Anbieter und Modell, Laufzeit und KI-Aufrufe im Monat, Speicher, CPU und Arbeitsspeicher, geschätzter Kostenanteil (Plattformkosten nach Laufzeit verteilt), letzte Aktivität.

Die Nutzung je Person (Minuten mit laufendem Container, KI-Aufrufe und -Fehler) zählt das Gateway und schreibt sie alle 5 Minuten und beim Beenden in das Profil (`usage` je Monat, drei Monate). Die KI-Kosten selbst sieht die Plattform nicht; sie laufen über den Anbieter der Person.

## Container je Person

```mermaid
stateDiagram-v2
  [*] --> fehlt
  fehlt --> startet: erster Aufruf (Disk + Pod anlegen)
  startet --> bereit: Readiness-Probe ok (17–20 s, Neustart ~11 s)
  bereit --> fehlt: 30 min ohne Aktivität (Pod gelöscht, Disk bleibt)
  bereit --> fehlt: «Meine Daten löschen» (Pod und Disk gelöscht)
  startet --> fehlt: Fehler (Pod gelöscht, nächster Aufruf startet neu)
```

- Das Gateway legt je Person eine Disk (`PersistentVolumeClaim` `wt-u-<id>-data`, 4 GiB, `managed-csi`) und einen Pod `wt-u-<id>` an, mit RuntimeClass `kata-vm-isolation`. Jeder Container läuft so in einer eigenen leichten VM mit eigenem Kernel.
- Bis der Container bereit ist, zeigt die App die Seite «Deine Wandtafel wird vorbereitet»; `public/preparing.js` fragt `/__status` ab und lädt dann neu.
- Das Gateway leitet nur die Laufzeit-API weiter (`/api/db/*`, `/api/sample*`, `/api/assets*`, `/_blob/*`). Jede weitergeleitete Anfrage trägt das Token der Person (`x-wt-gw`). Der Container vergleicht es zeitkonstant.
- **Der Container speichert keinen KI-Schlüssel.** Nur bei GitHub Copilot hängt das Gateway an `/api/sample*` das Profil (Anbieter, Modelle) und an `/api/sample` das Token als Header an. Eine Änderung im Portal gilt deshalb sofort.
- Ein Knoten `D4s_v5` nimmt höchstens 8 Datendisks auf. Die `ResourceQuota` begrenzt daher die laufenden Container auf 8 (`deploy.ps1 -MaxUsers`). Ist die Grenze erreicht, sieht die neunte Person «All places on the platform are in use right now».
- Alle 60 Sekunden stoppt das Gateway Container, die länger als `WT_IDLE_MINUTES` (Standard 30) nicht benutzt wurden.

## Modell-Broker

`lib/broker/` ist die einzige Stelle, die einen KI-Schlüssel benutzt. Er übersetzt `sample(prompt, { modelTier, images, onText })` in einen Aufruf beim gewählten Anbieter.

```mermaid
flowchart LR
  W["sample() der Wandtafel<br/>Stufe quick, default, complex"] --> BR["Modell-Broker im Gateway<br/>(GitHub Copilot: im Container)<br/>Stufe → Modell der Person<br/>höchstens 4 parallel, 256 KiB, 8 Bilder<br/>Antwort gestreamt, Schlüssel in Meldungen geschwärzt"]
  BR -->|"API-Schlüssel"| AN["Anthropic<br/>Messages API"]
  BR -->|"Fine-grained Token"| GH["GitHub Copilot<br/>Copilot SDK"]
  BR -->|"Endpunkt + Schlüssel"| FO["Microsoft Foundry<br/>Azure OpenAI oder Claude"]
```

| Anbieter | Anbindung | Zugang |
|---|---|---|
| Anthropic | Messages API (`api.anthropic.com`) | API-Schlüssel `sk-ant-…` |
| GitHub Copilot | Copilot SDK (`@microsoft/copilot-sdk`), eine kurze Sitzung je Aufruf, ohne Werkzeuge und Gedächtnis | Fine-grained Token mit der Kontoberechtigung «Copilot Requests», oder lokal «Mit GitHub anmelden» (OAuth-App mit Device Flow) |
| Microsoft Foundry | Azure OpenAI (Chat Completions) oder Claude in Foundry (Anthropic API) | Endpunkt `*.openai.azure.com`, `*.services.ai.azure.com` oder `*.cognitiveservices.azure.com` und Schlüssel |

- Drei Stufen: `quick`, `default`, `complex`. Für jede wählt die Person ein Modell; `default` ist Pflicht.
- Höchstens 4 gleichzeitige Aufrufe je Person, Prompt höchstens 256 KiB, höchstens 8 Bilder.
- Antworten kommen gestreamt. Bricht ein Modell wegen der Länge ab, meldet der Broker `truncated: true`.
- Fehler werden auf die Codes der Wandtafel abgebildet (`not_granted`, `rate_limited`, `image_rejected`, `images_unavailable`, `failed`). Schlüssel in Fehlermeldungen werden durch `[redacted]` ersetzt.

## Stimmen

`lib/tts.js` erzeugt jede Zeile einzeln als MP3 mit Azure AI Speech. Die App spielt sie zeilengenau ab und lädt die nächste Zeile, während die aktuelle läuft. Ergebnisse werden je Person zwischengespeichert (Gateway: `/cache/tts`, `emptyDir`).

- Standard: `de-DE-SeraphinaMultilingualNeural` (spricht englische Begriffe in deutschem Text richtig aus) und `en-US-AvaMultilingualNeural`.
- Die Wandtafel bekommt die Liste über die Sitzung (`tts.voices`). Die Wahl je Sprache treffen die Personen in der Wandtafel unter «Einstellungen › Stimme und Wiedergabe». Jede Zeile trägt die gewählte `voiceId`; unbekannte Kennungen fallen auf den Standard zurück.
- Auf AKS holt sich das Gateway ein Entra-Token über Workload Identity. Lokal kommt es über das Azure-CLI-Profil der Plattform (`lib/azure-token.js`).

## Datenhaltung

```mermaid
flowchart LR
  P["Portal"] -->|"Profil, Modelle, Nutzung"| BL[("Blob Storage")]
  P -->|"KI-Schlüssel"| KV[("Key Vault")]
  W["Wandtafel"] -->|"Lektionen, Einstellungen"| DB[("store.db<br/>Disk der Person")]
  W -->|"Bilder"| AS[("assets/<br/>Disk der Person")]
  W -->|"Stimmen"| TC["Stimmen-Cache<br/>im Gateway, flüchtig"]
```

| Daten | Ort | Gelöscht durch |
|---|---|---|
| Profil (Name, Mail, Anbieter, Modelle, Container-Token, Nutzung je Monat) | Blob `wandtafel/users/<id>.json` | «Meine Daten löschen» |
| KI-Schlüssel | Key Vault, Geheimnis `wt-<id>-<anbieter>` (Soft Delete 7 Tage) | «Meine Daten löschen», «Löschen» beim Anbieter |
| Lektionen, Einstellungen | `store.db` (SQLite) auf der Disk der Person | «Meine Daten löschen» |
| Bilder | `assets/` auf der Disk der Person | «Meine Daten löschen» oder einzeln in der Wandtafel |
| Stimmen-Cache | Gateway, `/cache/tts` (flüchtig) | Neustart des Gateways |
| Sitzungen, Tickets | Speicher des Gateways | Neustart, Abmelden, Ablauf (12 h) |
| Lokaler Prototyp | `%LOCALAPPDATA%\wandtafel-host` (`store.db`, `assets\`, `secrets.json` mit DPAPI) | «Meine Daten löschen» |

## Netz

| Bereich | Adressen | Zweck |
|---|---|---|
| `wt-vnet` | 10.11.0.0/16 | Spoke |
| Subnetz `aks` | 10.11.0.0/22 | Knoten und interner Load Balancer (10.11.3.250) |
| Subnetz `apiserver` | 10.11.4.0/28 | API-Server-VNet-Integration (delegiert) |
| Subnetz `private-endpoints` | 10.11.5.0/24 | Key Vault, Blob |
| Pods (Overlay) | 10.244.0.0/16 | nur im Cluster |
| Services | 10.245.0.0/16 | nur im Cluster |

- **Ausgehend nur über den Hub.** Die Route-Tabelle `wt-aks-to-hub` schickt `0.0.0.0/0` an die Firewall. AKS nutzt `outboundType: userDefinedRouting` und hat keine öffentliche IP.
- **Firewall-Regeln** (Regelsammlungsgruppe `Wandtafel-AKS`, Quelle nur das Knoten-Subnetz): Clients → Load Balancer 443; NTP; FQDN-Tag `AzureKubernetesService` und Kernhosts; Registry und ihr Blob-Host; Defender und Azure Monitor; Speech; mit Registrierung der Host des externen Mandanten (`<name>.ciamlogin.com`); `api.anthropic.com`; `*.githubcopilot.com`, `api.github.com`, `github.com`; Foundry-Domänen.
- **Netzwerkregeln vor Anwendungsregeln.** Azure Firewall wertet Netzwerkregeln zuerst aus. Breite Erlaubnisregeln des Hubs dürfen den Spoke-Bereich deshalb nicht enthalten, sonst wirkt die FQDN-Liste nicht.
- **Kein Service Endpoint.** Storage und Key Vault sind nur über Private Endpoints erreichbar; ihr öffentlicher Zugang ist aus.
- **Der API-Server** liegt mit einer internen Adresse im Subnetz `apiserver`. Knoten und Gateway brauchen dafür keine Firewall-Regel. Der öffentliche Endpunkt bleibt für `kubectl` vom PC aus (Entra-Anmeldung und Azure RBAC).
- **NSGs** sind im Template deklariert, so ergänzt die NSG-Richtlinie der Subscription nichts, und ein erneutes Deployment zeigt keine Abweichung. Das Knoten-Subnetz lässt nur Clients (Port 443 zum Load Balancer), den Cluster selbst (Knoten, Pod-Bereich, API-Server-Subnetz) und die Proben des Azure Load Balancers herein; eine Deny-Regel (Priorität 4096) sperrt alles andere, auch Hosts im Hub, die sonst über `AllowVnetInBound` an der Firewall vorbeikämen. Die Private Endpoints nehmen nur HTTPS aus dem Cluster an; dafür ist im Subnetz `privateEndpointNetworkPolicies` eingeschaltet.

Kubernetes-NetworkPolicies (Cilium):

```mermaid
flowchart LR
  ILB["Clients über den<br/>internen Load Balancer"] -->|"8443"| GW["Gateway"]
  GW -->|"8080"| U["Container je Person"]
  GW --> PE["Private Endpoints"]
  GW --> API["API-Server-Subnetz"]
  GW -->|"HTTPS"| NET(("Internet über<br/>die Hub-Firewall"))
  U -->|"DNS, HTTPS"| NET
  U --x|"gesperrt"| PRIV["andere Container, Knoten,<br/>API-Server, Private Endpoints,<br/>Metadatendienst"]
```

| Von | Darf zu |
|---|---|
| beliebig | Gateway Port 8443 |
| Gateway | DNS, Private Endpoints, API-Server-Subnetz, Container Port 8080, HTTPS ins Internet (ohne private Bereiche und Metadatendienst) |
| nur Gateway | Container Port 8080 |
| Container | DNS und HTTPS ins Internet, nie private Adressen (weder andere Container noch API-Server, Knoten oder Private Endpoints) und nie den Metadatendienst (169.254.169.254, 168.63.129.16) |

## Identitäten

| Identität | Rechte | Wofür |
|---|---|---|
| `wt-aks-id` (Cluster) | Network Contributor auf den Subnetzen `aks` und `apiserver` und auf der Route-Tabelle | Load Balancer, VNet-Integration |
| Kubelet-Identität | AcrPull auf der Registry | Images ziehen |
| `wt-gateway-id` (Workload Identity für `wandtafel/gateway`) | Storage Blob Data Contributor auf dem Container `wandtafel`, Key Vault Secrets Officer, Cognitive Services Speech User, Cost Management Reader auf beiden Ressourcengruppen | Profile, Schlüssel, Stimmen, Kosten in der Verwaltung |
| App-Registrierung «Wandtafel Platform (pilot)» | `openid profile email`, Zuweisung erforderlich (Gruppe «Wandtafel Pilot»), App-Rollen `Wandtafel.User` und `Wandtafel.Admin` | Anmeldung der Personen, Verwaltung |
| Betreiberin oder Betreiber (`adminObjectId`) | Azure Kubernetes Service RBAC Cluster Admin, Cognitive Services Speech User, App-Rolle `Wandtafel.Admin` | `kubectl`, Stimmen im lokalen Prototyp, Verwaltung |
| Gateway im Cluster | Role `user-container-manager` in `wandtafel-users`: Pods und PVCs lesen, anlegen, löschen, Quota und Pod-Messwerte lesen (kein `exec`, keine Secrets); ClusterRole `wandtafel-gateway-nodes`: Knoten und Knoten-Messwerte lesen (kein Node-Proxy) | Container je Person, Verwaltung |
