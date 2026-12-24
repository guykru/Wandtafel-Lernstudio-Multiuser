# Konfiguration

## deploy/environment.json

Beschreibt eine Umgebung. Die Datei ist in `.gitignore`; als Vorlage dient `deploy/environment.example.json`. Mit der Umgebungsvariable `WT_ENVIRONMENT` lässt sich eine andere Datei wählen, zum Beispiel für eine zweite Umgebung:

```powershell
$env:WT_ENVIRONMENT = "$PWD\deploy\environment.test.json"; .\deploy\infra.ps1 whatif
```

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `tenantId` | ja | Entra-Tenant der Plattform; `infra.ps1 login` meldet dort an |
| `subscriptionId` | ja | Subscription der Plattform |
| `location` | ja | Region aller Ressourcen (muss Kata unterstützen) |
| `deploymentName` | nein | Name des Subscription-Deployments, Standard `wandtafel`; die Skripte lesen dessen Ausgaben |
| `parameters` | ja | Parameter für `main.bicep` (siehe unten); `location` setzt das Skript selbst |
| `entra` | nein | `appId`, `appObjectId`, `groupId` der App-Registrierung und der Gruppe «Wandtafel Pilot». `entra.ps1` trägt sie beim ersten Lauf ein; danach verwenden `entra.ps1` und `deploy.ps1` nur noch diese IDs. |
| `sharedAi` | nein | KI der Plattform auf Kosten des Betriebs: `enabled`, `dayLimitUsd` (je Person und Tag), `monthLimitUsd` (für alle). Fehlt der Abschnitt, ist sie aus. Den Schlüssel speichert `ai-key.ps1`, er gehört nicht in diese Datei. |
| `signUp` | nein | Selbst registrieren mit Freigabe: `enabled`, dazu `tenantId`, `host` (`<name>.ciamlogin.com`) und `appId` des externen Mandanten; diese drei trägt `signup.ps1` ein. Fehlt der Abschnitt, ist die Registrierung aus. |

Die Skripte ergänzen vier Parameter selbst: `adminObjectId` (angemeldete Person), `signUpHost` (`signUp.host`), `acrDataHost` (Blob-Host der Registry) und `defenderWorkspaceId` (gefunden, falls nicht unter `parameters` gesetzt).

## Parameter von main.bicep

| Parameter | Standard | Bedeutung |
|---|---|---|
| `resourceGroupName` | `wandtafel` | Ressourcengruppe; die Knoten liegen in `<name>-aks-nodes` |
| `prefix` | `wt` | Präfix der Ressourcennamen |
| `adminObjectId` | (Skript) | Object-ID der Betreiberin oder des Betreibers: Cluster-Admin und Speech-Nutzung |
| `kubernetesVersion` | `1.35` | Minor-Version; Patches kommen automatisch |
| `nodeVmSize` | `Standard_D4s_v5` | Gen2 mit geschachtelter Virtualisierung (Kata). Eine D4s_v5 nimmt höchstens 8 Datendisks auf, also höchstens 8 laufende Container |
| `network` | siehe unten | Adressplan des Spokes |
| `hub` | – (Pflicht) | `subscriptionId`, `resourceGroup`, `vnetName`, `firewallPolicyName`, `firewallIp`, `ruleCollectionGroupPriority` |
| `clients` | leer | `prefixes` (Adressbereiche der Clients, für Firewall und NSG), `vnetIds` (VNets, die die Plattform-Namen auflösen), `routeTableIds` (Route-Tabellen der Client-Subnetze, bekommen eine Route zum Spoke) |
| `dnsZone` | `wandtafel.internal` | private Zone; Hostnamen `portal.<zone>` und `app.<zone>` |
| `acrDataHost` | (Skript) | Blob-Host der Registry für die Firewall |
| `signUpHost` | (Skript) | Host des externen Mandanten für die Firewall; leer: keine Regel |
| `defenderWorkspaceId` | (Skript) | Arbeitsbereich von Defender for Containers; leer: der Richtlinie überlassen |
| `budgetAmount` | `100` | Monatsbudget in der Währung der Subscription |
| `budgetStartDate` | `2026-12-01` | Beginn des Budgets, erster Tag eines Monats |

`network` (Standard):

```json
{
  "vnetPrefix": "10.11.0.0/16",
  "nodeSubnet": "10.11.0.0/22",
  "apiServerSubnet": "10.11.4.0/28",
  "privateEndpointSubnet": "10.11.5.0/24",
  "ilbIp": "10.11.3.250",
  "podCidr": "10.244.0.0/16",
  "serviceCidr": "10.245.0.0/16",
  "dnsServiceIp": "10.245.0.10"
}
```

Wer `network` überschreibt, gibt das ganze Objekt an. `ilbIp` muss im Knoten-Subnetz liegen; Pod- und Service-Bereiche dürfen sich mit keinem VNet überschneiden.

## Skripte

| Skript | Parameter | Wirkung |
|---|---|---|
| `infra.ps1` | `login`, `whatif`, `deploy`, `start`, `stop`, `status` | Azure-Anmeldung mit MFA und Infrastruktur |
| `entra.ps1` | `-PortalHost` (Standard `portal.<zone>`), `-ServiceAccount` (Standard `system:serviceaccount:wandtafel:gateway`), `-Admins` (UPNs, Mailadressen oder Object-IDs) | Gruppe, App-Registrierung mit App-Rollen, Federated Credential, Service Principal, Zustimmung, Admin-Rolle für die ausführende Person und `-Admins` |
| `signup.ps1` | `-TenantId`, `-HostName` (Pflicht), `-PortalHost`, `-ServiceAccount` | App-Registrierung im externen Mandanten für die Registrierung, siehe [betrieb.md](betrieb.md#registrierung) |
| `deploy.ps1` | `-PortalHost`, `-AppHost` (Standard `portal.<zone>`, `app.<zone>`), `-AppDir` (Standard `app`), `-IdleMinutes` (30), `-MaxUsers` (8), `-SkipBuild`, `-NewCertificate` | Image bauen, Kubernetes-Objekte anwenden, TLS |
| `tunnel.ps1` | `-NoBrowser`, `-LocalPort` (443) | Tunnel zum Gateway und Edge-Fenster |
| `common.ps1` | – | wird von allen eingebunden: Umgebung laden, eigenes CLI-Profil, `Get-PlatformOutputs`, `Connect-PlatformCluster` |

## Ordner auf dem PC des Betriebs

| Ordner | Inhalt |
|---|---|
| `%LOCALAPPDATA%\wandtafel-ops\azcfg` | eigenes Azure-CLI-Profil der Skripte |
| `%LOCALAPPDATA%\wandtafel-ops\bin` | `kubectl.exe`, `kubelogin.exe` |
| `%LOCALAPPDATA%\wandtafel-ops\kubeconfig` | Zugang zum Cluster (Entra über die Azure CLI, ohne gespeicherte Geheimnisse) |
| `%LOCALAPPDATA%\wandtafel-ops\edge` | Edge-Profil von `tunnel.ps1` |
| `%LOCALAPPDATA%\wandtafel-build\ctx` | Build-Kontext des Images (wird jedes Mal neu erstellt) |
| `%LOCALAPPDATA%\wandtafel-build\tls\gateway-tls.dpapi` | TLS-Schlüssel und -Zertifikat, DPAPI-verschlüsselt. **Sichern**, sonst braucht ein neuer Cluster ein neues Zertifikat auf allen Clients |
| `%LOCALAPPDATA%\wandtafel-build\wandtafel-internal.cer` | öffentlicher Teil für die Clients |
| `%LOCALAPPDATA%\wandtafel-build\*.parameters.json` | erzeugte Parameterdateien der letzten Deployments |

## Umgebungsvariablen

### Lokaler Prototyp

| Variable | Standard | Bedeutung |
|---|---|---|
| `WT_MODE` | `local` | Rolle |
| `WT_DATA_DIR` | `%LOCALAPPDATA%\wandtafel-host` | Datenordner |
| `WT_APP_DIR` | `app` | Wandtafel, die ausgeliefert wird |
| `WT_PORT` / `WT_APP_PORT` | `8787` / `8788` | Ports von Portal und App |
| `GITHUB_CLIENT_ID` | – | Client-ID einer GitHub-OAuth-App mit Device Flow; schaltet «Mit GitHub anmelden» ein |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | Endpunkt von Anthropic |
| `WT_SPEECH_REGION`, `WT_SPEECH_KEY` | – | Speech mit Schlüssel (sonst `platform.json`) |

`platform.json` im Datenordner: `speechEndpoint` und `azureConfigDir` (ohne Schlüssel) oder `speechRegion` (mit Schlüssel aus `scripts/set-speech.js`).

### Gateway

`deploy.ps1` setzt diese Werte über `deploy/k8s/wandtafel.yaml`; Workload Identity ergänzt `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` und `AZURE_FEDERATED_TOKEN_FILE`.

| Variable | Standard | Bedeutung |
|---|---|---|
| `WT_PORTAL_HOST`, `WT_APP_HOST` | – | Hostnamen |
| `WT_APP_CLIENT_ID` | – | Client-ID der App-Registrierung |
| `WT_STORAGE_ACCOUNT`, `WT_BLOB_CONTAINER` | –, `wandtafel` | Profile |
| `WT_KEYVAULT_URI` | – | Schlüssel |
| `WT_SPEECH_ENDPOINT` | – | Stimmen; leer: aus |
| `WT_USER_IMAGE` | – | Image der Container |
| `WT_USER_NAMESPACE` | `wandtafel-users` | Namespace der Container |
| `WT_RUNTIME_CLASS` | `kata-vm-isolation` | RuntimeClass der Container |
| `WT_STORAGE_CLASS` | `managed-csi` | Storage-Klasse der Disks |
| `WT_IDLE_MINUTES` | `30` | Leerlauf bis zum Stopp |
| `WT_TLS_DIR` | `/tls` | `tls.crt`, `tls.key`; fehlen sie, läuft das Gateway mit HTTP |
| `WT_CACHE_DIR` | `/cache/tts` | Stimmen-Cache |
| `WT_APP_DIR` | `/app/wandtafel` | Dateien der Wandtafel im Image |
| `WT_VERSION` | – | Image-Tag, angezeigt in der Verwaltung |
| `WT_COST_SCOPES` | – | Ressourcengruppen für die Kosten (Komma-getrennt, `/subscriptions/<id>/resourceGroups/<name>`); leer: keine Kosten in der Verwaltung |
| `WT_BUDGET_AMOUNT` | – | Monatsbudget, angezeigt mit der Hochrechnung |
| `WT_SHARED_AI` | aus | `1`: KI der Plattform auf Kosten des Betriebs; Schlüssel im Key Vault (`wt-platform-anthropic`), siehe [betrieb.md](betrieb.md#ki-der-plattform) |
| `WT_SHARED_AI_DAY_LIMIT`, `WT_SHARED_AI_MONTH_LIMIT` | – | US-Dollar je Person und Tag, für alle je Monat (UTC); Pflicht, wenn eingeschaltet |
| `WT_SHARED_AI_QUICK`, `…_DEFAULT`, `…_COMPLEX` | `claude-haiku-5-5`, `claude-sonnet-5-6`, `claude-opus-5-6` | Modelle; nur solche mit bekanntem Preis (`PRICES` in `lib/gateway/shared-ai.js`), sonst startet das Gateway nicht. `deploy.ps1` setzt sie nicht: bei Bedarf in `deploy/k8s/wandtafel.yaml` ergänzen |
| `WT_SIGNUP_TENANT_ID`, `WT_SIGNUP_HOST`, `WT_SIGNUP_CLIENT_ID` | aus | externer Mandant für selbst erstellte Konten; leer: keine Registrierung |
| `WT_ADMIN_ROLE` | `Wandtafel.Admin` | App-Rolle, die die Verwaltung öffnet |
| `PORT` | `8443` | Port |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | für die Prüfung beim Verbinden und die KI-Aufrufe |

### Container je Person

Setzt das Gateway beim Anlegen des Pods.

| Variable | Bedeutung |
|---|---|
| `WT_MODE=user` | Rolle |
| `WT_USER_ID` | Kennung der Person |
| `WT_POD_TOKEN` | Token, das jede Anfrage des Gateways tragen muss |
| `WT_DATA_DIR` | `/data` (eigene Disk) |
| `WT_RUNTIME_DIR` | `/tmp/wt` (Copilot-Laufzeit) |
| `PORT` | `8080` |
| `ANTHROPIC_BASE_URL` | optional |
