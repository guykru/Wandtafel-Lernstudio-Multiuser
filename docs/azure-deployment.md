# Plattform auf Azure aufbauen

Alles in Azure entsteht aus `deploy/main.bicep`, von null auf. Drei Skripte führen durch den Aufbau: `infra.ps1` (Azure), `entra.ps1` (Anmeldung) und `deploy.ps1` (Image und Kubernetes). Für die Prüfung vom PC aus gibt es `tunnel.ps1`. Alle Skripte sind idempotent und dürfen wiederholt laufen.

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

## Was entsteht

| Template | Ziel | Inhalt |
|---|---|---|
| `deploy/main.bicep` | Subscription der Plattform | Ressourcengruppe (Standard `wandtafel`), die Module unten, Budget `<prefix>-monthly-budget` für beide Ressourcengruppen |
| `modules/network.bicep` | Ressourcengruppe der Plattform | `<prefix>-vnet` mit den Subnetzen `aks`, `apiserver` (delegiert) und `private-endpoints`, je eine NSG (Knoten und Private Endpoints mit Deny-Regel), Route-Tabelle `<prefix>-aks-to-hub` (0.0.0.0/0 → Firewall), Peering `to-hub` |
| `modules/hub.bicep` | Subscription und Ressourcengruppe des Hubs | Peering `to-<prefix>-vnet` im Hub-VNet, Regelsammlungsgruppe `Wandtafel-AKS` in der Firewall-Policy |
| `modules/platform.bicep` | Ressourcengruppe der Plattform | AKS `<prefix>-aks`, Registry, Storage, Key Vault, Speech, Private Endpoints und privatelink-Zonen, Identitäten mit Rollen, Log Analytics für das Audit-Log, private Zone (Standard `wandtafel.internal`) mit `portal` und `app` |
| `modules/client-route.bicep` | Route-Tabellen der Client-Subnetze | Route `to-<prefix>-vnet` (Spoke-Bereich → Firewall) |
| `modules/node-rg-roles.bicep` | Knoten-Ressourcengruppe des Clusters | Cost Management Reader für das Gateway (Kosten in der Verwaltung) |

Namen mit Suffix werden aus Subscription und Ressourcengruppe abgeleitet, zum Beispiel Registry `wt<suffix>`, Storage `wtst<suffix>`, Key Vault `wt-kv-<suffix>` und Speech `wt-speech-<suffix>`. Die Knoten liegen in der Ressourcengruppe `<ressourcengruppe>-aks-nodes`.

## Voraussetzungen

**Werkzeuge auf dem PC des Betriebs**

- PowerShell 7
- Azure CLI (Bicep installiert sie bei Bedarf selbst)
- Git
- Microsoft Edge (nur für `tunnel.ps1`)
- Kein Docker: Das Image wird in der Registry gebaut (`az acr build`). `kubectl` und `kubelogin` installiert `common.ps1` bei Bedarf nach `%LOCALAPPDATA%\wandtafel-ops\bin`.

**Rechte in Azure**

| Wo | Rolle |
|---|---|
| Subscription der Plattform | Owner, oder Contributor plus User Access Administrator (das Template vergibt Rollen) |
| Hub: VNet und Firewall-Policy | Network Contributor |
| Client-VNets und ihre Route-Tabellen | Network Contributor (Zonen-Verknüpfung und Route) |

**Rechte in Entra ID** (für `entra.ps1`): App-Registrierungen und Service Principals anlegen, Admin-Zustimmung für `openid profile email` erteilen und eine Sicherheitsgruppe anlegen. Application Administrator mit dem Recht, Gruppen anzulegen, genügt, ebenso Global Administrator (zum Beispiel über PIM aktiviert).

**Netz**

- Ein Hub-VNet mit Azure Firewall (Standard oder Premium) und Firewall-Policy. Der ganze ausgehende Verkehr des Spokes läuft darüber.
- Die breiten Erlaubnisregeln des Hubs (Netzwerkregeln) dürfen den Spoke-Bereich nicht enthalten. Azure Firewall wertet Netzwerkregeln vor Anwendungsregeln aus; sonst wäre die FQDN-Liste der Plattform wirkungslos.
- Eine freie Priorität für die Regelsammlungsgruppe (Standard 300).
- Client-Netze (zum Beispiel ein VNet mit Test-VMs und Bastion), deren Subnetze schon eine Route-Tabelle haben. Die Plattform fügt dort nur eine Route hinzu.
- Ein Adressplan ohne Überschneidung mit Hub, anderen Spokes und Clients (Standard 10.11.0.0/16, änderbar über den Parameter `network`).

**Kapazität**

- Quota für einen `Standard_D4s_v5` (4 vCPU, Dsv5-Familie) in der Region. Kata braucht eine Gen2-Grösse mit geschachtelter Virtualisierung.
- Die Region muss Pod Sandboxing (Kata) unterstützen. Getestet: `switzerlandnorth`.

**Anmeldung mit MFA.** Manche Tenants lehnen ändernde Azure-Aufrufe ohne MFA ab. `infra.ps1 login` verlangt deshalb ausdrücklich MFA.

## Aufbau Schritt für Schritt

### 1. Repository holen

```powershell
cd C:\Repos
git clone <url-dieses-repos> wandtafel-platform
cd wandtafel-platform
```

Die Wandtafel liegt im Ordner `app/`. `deploy.ps1` nimmt sie von dort (mit `-AppDir` lässt sich ein anderer Ordner angeben).

### 2. Umgebung beschreiben

```powershell
Copy-Item deploy\environment.example.json deploy\environment.json
notepad deploy\environment.json
```

Tenant, Subscription, Region, Hub und Client-Netze eintragen. Die Felder sind in [konfiguration.md](konfiguration.md#deployenvironmentjson) beschrieben. `deploy/environment.json` ist in `.gitignore` und gelangt nicht ins Repository.

### 3. Anmelden

```powershell
.\deploy\infra.ps1 login
```

Die Skripte benutzen ein eigenes Azure-CLI-Profil (`%LOCALAPPDATA%\wandtafel-ops\azcfg`). Die normale `az`-Anmeldung bleibt unberührt. `login` meldet mit einer MFA-Anforderung (`amr=mfa`) am Tenant aus `environment.json` an.

### 4. Vorschau

```powershell
.\deploy\infra.ps1 whatif
```

Bei einer bestehenden Umgebung zeigt die Vorschau viele «Modify»-Einträge, die nur von Azure ergänzte Standardwerte oder nicht auflösbare `reference()`-Ausdrücke sind. Echte Änderungen erkennt man an `+` (neu), an `-` vor einem Ressourcennamen (gelöscht) und an `=>` mit einem konkreten neuen Wert.

### 5. Azure aufbauen

```powershell
.\deploy\infra.ps1 deploy
```

- Der erste Lauf dauert 15–25 Minuten. Jede Änderung an der Firewall-Policy braucht allein mehrere Minuten.
- Die Registry (Basic) liefert Image-Schichten von einem gemeinsamen Blob-Host aus, der erst feststeht, wenn die Registry existiert. Beim ersten Lauf importiert das Skript deshalb ein kleines Probe-Image, fragt die Registry nach dem Blob-Host, erlaubt genau diesen Host in der Firewall und löscht das Probe-Image wieder. Bei späteren Läufen wird der Host vorher ermittelt.
- Der Cluster wartet auf die Firewall-Regeln, weil die Knoten sie schon beim Start brauchen.
- Der Defender-Arbeitsbereich wird automatisch gefunden (`DefaultWorkspace-<subscription>-…` in der Region der Plattform) oder über `parameters.defenderWorkspaceId` gesetzt. So bleibt der Sensor von Defender for Containers bei jedem Deployment an.

Zum Schluss zeigt das Skript Ressourcengruppe, Cluster, Registry und die Adresse des Gateways.

### 6. Anmeldung einrichten

```powershell
.\deploy\entra.ps1
```

Legt an oder aktualisiert:

- die Sicherheitsgruppe «Wandtafel Pilot» (die ausführende Person wird Mitglied),
- die App-Registrierung «Wandtafel Platform (pilot)» mit Redirect-URI `https://portal.<zone>/auth/callback`, ohne Client-Geheimnis,
- die Federated Credential `wandtafel-gateway` für den Aussteller des Clusters und den Service Account `system:serviceaccount:wandtafel:gateway`,
- die App-Rollen `Wandtafel.User` (für die Gruppe) und `Wandtafel.Admin` (Verwaltung im Portal) – die ausführende Person und alle unter `-Admins` bekommen die Admin-Rolle,
- den Service Principal mit «Zuweisung erforderlich», zugewiesen an die Gruppe,
- die Admin-Zustimmung für `openid profile email`, damit Gäste nicht gefragt werden.

Ein neuer Cluster hat einen neuen Aussteller. Nach einem Neuaufbau `entra.ps1` deshalb erneut ausführen; die Federated Credential wird umgestellt.

Beim ersten Lauf sucht das Skript App und Gruppe über ihren genauen Namen. Es bricht ab, wenn es mehrere gibt oder eine davon jemand anderem gehört, und speichert die IDs in `deploy/environment.json` unter `entra`. Ab dann verwenden `entra.ps1` und `deploy.ps1` nur diese IDs.

### 7. Image bauen und ausrollen

```powershell
.\deploy\deploy.ps1
```

1. Stellt in `%LOCALAPPDATA%\wandtafel-build\ctx` den Build-Kontext zusammen: die Plattform (ohne Tests und Deploy) und aus `app/` die Dateien `index.html`, `styles.css`, `src` und `vendor`.
2. Baut das Image in der Registry: `wandtafel-host:h<commit>-a<letzter-commit-in-app>`. Bei nicht eingecheckten Änderungen wird ein Zeitstempel angehängt (`-MMddHHmm`).
3. Holt die Zugangsdaten für den Cluster (Entra über `kubelogin`).
4. Wendet `deploy/k8s/wandtafel.yaml` an (Namespaces, Quota, RBAC, Admission-Regeln für die Container der Personen, Gateway, interner Load Balancer, NetworkPolicies) und setzt die Platzhalter ein.
5. TLS: Beim ersten Lauf erzeugt das Skript ein selbstsigniertes Zertifikat für `portal.<zone>` und `app.<zone>` (RSA 3072, 2 Jahre). Schlüssel und Zertifikat liegen DPAPI-verschlüsselt in `%LOCALAPPDATA%\wandtafel-build\tls\gateway-tls.dpapi`, der öffentliche Teil in `wandtafel-internal.cer`. Spätere Läufe und neue Cluster bekommen dasselbe Zertifikat, so vertrauen die Clients weiter.
6. Wartet, bis das Gateway bereit ist.

### 8. Selbsttest im Cluster

```powershell
. .\deploy\common.ps1; Connect-PlatformCluster (Get-PlatformOutputs)
Get-Content -Raw deploy\checks\selftest.mjs | kubectl -n wandtafel exec -i deploy/gateway -- node --input-type=module -
```

Prüft aus dem Gateway heraus: Anmeldung über die Federated Credential, Key Vault und Blob über die Private Endpoints, eine Zeile Sprache, Start eines Containers mit eigener Disk, Ablehnung ohne Token, Schreiben und Lesen auf der Disk, Aufräumen, und dass die Admission-Regel einen Container ohne Kata ablehnt. Erwartet: 9 von 9 «PASS».

### 9. Zertifikat auf den Clients vertrauen

`%LOCALAPPDATA%\wandtafel-build\wandtafel-internal.cer` auf jede Client-VM kopieren und dort (als Administrator) importieren:

```powershell
Import-Certificate -FilePath .\wandtafel-internal.cer -CertStoreLocation Cert:\LocalMachine\Root
```

### 10. Personen freischalten

Mitglieder des Tenants oder eingeladene Gäste in die Gruppe «Wandtafel Pilot» aufnehmen. Siehe [betrieb.md](betrieb.md#personen-freischalten).

### 11. Öffnen

Auf einer Client-VM `https://portal.<zone>/` öffnen, anmelden, Anbieter verbinden, Modelle wählen, «Wandtafel öffnen». Ohne Client-VM: `.\deploy\tunnel.ps1` (siehe [betrieb.md](betrieb.md#zugang-vom-pc-ohne-client-vm)).

## Aktualisieren

| Änderung | Vorgehen |
|---|---|
| Code der Plattform oder der Wandtafel (`app/`) | committen, dann `.\deploy\deploy.ps1` |
| nur Manifeste oder Skript-Parameter (zum Beispiel `-IdleMinutes`) | `.\deploy\deploy.ps1 -SkipBuild` |
| Infrastruktur (Bicep, `environment.json`) | `.\deploy\infra.ps1 whatif`, dann `deploy` |
| Cluster neu aufgebaut | `infra.ps1 deploy`, `entra.ps1`, `deploy.ps1` |
| neue Fassung von Guys Wandtafel | siehe [app/docs/Plattform.md](../app/docs/Plattform.md#neue-fassung-von-main-übernehmen), dann `.\deploy\deploy.ps1` |
| auf eine frühere Version zurück | das Repository auf die frühere Version auschecken, `.\deploy\deploy.ps1 -SkipBuild` (das Image mit diesem Tag liegt noch in der Registry) |

Hinweise:

- Ein neues Gateway startet ohne Sitzungen. Alle Personen melden sich danach neu an.
- Laufende Container behalten ihr Image, bis sie im Leerlauf stoppen. Sofort umstellen (die Disks bleiben):

  ```powershell
  kubectl -n wandtafel-users delete pod -l app=wt-user
  ```

- Ein offener `tunnel.ps1` endet mit dem alten Gateway-Pod und muss neu gestartet werden.
- Kubernetes erhält Patch-Versionen automatisch (`upgradeChannel: patch`, Knoten-Images `NodeImage`). Für eine neue Minor-Version `kubernetesVersion` setzen und `infra.ps1 deploy` ausführen.

## Abbauen

Die Ressourcengruppe enthält fast alles. Ausserhalb liegen der Hub-Teil, die Client-Routen, das Budget und die Entra-Objekte.

```powershell
. .\deploy\common.ps1
$o = Get-PlatformOutputs; $h = $o.hubParameters.hub
az group delete --subscription $Platform.Subscription -n $o.resourceGroup --yes          # mit Knoten-Ressourcengruppe
az network vnet peering delete --subscription $h.subscriptionId -g $h.resourceGroup --vnet-name $h.vnetName -n to-wt-vnet
az network firewall policy rule-collection-group delete --subscription $h.subscriptionId -g $h.resourceGroup --policy-name $h.firewallPolicyName -n Wandtafel-AKS
az network route-table route delete --ids <route-tabelle>/routes/to-wt-vnet              # je Client-Route-Tabelle
az consumption budget delete --subscription $Platform.Subscription --budget-name wt-monthly-budget
az keyvault purge -n <key-vault> --location $Platform.Location                            # Soft Delete
az cognitiveservices account purge --subscription $Platform.Subscription -g $o.resourceGroup -n <speech> -l $Platform.Location
```

- `rule-collection-group` braucht die CLI-Erweiterung `azure-firewall`.
- In Entra die App-Registrierung «Wandtafel Platform (pilot)» und die Gruppe «Wandtafel Pilot» löschen.
- Bei einem anderen `prefix` heissen Peering und Routen `to-<prefix>-vnet`.
- Das Zertifikat auf dem PC (`%LOCALAPPDATA%\wandtafel-build\tls`) bleibt; ein neuer Aufbau verwendet es wieder.

## Später öffentlich machen

Der Code setzt kein privates Netz voraus. Für einen öffentlichen Zugang:

1. Öffentliche Hostnamen wählen und mit `deploy.ps1 -PortalHost … -AppHost …` setzen. Portal und App müssen auf getrennten Hostnamen bleiben (getrennte Cookies), aber unter derselben registrierbaren Domain liegen (zum Beispiel `portal.example.org` und `app.example.org`): Das Gateway öffnet eine App-Sitzung nur, wenn der Browser den Wechsel vom Portal als «same-site» meldet.
2. `https://<portal-host>/auth/callback` als Redirect-URI eintragen: `entra.ps1 -PortalHost …`. Mit [Registrierung](betrieb.md#registrierung) auch im externen Mandanten: `signup.ps1 -PortalHost …`.
3. Ein vertrauenswürdiges Zertifikat in das Secret `gateway-tls` legen, oder TLS vor dem Gateway beenden.
4. Den internen Load Balancer veröffentlichen: Front Door mit Private Link und WAF, Application Gateway, oder eine DNAT-Regel auf der Hub-Firewall. Das Gateway prüft den `Host`-Header; das Frontend muss den ursprünglichen Hostnamen weitergeben.
5. Externe Identitäten zulassen: eingeladene Gäste, oder [selbst registrieren mit Freigabe](betrieb.md#registrierung) (Entra External ID).
6. Mit der [KI der Plattform](betrieb.md#ki-der-plattform) kostet jedes Konto den Betrieb Geld: Das Tageslimit gilt je Konto. Den Zugang deshalb nur eingeladenen oder geprüften Personen geben, keine Selbstanmeldung ohne Freigabe. WAF mit Ratenbegrenzung davor, Monatslimit bei Anthropic gesetzt.
7. Nutzen Minderjährige die Plattform, gelten zusätzliche Pflichten von Anthropic; vorher prüfen.
