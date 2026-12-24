# Wandtafel-Plattform

Die Plattform betreibt Guys **Wandtafel Lernstudio** ausserhalb von claude.ai, als gehosteten Dienst für mehrere Personen. Jede Person meldet sich mit Microsoft Entra ID an (oder registriert sich selbst und wartet auf die [Freigabe](docs/betrieb.md#registrierung)), wählt ihren KI-Anbieter selbst (Anthropic, GitHub Copilot oder Microsoft Foundry) und bekommt einen eigenen, VM-isolierten Container mit eigener Disk.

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
- [Wandtafel Lernstudio](#wandtafel-lernstudio)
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

Die Wandtafel ruft `window.claude.use("sample")` auf, als liefe sie in claude.ai. `public/runtime.js` übersetzt das in Aufrufe der Laufzeit-API. Das Gateway ist der einzige Eingang. Es kennt die Person aus der Sitzung, holt ihren Schlüssel (oder, ohne eigenen Anbieter, den der Plattform) und ruft die KI selbst auf. Nur GitHub Copilot läuft im Container der Person.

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
  G->>A: Modell-Broker ruft den Anbieter auf (über die Hub-Firewall)
  A-->>G: Antwort, gestreamt
  G-->>W: Text-Stücke
  W->>G: Datenbank und Bilder
  G->>K: Adresse des Containers, bei Bedarf Pod und Disk anlegen
  G->>C: Anfrage + Token x-wt-gw, ohne Schlüssel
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

## Wandtafel Lernstudio

_Übernommen aus dem README von Guys Repository `guykru/Wandtafel-Lernstudio` (gleich wie [app/README.md](app/README.md)). Es beschreibt die Wandtafel, wie sie in claude.ai läuft; was auf der Plattform anders ist, steht oben und in [app/docs/Plattform.md](app/docs/Plattform.md). Pfade und Befehle in diesem Abschnitt gelten im Ordner `app/`._

Eine persönliche Lern-App, die Themen an einer animierten Wandtafel erklärt: Sie zeichnet ein Bild Schritt für Schritt, liest dazu vor und lässt dich ausprobieren, nachfragen und vertiefen. Gedacht als Entdeckungswerkzeug, nicht als Prüfungstrainer.

Die App läuft als Artifact innerhalb von Claude. Claude erzeugt die Lektionen, liest vor und speichert die Daten.

**Einrichten:** siehe [EINRICHTUNG.md](app/EINRICHTUNG.md).

![Lektion an der Wandtafel](app/docs/bilder/lektion.png)

Alle Bilder zeigen die laufende App mit frei erfundenen Beispieldaten (IT-Themen), 1280 px breit, Design «Kreidetafel», wenn nichts anderes steht. Sie liegen in [docs/bilder](app/docs/bilder) und lassen sich neu erzeugen (siehe [Bilder neu erzeugen](#bilder-neu-erzeugen)). Die älteren Bilder in [docs/screenshots](app/docs/screenshots) zeigen Funktionen, die eine Antwort von Claude brauchen.

### Inhalt der Wandtafel

- [Die Wandtafel](#die-wandtafel)
- [Neue Lektion](#neue-lektion)
- [In der Lektion](#in-der-lektion)
- [Mit Claude an der Tafel](#mit-claude-an-der-tafel)
- [Entdecken und Lernen](#entdecken-und-lernen)
- [Stimme und Sprachbefehle](#stimme-und-sprachbefehle)
- [Recherche und Warteschlange](#recherche-und-warteschlange)
- [Einstellungen](#einstellungen)
- [Auf dem Handy](#auf-dem-handy)
- [Voraussetzungen und Grenzen](#voraussetzungen-und-grenzen)
- [Aufbau](#aufbau-der-wandtafel) und [Entwickeln](#entwickeln)

Oben in jeder Ansicht: die vier Ansichten (Wandtafel, Lektion, Karteikarten, Einstellungen), der Umschalter **Entdecken / Lernen**, der Knopf **«i»** für die Anleitung in der App und **«Ganzer Bildschirm»**.

### Die Wandtafel

Alle Lektionen als Netz, das mitwächst. Eine Lektion, die aus einer anderen entstanden ist (über einen Begriff, eine Frage oder einen Tipp), hängt darunter.

![Wandtafel mit allen Lektionen als Netz](app/docs/bilder/wandtafel.png)

- **Werkzeugleiste in einer Zeile:** «+ Neue Lektion», Suchfeld, der Umschalter **Tafel · Liste · Poster**, Zoom als Gruppe (−, Prozent, +, «Ganze Tafel») und als Symbolknöpfe «Tafel aufräumen» (ordnet die Bäume neu, verwandte Themen nebeneinander) und «Weg zeigen». Beim Umschalten bleibt alles am selben Ort; die Suche gilt auch in der Liste. Auf schmalen Fenstern wandern die Nebenknöpfe ins Menü «…».
- **Karte:** Fortschrittsbalken je Lektion, Häkchen für fertige, gelber Rahmen für recherchierte, gestrichelter für Schnellversionen. Lektionen lassen sich verschieben.
- **Heute:** «Weiterlernen» bei der zuletzt offenen Lektion, im Modus Lernen die fälligen Karten, ein Hinweis, wenn eine Sicherung fällig ist.
- **Darunter:** eine Zeile mit Legende, «Tafel aufräumen» und «Lektionen löschen»; danach Karten für Lernpfade mit Fortschritt, «Letzte 7 Tage» (Zahlen und die geöffneten Lektionen), «Für später gemerkt» (Klick erstellt die Lektion, × nimmt sie von der Liste), «Meine Momente», Tipps «Das könntest du als Nächstes lernen» und die Warteschlange.

![Bereich unter der Wandtafel mit Karten](app/docs/bilder/wandtafel-unten.png)

- **Löschen:** Papierkorb an der Lektion (oder Entf), 10 Sekunden «Rückgängig» (auch Cmd+Z / Ctrl+Z). «Lektionen löschen» markiert mehrere oder alle; vor «Alle löschen» wird eine Sicherung angeboten.

| | |
|---|---|
| ![Lektionen als Liste nach Thema](app/docs/bilder/wandtafel-liste.png) **Liste:** nach Thema geordnet, Unterthemen eingerückt und aufklappbar; sortierbar nach Titel, «Zuletzt gelernt» und Fortschritt. Die Suche hebt passende Lektionen hervor. | ![Wissensposter eines Themas](app/docs/bilder/poster.png) **Poster:** alle Kästen eines Themas auf einem Bild, gleiche zusammengefasst, Begriffe ohne Lektion gestrichelt. Klick öffnet die Lektion beim Schritt; als Bild herunterladbar. |

**Suchen:** Das Suchfeld findet Titel und Inhalt aller Lektionen (Schritte, Befehle, Begriffe, Karten, Praxis, Notizen). **Cmd+K / Ctrl+K** öffnet in jeder Ansicht die Schnellsuche, mit Aktionen wie «Vergleichen mit …», «Gesamtbild zeigen», «Modus Lernen» oder «Neue Lektion zu …».

![Schnellsuche mit Cmd+K](app/docs/bilder/schnellsuche.png)

### Neue Lektion

- Thema eintippen und «Lektion erstellen». Oder aus: **Bildern** (eigene Screenshots), einer **Website**, eigenem **Text** oder einem **PDF** (bis rund 120 Seiten).
- **Länge:** Normal (5–8 Schritte), Nach Thema (5–16), Lang (10–16) oder **Als Geschichte** (eine Person geht durch das Thema).
- Zuerst entsteht eine **Schnellversion** aus dem Wissen von Claude (gekennzeichnet als «Schnellversion: evtl. veraltet»). Wer lieber wartet, stellt in den Einstellungen «Neue Lektion zu einem Thema» auf **«Gründlich»**: Dann geht ein Thema gleich an den Recherche-Task (einige Minuten); ohne eingetragenen Task entsteht die Schnellversion, ebenso wenn der Task in diesem Fenster nicht startbar ist und auf «Nur von Hand» steht; beides mit einem Hinweis. **«Gründlich recherchieren»** lässt den geplanten Task die Lektion mit aktuellen Quellen neu schreiben (siehe [Recherche](#recherche-und-warteschlange)).
- Gibt es das Thema schon, fragt die App: «Vorhandene öffnen» oder «Trotzdem neu erzeugen».
- Vorwissen und Interessen aus den Einstellungen fliessen in Vergleiche und Beispiele ein.
- Lektionen auf Deutsch (Schweizer Schreibweise) oder Englisch.

### In der Lektion

**Kopf:** oben «Thema · Lektion k von n», darunter der Titel; rechts «Wo bin ich?» und «Gründlich recherchieren» bzw. «Aktualisieren». Eine Angaben-Zeile nennt Recherchiert oder Schnellversion, Stand, Schritte und Dauer und «aktuelle Probleme». Darunter die Reiter **Inhalt · Quellen · In der Praxis** (Voraussetzungen und häufige Fehler) zum Aufklappen.

**Tafel:** Kästen, Symbole, Rahmen und Pfeile erscheinen genau bei dem Satz, der sie nennt; ein Zeiger zeigt auf das gerade Besprochene. Ein Bild kann über mehrere Schritte wachsen. Animationen erklären, was passiert: Datenfluss auf Pfeilen, Zustandswechsel, Vorher/Nachher, Hineinzoomen, Zähler und Balken. Ein Schritt kann einen **Denkfehler** zeigen («Viele denken: …») und dann zum richtigen Bild umblenden.

**Player-Leiste** (bleibt beim Scrollen sichtbar): oben «Schritt 1 / 3 · gesehen» und «Satz 3 / 3», der Satzregler zum Spulen und ein Strich je Schritt (Klick springt hin). Bei Schritten mit Ablauf läuft der Regler nach den Sätzen durch die Stationen weiter. Darunter links «Anders erklären», mittig ⏮ ▶ ⏭ mit rundem Play-Knopf, rechts als Symbole «Hören» (wenn eingeschaltet), Stumm, Merken, Vollbild und das Menü ⋯ (mit «Schritt wiederholen» zuoberst).

**Tasten:** Leertaste Wiedergabe/Pause, ← → Schritt, R wiederholen, 1–9 zum Schritt, F Vollbild, M Stumm, B Moment merken, H Sprachbefehle, ? Hilfe. Auf Touch-Geräten wischen.

#### Reiter unter der Tafel

| | |
|---|---|
| ![Reiter Befehle](app/docs/bilder/befehle.png) **Befehle:** cmd, PowerShell, CLI des Schritts wörtlich, mit «Kopieren» und einem Satz, was der Befehl tut. | ![Reiter Ausprobieren](app/docs/bilder/ausprobieren.png) **Ausprobieren:** Demo mit Schalter, Regler oder vereinfachtem Einstellungsfenster, darunter «Merke: …» und «Echt ansehen» (geprüfte Videos und Labs, YouTube-Suche). |
| ![Reiter Fragen und Notizen](app/docs/bilder/fragen.png) **Fragen und Notizen:** fragen per Tastatur oder Mikrofon; die Antwort lässt sich als Notiz speichern oder als Unterlektion vertiefen. Lernbegleiter auf Wunsch: Denkanstoss statt fertiger Antwort. | ![Reiter Üben im Modus Lernen](app/docs/bilder/ueben.png) **Üben:** Kacheln in drei Gruppen: **Wissen prüfen** (Selbsttest, Multiple Choice, «Erklär es selbst»), **An der Tafel** («Tafel aus dem Kopf aufbauen», «Tafel erklären») und **Praxis** (Fehlersuche, «Störfall üben»). Jede Kachel nennt Dauer und ob Claude nötig ist, dazu das letzte Ergebnis («3 von 4 · gestern», «gemacht») oder «neu»; eine ist als «Empfohlen» markiert. Ausser dem Selbsttest nur im Modus Lernen. |

Die Reiter sind ein Schalter; gesperrte stehen blass hinten, «Fragen und Notizen» zeigt die Zahl der Notizen. Daneben führt «Als Nächstes» zum nächsten Schritt. Der erste Reiter, **Erklärung**, zeigt den gesprochenen Text als ruhige Lesespalte: Sätze nummeriert, der aktuelle mit Akzent-Balken. Fachbegriffe sind anklickbar: «Kurz erklären», «Als Lektion vertiefen» oder «Für später merken». Unter der Tafel folgen «Begriffe zum Vertiefen», «Wie weiter?» (Tipps, die eine Lektion anlegen oder öffnen) und «Wird erwähnt in».

#### Wo bin ich?

Das Abzeichen «Wo bin ich?» im Kopf klappt eine Liste an der Tafel auf: der Weg im Thema (Hauptthema › Lektion), «Lektion k von n im Thema · Schritt x von y», **Auf dieser Tafel** (die Kästen des Schritts) und **Hängt damit zusammen** (bis zu drei Nachbarn aus dem ganzen Thema; Klick springt zum Schritt oder öffnet die andere Lektion). «Ganzes Thema als Poster» wechselt zum Poster. «×» oder Escape klappt zu.

<img src="app/docs/bilder/wo-bin-ich.png" alt="Wo bin ich? als Liste an der Tafel" width="640">

#### Mehr Werkzeuge

| | |
|---|---|
| ![Menü Mehr](app/docs/bilder/menue-mehr.png) **Menü ⋯:** «Schritt wiederholen», Stimme und Tempo; Kacheln für «Am Stück anhören», «Zeichnen», «Gesamtbild zeigen», Spickzettel, Karteikarten; darunter, was Claude aufruft (Vergleichen, Probleme und Praxis prüfen, Übersetzen, Regler-Spielwiese). Häufig Benutztes steht vorn. | ![Anders erklären](app/docs/bilder/anders-erklaeren.png) **Anders erklären:** «Mit Vergleich», «Einfacher» oder «Technischer». Die neue Tafel erscheint als Entwurf: als Abzweigung anhängen oder verwerfen. |
| ![Selbst zeichnen](app/docs/bilder/zeichnen.png) **Zeichnen:** Stift, Pfeil, Notiz und Radierer auf der Tafel; bleibt je Schritt gespeichert und geht in die Sicherung. | ![Spickzettel](app/docs/bilder/spickzettel.png) **Spickzettel:** Gesamtbild, Schritte, Begriffe, Befehle und Notizen auf einer Seite; drucken oder als Datei herunterladen. |

Ausserdem:

- **Hineinzoomen:** Doppelklick auf einen Kasten zeigt sein Inneres auf einer neuen Tafel; «Als Abzweigung anhängen» behält sie.
- **Regler-Spielwiese:** Claude schreibt einmal Regler und Formeln, danach rechnet die App selbst.
- **Moment merken** (☆ oder B): den laufenden Satz merken; auf der Wandtafel unter «Meine Momente», auch als Diashow.
- **Rückblick beim Wiederöffnen:** Nach mindestens 3 Tagen Pause zeigt eine angefangene Lektion «Letztes Mal (vor N Tagen)» mit «Weiter bei Schritt N».
- **Vollbild:** nur Tafel, Text und Bedienung, dazu das Browser-Vollbild, wenn das Fenster es erlaubt.
- **Lektion fertig:** Rückblick auf die Schritte, «Kurz prüfen», nächstes Thema und das Angebot, die Karten in die Wiederholung zu nehmen.
- **Eigene Bilder** als neuen Schritt anhängen, mit Markierungen; «Zeig mir, wo» fragt Stellen auf dem Bild ab.

### Mit Claude an der Tafel

Diese Funktionen rufen Claude auf und antworten mit einer Tafel (Bilder aus [docs/screenshots](app/docs/screenshots)).

| | |
|---|---|
| ![Frage wird zur Tafel](app/docs/screenshots/03-frage-an-der-tafel.png) **Frage wird zur Tafel:** Claude beantwortet eine Frage mit Zusatzschritten an der Tafel, als Abzweigung «1a» anhängbar. | ![Was wäre, wenn](app/docs/screenshots/04-was-waere-wenn.png) **Was wäre, wenn …:** ein Kasten fällt aus, die Tafel zeigt, was betroffen ist. |
| ![Vergleichen](app/docs/screenshots/05-vergleich.png) **Vergleichen:** zwei Lektionen oder Begriffe in drei Spalten, nur Unterschiede auf Knopfdruck. | ![Roter Faden](app/docs/screenshots/06-roter-faden.png) **Weg zeigen:** der rote Faden zwischen zwei Lektionen, fehlende Zwischenstücke werden sichtbar. |
| ![Tafel aus dem Kopf](app/docs/screenshots/07-tafel-aus-dem-kopf.png) **Tafel aus dem Kopf aufbauen:** die Kästen in der richtigen Reihenfolge setzen. | ![Erklär es mir](app/docs/screenshots/08-erklaer-es-mir.png) **Tafel erklären:** selbst erklären, die Tafel zeigt, was genannt und was ausgelassen wurde. |
| ![Störfall üben](app/docs/screenshots/09-stoerfall.png) **Störfall üben:** eine Lage aus der Praxis Schritt für Schritt eingrenzen. | ![Fünf-Minuten-Runde](app/docs/screenshots/10-fuenf-minuten-runde.png) **Fünf-Minuten-Runde:** fällige Karten, eine Tafel und ein Fall, gemischt aus mehreren Lektionen; «Runde beenden» oder Escape. |

### Entdecken und Lernen

| Modus | Was er tut |
|---|---|
| **Entdecken** (Standard) | Frei von Thema zu Thema, ohne Bewertung. Karteikarten zum Durchblättern. |
| **Lernen** | Karteikarten kommen nach 1, 3, 7, 14 und 30 Tagen wieder («Gewusst» / «Nochmals»). Die Wandtafel zeigt, was fällig ist. Dazu die Lernhilfen im Reiter «Üben», einzeln abschaltbar. |

| | |
|---|---|
| ![Karteikarten im Modus Entdecken](app/docs/bilder/karteikarten.png) **Entdecken:** ein Strich je Karte, Karte mit «Frage» / «Antwort», Vorlesen in der Ecke; ‹ Umdrehen › zum Durchblättern. | ![Karteikarten im Modus Lernen](app/docs/bilder/karteikarten-lernen.png) **Lernen:** Reiter «Fällig · Alle Karten · Schwierig · Zeig mir, wo» mit Zahlen; grosse Knöpfe «Nochmals» (N) und «Gewusst» (G), darunter der nächste Termin. |

«Karten bearbeiten» und «Neue Karte» stehen in der Fusszeile.


- Eigene Karteikarten schreiben, Karten ändern oder ausblenden; das bleibt auch bei einer neuen Fassung der Lektion.
- Liste der schwierigen Karten; gemischte Wiederholung über alle Lektionen; Multiple Choice wird von der App geprüft.
- Umschalten oben rechts, in jeder Ansicht; gilt sofort.

### Stimme und Sprachbefehle

- **Claude-Stimme** (Weich, Luftig, Klar oder Rund) im Hauptfenster von Claude Desktop und in Chrome; sonst die **eingebaute Stimme** des Systems. Bei Limit oder Ausfall springt die eingebaute ein (abschaltbar); der Grund steht oben in der Lektion.
- Sprechtempo, Stumm, «Am Stück anhören», Pause bei Demos; ein Tempowechsel startet die Lesung nicht neu.
- **Satz und Tafel:** Erzählmodus (der Satz steht am Kasten, mit Bewegung), Ruhig oder Klassisch (Satz für Satz).
- **Sprachbefehle** (Einstellungen → «Stimme und Wiedergabe», dann Knopf «Hören» oder Taste H): «weiter», «zurück», «nochmal», «stopp», «los», «langsamer», «schneller», «anders erklären», «einfacher», «merken», «stumm», «Ton an», «Was ist …?». Nur wo das Diktat geht (Chrome, Claude Desktop). Mit der Claude-Stimme hält das Vorlesen an, solange «Hören» an ist; freihändig geht es mit der eingebauten Stimme.

### Recherche und Warteschlange

Ein **geplanter Task** in Claude (Connector «Claude Code Remote») recherchiert Aufträge aus der Warteschlange und schreibt die Lektion mit Quellen neu.

- **Aufträge:** «Gründlich recherchieren», «Aktualisieren», «Nur Probleme und Praxis prüfen» (Schritte, Bilder und Fortschritt bleiben), Lektionen aus Website oder PDF, «Alle Lektionen erneuern» (mit «Wozu?»).
- **Start:** Ein neuer Auftrag startet den Task sofort. Einstellungen → «Recherche-Task»: «Nur von Hand» (Standard) oder «Automatisch» (alle 3 Stunden von 7 bis 22 Uhr). «Jetzt abarbeiten» erledigt die ganze Warteschlange Lauf um Lauf, solange das Fenster offen ist. Jeder Lauf erledigt einen Auftrag.
- **Quellen:** Hersteller, Wissenschaft und renommierte Fach-Blogs, mit Belegen pro Aussage («belegt Schritt 2, 5 · Probleme»). Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora zählen nie als Beleg. Bei Cloud-Themen ist eine Quelle älter als 12 Monate markiert.
- **Schutz vor Propaganda und Desinformation:**
  - Eine feste Sperrliste staatlich gelenkter Propaganda-Medien und bekannter Desinformationsseiten zählt nie als Beleg, auch nicht als Unterseite, Übersetzung oder archivierte Kopie.
  - Eigene Listen unter Einstellungen → «Quellen der Recherche»: «Immer vertrauen» und «Nie verwenden» (gilt sofort für alle Lektionen).
  - **Zwei unabhängige Belege** für jede tragende Aussage, ausser bei einer Primärquelle (Hersteller, Norm, Behörde, Wissenschaft). Bei umstrittenen Themen braucht auch die Primärquelle eine zweite.
  - **Warnzeichen:** Seiten mit zwei oder mehr Warnzeichen (alarmierende Sprache, Feindbilder, kein Impressum, einseitig, Kampagnen-Muster, Werbung als Bericht) schliesst der Task aus.
  - **Ampel:** Im Reiter «Quellen» stehen «N von M Schritten belegt» mit einem Strich je Schritt und «N belegt · N unsicher · N nicht belegt». Jede Quelle ist eine Zeile mit Punkt für die Glaubwürdigkeit, Marken (Hersteller, Fachblog, «deine Vertrauensliste»), Datum und was sie belegt; darunter «N Quellen ausgeschlossen» mit Grund (ohne Link auf die Seite).

![Quellen mit Ampel und ausgeschlossenen Quellen](app/docs/bilder/quellen.png)

- **Neufassung mit Grund:** Hat eine Änderungsprüfung die Lektion neu geschrieben, steht im Kopf «Neu geschrieben am … · N Gründe» mit bisheriger Aussage, neuer Aussage und Quelle.
- **Eigene Unterlage prüfen:** Eine Lektion aus eigenem Text, PDF oder Screenshot lässt sich gegen Hersteller-Quellen prüfen. Ins Web gehen nur die Suchbegriffe, die du bestätigst. Ergebnis: «N Stellen veraltet» mit «In der Unterlage / Heute / Quelle», oder «Keine veraltete Stelle gefunden».
- **Verbrauch dieser App:** Einstellungen → «Daten und Technik»: Claude-Aufrufe und ungefähre Tokens je Funktion, 7 oder 30 Tage, dazu die Aufträge des Tasks.

### Einstellungen

Links die Abschnitte mit Suchfeld (Aussehen, Lernen, Neue Lektionen, Stimme, Recherche-Task, Quellen, Daten und Technik); der Abschnitt, in dem du liest, ist hervorgehoben. Die Suche springt zur passenden Einstellung und klappt Eingeklapptes auf, Enter zum nächsten Treffer. Rechts Gruppen als Karten: Name links, Wert rechts, Schalter, Umschalter für Textgrösse und Sprechtempo, Farbmuster für das Design. Auf dem Handy zuerst die Übersicht der Abschnitte, «‹ Einstellungen» führt zurück. Jede Änderung wird sofort gespeichert.

![Einstellungen](app/docs/bilder/einstellungen.png)

- **Aussehen:** Design, Textgrösse (Normal, Gross, Sehr gross), Kopf der Wandtafel (Kompakt oder Ausführlich), Sprache der Bedienoberfläche, «Ruhige Darstellung» (keinerlei Bewegung), Animationen einzeln.
- **Neue Lektionen:** «Neue Lektion zu einem Thema» (Schnell oder Gründlich), Vorwissen, Interessen, «Fragebogen ausfüllen», Länge, Sprache.
- **Lernen:** Modus, Version «Klar strukturiert» (eindeutige, wörtliche Sprache, fester Aufbau, ruhige Darstellung; für Lernende im Autismus-Spektrum optimiert) oder «Standard», Lernhilfen einzeln.
- **Daten und Technik:** Sicherung, «Alle Lektionen erneuern», Lektionen übersetzen, «App aktualisieren», Verbrauch, Zustand des Fensters und Protokolle.

**Designs:** Kreidetafel mit Holzrahmen und Kreideschrift (oben links); Schiefertafel, fleXunite, Dunkel und Hell im Stil «Klar»: eine Karte mit Haarlinie statt Holzrahmen, Systemschrift. Dazu «Automatisch» nach dem System.

![Fünf Designs](app/docs/bilder/designs.png)

**Sprache:** Bedienoberfläche Deutsch oder Englisch. Bestehende Lektionen lassen sich übersetzen (Hinweis in der Lektion, Menü ⋯ oder alle auf einmal); Fortschritt, Karten, Bilder und Quellen bleiben.

**Fragebogen «Was du schon kannst»:** fünf kurze Fragen (Rolle, Gebiete, wie gut, Hobbies, Art der Erklärung), jede überspringbar. Die Zusammenfassung lässt sich ändern und erst dann in «Vorwissen» und «Interessen» übernehmen. Die Einladung erscheint in der Zeile «Heute» («Später», «Nicht mehr fragen»).

| | |
|---|---|
| ![Einladung zum Fragebogen](app/docs/bilder/fragebogen-einladung.png) | ![Fragebogen, erste Frage](app/docs/bilder/fragebogen.png) |

**Sicherung:** «Sicherung herunterladen» und «Sicherung einlesen» (Knopf). Enthält Lektionen, eigene Bilder, Notizen, eigene Karten, Auswahlfragen, Wandtafel, Fortschritt samt Kartenstand, offene Warteschlange, Tipps und Einstellungen. Die Lektionen liegen in der Datenbank des Artifacts, nicht in diesem Repository; weitergeben geht nur über eine Sicherungsdatei.

**Anleitung in der App:** Der Knopf «i» blendet «So funktioniert die App» ein, in sechs Abschnitten zum Aufklappen, mit allen Tastenkürzeln.

<img src="app/docs/bilder/anleitung.png" alt="Anleitung in der App" width="640">

### Auf dem Handy

Auf schmalen Fenstern rückt alles in eine Spalte. Oben stehen nur «Lernstudio», Entdecken · Lernen und das Menü «…»; unten eine Leiste mit **Wandtafel, Lektion, Karteikarten und Einstellungen**. «Neue Lektion» wird ein Plus-Knopf, der Umschalter zeigt nur Symbole, Merken und Vollbild wandern ins Menü ⋯, die Reiter rollen seitlich. Die Karte lässt sich verschieben.

<img src="app/docs/bilder/handy-wandtafel.png" alt="Wandtafel auf dem Handy" width="300"> <img src="app/docs/bilder/handy-lektion.png" alt="Lektion auf dem Handy" width="300">

### Voraussetzungen und Grenzen

- Läuft nur in Claude; jede Person braucht ein eigenes Claude-Konto mit bezahltem Plan und ihre eigene Kopie der App.
- Die Claude-Stimme und das Mikrofon gibt es im Hauptfenster von Claude Desktop und in Chrome, nicht im Fenster der installierten Mac-App. Dort spricht die eingebaute Stimme von macOS.
- In claude.ai beendet die Seite das Browser-Vollbild, während die Claude-Stimme spricht; dann hilft das Vollbild des Browsers selbst (Windows F11, macOS Ctrl+Cmd+F).
- Bilder aus Hersteller-Dokumentationen lassen sich nicht automatisch holen; eigene Screenshots funktionieren.
- Die Sicherung enthält eigene Bilder als Text in der Datei; mit vielen Bildern wird sie entsprechend gross.
- Lektionen aus Claude-Wissen können veraltet sein. Die App kennzeichnet sie als «Schnellversion».

### Aufbau der Wandtafel

Kein Build-Schritt: `index.html` lädt die ES-Module aus `src/` direkt.

| Datei | Aufgabe |
|---|---|
| `src/app.js` | Start, Zustand, Wechsel zwischen den Ansichten, Wandtafel, Verdrahtung aller Teile |
| `src/lesson-view.js`, `src/lesson-parts.js` | Ansicht «Lektion»; für sich stehende Teile (aktuelle Probleme, «In der Praxis», Spickzettel, Rückverweise) |
| `src/settings-view.js` | Ansicht «Einstellungen» |
| `src/listview.js`, `src/paths.js` | Lektionen als Liste; Lernpfade und Rückverweise |
| `src/practice-view.js`, `src/sheet.js` | Kasten «In der Praxis»; Spickzettel |
| `src/review.js` | Wiederholen nach Abstand (Fächer und Fälligkeit) |
| `src/schema.js` | Lektionsformat prüfen und bereinigen (`validateLesson`, `sceneOf`) |
| `src/generate.js` | Prompts und Erzeugung von Lektionen, Tipps und Bildschritten |
| `src/scene.js`, `src/icons.js` | Tafelbild zeichnen, Zeiger, Ablauf-Animation |
| `src/player.js` | Schritt-Ablauf: zeichnen, sprechen, spulen, Auto-Play |
| `src/voice.js` | Claude-Stimme, eingebaute Stimme, stumm |
| `src/demo.js` | Demos «Probier es aus» |
| `src/ask.js` | Fragen und Diktat |
| `src/map.js` | Wandtafel: Anordnung, Zeichnen, Verschieben |
| `src/store.js` | Datenbank: Lektionen, Netz, Fortschritt, Einstellungen, Warteschlange, Sicherung, Eigenes pro Lektion, Teil-Aktualisierung |
| `src/extras.js`, `src/notes-view.js`, `src/card-editor.js`, `src/cards-view.js` | Notizen und eigene Karteikarten (Sammlung `extras`) |
| `src/mc.js` | Multiple Choice: Auftrag an Claude, Prüfung der Antwort, Anzeige (Fragen liegen in `extras/{lessonId}.quiz`) |
| `src/selftest.js`, `src/week.js`, `src/backup.js` | Selbsttest, Wochenrückblick, Bilder in der Sicherung |
| `src/images.js`, `src/imageview.js`, `src/editor.js` | eigene Bilder, Bildschritte, Markierungen bearbeiten |
| `src/cards.js`, `src/quiz.js` | Karteikarten und «Zeig mir, wo» auf Screenshots |
| `src/queue.js`, `src/sources.js` | Warteschlange, Eingaben einordnen, PDF lesen |
| `src/i18n.js`, `src/i18n-en.js` | englische Bedienoberfläche: Übersetzer und Wörterliste |
| `task/build-prompt.js` | erzeugt den Text für den geplanten Task (`task/queue-prompt.md`) |
| `styles.css` | Darstellung und Designs |

Eine Lektion ist ein JSON-Dokument: Schritte mit einem Tafelbild auf einem Raster von 6 × 4 Feldern, gesprochenen Zeilen, optional Demo, Befehlen und Ablauf, dazu Begriffe, Karteikarten, Tipps und bekannte Probleme. Das Format steht in `src/generate.js` (`LESSON_FORMAT`, `LESSON_RULES`).

Sicherheitsregeln im Code: Werte von Claude oder aus der Datenbank werden nie als Markup eingesetzt (nur `textContent`), Links nur mit `https://`.

### Entwickeln

```
npm install
npm test
```

- Tests laufen mit Node 22 und jsdom (`node --test tests/*.test.js`).
- `npm run lint` prüft mit ESLint (kommt mit `npm install`) auf unbekannte Namen. Nach dem Verschieben von Code zwingend, weil die Tests nicht jeden Pfad ausführen.
- Regel: Eine neue Funktion kommt als eigene Datei mit eigenen Tests; `src/app.js` verdrahtet nur. Ansichten bekommen alles, was sie brauchen, als ein Paket (`ctx`); Werte, die sich ändern, als Abfrage- oder Setzfunktion, nie als Kopie. `tests/structure.test.js` hält die Grösse von `app.js` und `lesson-view.js` fest: Wird die Grenze erreicht, wird ausgelagert, nicht die Grenze erhöht.
- `tests/smoke/` enthält Durchläufe im Browser (Playwright mit Chrome), mit nachgestellten Claude-Fähigkeiten.
- Nach Änderungen an `src/generate.js` oder `task/build-prompt.js` den Task-Text neu erzeugen: `node task/build-prompt.js <slug> > task/queue-prompt.md`, dann den geplanten Task aktualisieren.


#### Bilder neu erzeugen

```
pip install playwright pillow
python3 tests/smoke/readme_bilder.py            # alle Bilder nach docs/bilder
python3 tests/smoke/readme_bilder.py /tmp/b lektion poster   # nur einzelne
```

Das Skript startet die App mit nachgestellten Claude-Fähigkeiten (Datenbank, Antworten, Stimme) und den Beispieldaten aus `tests/smoke/beispiel_daten.py`. Nur erfundene IT-Themen, keine echten Lektionen.

### Dokumente der Wandtafel

- [EINRICHTUNG.md](app/EINRICHTUNG.md): eigene Kopie einrichten
- `docs/superpowers/specs/`: ursprüngliche Entwürfe (in Teilen überholt)
- `docs/abnahme.md`: Abnahme der ersten Fassung
- `docs/Stand-und-Bedienung.md`: Bedienung im Detail
- `docs/Neuerungen-3.md`: alle Änderungen seit PR 99, mit PR-Nummer
- `docs/Technik-und-Verlauf.md`: Technik, Veröffentlichen, Fehlersuche
- `docs/Uebergabe.md`: Stand der Arbeit und offene Punkte

### Stand der Wandtafel

Automatisch getestet und von unabhängigen Reviews durchgesehen. Privates Projekt ohne Gewähr und ohne Support.

## Herkunft und Rechte

Wandtafel Lernstudio stammt von Guy (`guykru/Wandtafel-Lernstudio`, privates Repository). Guy hat zugestimmt, dass die Wandtafel als gehosteter Dienst auf dieser Plattform läuft. Das Repository ist **privat** zu halten; es gibt keine Lizenz für eine Veröffentlichung. Die Schrift Caveat steht unter der SIL Open Font License (`app/vendor/fonts/caveat/OFL.txt`).
