# Betrieb

Alle Befehle laufen im Repository-Ordner in PowerShell 7. Für `kubectl` zuerst einmal je Sitzung:

```powershell
. .\deploy\common.ps1
Connect-PlatformCluster (Get-PlatformOutputs)     # setzt KUBECONFIG und PATH (kubectl, kubelogin)
```

Läuft ein Azure-Befehl mit einer MFA- oder Claims-Meldung ab, neu anmelden: `.\deploy\infra.ps1 login`.

## Starten, stoppen, Zustand

```powershell
.\deploy\infra.ps1 status     # Power State, Provisioning, Version, Knoten
.\deploy\infra.ps1 stop       # Knoten aus: keine VM-Kosten; Disks und Daten bleiben
.\deploy\infra.ps1 start      # etwa 5–10 Minuten, danach ist alles wie vorher
```

Nach dem Start sind alle Personen abgemeldet (Sitzungen liegen im Speicher des Gateways). Container, die nicht mehr laufen, starten beim nächsten Aufruf neu.

## Zugang

### Von einer Client-VM

Auf einer VM im Client-Netz (zum Beispiel über Bastion) `https://portal.<zone>/` öffnen. Voraussetzungen: Das Zertifikat ist importiert ([azure-deployment.md](azure-deployment.md#9-zertifikat-auf-den-clients-vertrauen)), und das Client-VNet ist mit der privaten Zone verknüpft und in `clients` eingetragen.

### Zugang vom PC (ohne Client-VM)

```powershell
.\deploy\tunnel.ps1
```

- Öffnet einen `kubectl port-forward` vom lokalen Port 443 zum Gateway. Der Tunnel läuft im Fenster und endet mit Strg+C.
- Öffnet ein eigenes Edge-Fenster mit eigenem Profil (`%LOCALAPPDATA%\wandtafel-ops\edge`). Es leitet `portal.<zone>` und `app.<zone>` auf `127.0.0.1` und vertraut nur dem Zertifikat des Gateways (SPKI-Hash). Hosts-Datei und Zertifikatsspeicher bleiben unberührt; Administratorrechte braucht es nicht.
- Port 443 ist nötig, weil die Redirect-URI der Anmeldung `https://portal.<zone>/auth/callback` lautet.
- Der Weg führt über die Kubernetes-API, nicht über die Hub-Firewall. Er prüft die App, nicht den Netzweg der Clients.
- Nach `deploy.ps1` (neuer Gateway-Pod) den Tunnel neu starten.
- Anmelden mit einem Konto aus der Gruppe «Wandtafel Pilot». Bietet Edge ein anderes Konto an: «Anderes Konto verwenden».

## Personen freischalten

Mit einem Konto aus dem Mandanten der Plattform können sich nur Mitglieder der Gruppe «Wandtafel Pilot» anmelden (Zuweisung erforderlich). Selbst erstellte Konten: siehe [Registrierung](#registrierung).

```powershell
# Mitglied des Tenants
$user = az ad user show --id person@example.org --query id -o tsv
az ad group member add --group "Wandtafel Pilot" --member-id $user

# Gast einladen (bekommt eine Einladung per Mail), dann aufnehmen
$body = @{ invitedUserEmailAddress = 'person@example.org'; inviteRedirectUrl = 'https://myapps.microsoft.com'; sendInvitationMessage = $true } | ConvertTo-Json -Compress
$f = New-TemporaryFile; Set-Content $f $body
$guest = az rest --method post --url https://graph.microsoft.com/v1.0/invitations --body "@$f" --query invitedUser.id -o tsv; Remove-Item $f
az ad group member add --group "Wandtafel Pilot" --member-id $guest
```

Entfernen: `az ad group member remove --group "Wandtafel Pilot" --member-id <id>`. Eine laufende Sitzung gilt bis zu 12 Stunden weiter; sofort beenden: Gateway neu starten (`kubectl -n wandtafel rollout restart deploy/gateway`, betrifft alle).

**Erster Besuch einer Person:** Nach der Anmeldung zeigt das Portal «Deine Wandtafel ist noch nicht eingerichtet» und führt durch zwei Schritte: KI-Anbieter verbinden, Modelle wählen. Danach steht dort «Alles bereit für den ersten Start»; «Umgebung anlegen und öffnen» startet die eigene Umgebung (beim ersten Mal etwa 20 Sekunden). Bei späteren Besuchen zeigt das Portal, ob die Umgebung ruht oder läuft.

## Registrierung

Neue Personen können ihr Konto selbst erstellen. Zugang bekommen sie erst, wenn ein Admin sie freigibt. Vorher startet kein Container, und weder die KI der Plattform noch ein eigener Schlüssel lässt sich verwenden. Standard: aus.

**Einmal einrichten**

1. Im [Entra Admin Center](https://entra.microsoft.com) einen **externen Mandanten** (External) anlegen. Er ist vom Mandanten der Plattform getrennt.
2. App-Registrierung anlegen lassen: `.\deploy\signup.ps1 -TenantId <id> -HostName <name>.ciamlogin.com`
3. Im externen Mandanten unter «External Identities › User flows» einen Ablauf «Sign up and sign in» erstellen ([Anleitung von Microsoft](https://learn.microsoft.com/en-us/entra/external-id/customers/how-to-user-flow-sign-up-sign-in-customers)): E-Mail mit Passwort oder Einmalcode, dazu das Attribut «Display Name». Danach die App «Wandtafel Registrierung» [dem Ablauf hinzufügen](https://learn.microsoft.com/en-us/entra/external-id/customers/how-to-user-flow-add-application).
4. `.\deploy\infra.ps1 deploy` (die Firewall lässt neu genau diesen Host zu, `<name>.ciamlogin.com`; auch dann ausführen, wenn er sich ändert).
5. In `deploy/environment.json` `signUp.enabled` auf `true` setzen und `.\deploy\deploy.ps1` ausführen.
6. **Mit einer Testperson prüfen:** im Portal «Konto erstellen», registrieren, danach als Admin unter «Anfragen» nachsehen. Fehlt die E-Mail-Adresse, in der Unternehmensanwendung «Wandtafel Registrierung» unter «Single sign-on › Attributes & Claims» den Anspruch `email` mit der Quelle `user.mail` ergänzen.

«Konto erstellen» bittet Microsoft, direkt die Registrierung zu zeigen (`prompt=create`). Das ist im externen Mandanten nicht zugesichert: Erscheint die Anmeldung, führt dort «No account? Create one» weiter.

Personen ausserhalb des privaten Netzes erreichen das Portal erst mit einem öffentlichen Zugang ([azure-deployment.md](azure-deployment.md#später-öffentlich-machen)).

**Freigeben, ablehnen, sperren:** Portal › «Verwaltung» › «Anfragen». Die Zahl neben «Verwaltung» zeigt offene Anfragen; eine Mail verschickt die Plattform nicht. «Zugang sperren» bei einer Person beendet ihre laufende Wandtafel sofort, die Daten bleiben. «Doch freigeben» macht es rückgängig. Die Liste ändert sich nicht von selbst, solange sie Personen zeigt: Neues meldet «Die Liste hat sich geändert». Hat inzwischen ein anderer Admin entschieden, gilt dessen Entscheid, und das Portal sagt es.

**Admins** melden sich immer über «Team: mit Microsoft anmelden» an. Selbst erstellte Konten können nie Admin werden.

**Konto löschen:** «Konto löschen» im Portal entfernt alles auf der Plattform. War die Person gesperrt, bleibt nur ihre Kennung mit dem Entscheid (ohne Namen, E-Mail und Daten), damit eine neue Anmeldung die Sperre nicht aufhebt; sie erscheint dann wieder unter «Abgelehnt oder gesperrt». Die Anmeldung mit E-Mail liegt im externen Mandanten und wird dort gelöscht (Benutzer).

## Verwaltung (Admin-Ansicht)

Personen mit der App-Rolle `Wandtafel.Admin` sehen im Portal oben den Bereich «Verwaltung»: Warnungen, Personen, Auslastung, Kosten und den Zustand des Gateways (siehe [architektur.md](architektur.md#portal)). Die Ansicht aktualisiert sich alle 30 Sekunden; «Aktualisieren» holt auch die Kosten neu.

Die Rolle bekommt, wer `entra.ps1` ausführt. Weitere Personen:

```powershell
.\deploy\entra.ps1 -Admins person@example.org, zweite@example.org
```

`-Admins` nimmt Object-IDs, Benutzerprinzipalnamen und Mailadressen; eingeladene Gäste findet das Skript über die Adresse, mit der sie eingeladen wurden.

Oder im Entra Admin Center unter «Unternehmensanwendungen › Wandtafel Platform (pilot) › Benutzer und Gruppen» eine Person oder Gruppe der Rolle «Wandtafel Admin» zuweisen. Die Rolle gilt ab der nächsten Anmeldung; die Person meldet sich also einmal ab und wieder an. Ändern lässt sich in der Verwaltung nur der Zugang von Personen ([Registrierung](#registrierung)).

| Anzeige | Woher |
|---|---|
| Kosten | Azure Cost Management, Ressourcengruppen `wandtafel` und `wandtafel-aks-nodes`, bis zu 24 Stunden verzögert. Eine neue Umgebung zeigt am ersten Tag «noch keine Daten». |
| Laufzeit und KI-Aufrufe | vom Gateway gezählt, alle 5 Minuten im Profil gespeichert |
| CPU, Arbeitsspeicher | metrics-server des Clusters |
| Speicher je Person | vom Container der Person (nur wenn er läuft) |
| Kostenanteil je Person | Schätzung: Monatskosten nach Laufzeit der Umgebungen verteilt |

## Logs und Prüfungen

```powershell
kubectl -n wandtafel logs deploy/gateway --since=1h            # Anmeldungen, Anbieter, Container-Start und -Stopp, Fehler
kubectl -n wandtafel-users get pods,pvc -o wide                 # laufende Container und Disks
kubectl -n wandtafel-users logs wt-u-<id>                       # Container einer Person
kubectl -n wandtafel-users get events --sort-by=.lastTimestamp  # Start, Disk, Image
kubectl -n wandtafel-users describe quota user-containers       # belegte Plätze
```

Das Gateway protokolliert nur die Kennung der Person (`user <id> signed in`), keine Mailadressen und keine Inhalte.

**Kennung einer Person** aus ihrer Object-ID ermitteln:

```powershell
$tid = $Platform.Tenant; $oid = az ad user show --id person@example.org --query id -o tsv
(-join ([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes("${tid}:${oid}")) | ForEach-Object { $_.ToString('x2') })).Substring(0, 32)
```

**Selbsttest** aus dem Gateway heraus (Entra, Key Vault, Blob, Speech, Container mit Disk):

```powershell
Get-Content -Raw deploy\checks\selftest.mjs | kubectl -n wandtafel exec -i deploy/gateway -- node --input-type=module -
```

**Firewall-Log** (Log-Analytics-Arbeitsbereich der Hub-Firewall, Diagnose im Modus «AzureDiagnostics»). Zeigt erlaubte und blockierte Ziele aus dem Spoke:

```kusto
AzureDiagnostics
| where TimeGenerated > ago(1h) and Category in ("AzureFirewallApplicationRule", "AzureFirewallNetworkRule")
| extend src = extract(@"from ([0-9.]+):", 1, msg_s), tgt = extract(@" to ([^:\s]+):", 1, msg_s), act = extract(@"Action: (\w+)", 1, msg_s)
| where src startswith "10.11."
| summarize n = count(), lastSeen = max(TimeGenerated) by act, tgt
| order by act asc, n desc
```

Bei ressourcenspezifischen Tabellen entsprechend `AZFWApplicationRule` und `AZFWNetworkRule` abfragen.

**Audit-Log des Clusters:** Log Analytics `wt-law`, Kategorie `kube-audit-admin` (30 Tage).

## Container und Daten einer Person

| Aufgabe | Vorgehen |
|---|---|
| Container stoppen (Daten bleiben) | `kubectl -n wandtafel-users delete pod wt-u-<id>` |
| alle Container stoppen | `kubectl -n wandtafel-users delete pod -l app=wt-user` |
| alle Daten löschen | die Person selbst: Portal › «Meine Daten löschen» |
| alle Daten löschen (Betrieb) | Pod und PVC `wt-u-<id>-data` löschen, Blob `wandtafel/users/<id>.json` löschen, Key-Vault-Geheimnisse `wt-<id>-*` löschen und bereinigen |

## Zertifikat erneuern

Das selbstsignierte Zertifikat gilt 2 Jahre. Erneuern:

```powershell
.\deploy\deploy.ps1 -SkipBuild -NewCertificate
```

Danach den neuen `wandtafel-internal.cer` auf allen Clients importieren. Das Ablaufdatum zeigt:

```powershell
. .\deploy\common.ps1; ([Security.Cryptography.X509Certificates.X509Certificate2]::new("$BuildDir\wandtafel-internal.cer")).NotAfter
```

## Kosten

- Der grösste Posten ist der Knoten (`Standard_D4s_v5`), solange der Cluster läuft. Gestoppt fallen nur Disks, Registry (Basic), Storage, Key Vault, Log Analytics und Speech nach Verbrauch an. AKS selbst ist im Free-Tier.
- Den Cluster stoppen, wenn er nicht gebraucht wird: `.\deploy\infra.ps1 stop`.
- Budget `wt-monthly-budget` (Standard 100 in der Währung der Subscription) für beide Ressourcengruppen. Es benachrichtigt die Owner bei 80 % der tatsächlichen und 100 % der prognostizierten Kosten.
- KI-Aufrufe bezahlt jede Person über ihren eigenen Anbieter, oder der Betrieb, wenn die KI der Plattform eingeschaltet ist (nächster Abschnitt). Diese Kosten stehen bei Anthropic, nicht in Azure.
- Die laufenden Kosten, die Hochrechnung und das Budget zeigt die Verwaltung im Portal.

## KI der Plattform

Der Betrieb stellt seinen Anthropic-Schlüssel allen zur Verfügung, ohne dass ihn jemand sieht. Eigene Schlüssel bleiben möglich und haben Vorrang. Standard: aus.

**Einrichten**

1. In der Anthropic Console einen eigenen Workspace nur für die Wandtafel anlegen, dort ein **Monatslimit** setzen und einen API-Schlüssel erstellen. Ein Claude-Abo (Pro, Max) darf nicht für andere verwendet werden.
2. `.\deploy\ai-key.ps1` ausführen und den Schlüssel verdeckt eingeben. Nie in eine Datei, einen Chat oder ein Issue schreiben. Nötig ist *Contributor* oder *Owner* auf der Ressourcengruppe der Plattform.
3. In `deploy/environment.json` `sharedAi` setzen: `enabled: true`, `dayLimitUsd` (je Person und Tag), `monthLimitUsd` (für alle). Das Monatslimit tiefer als das Limit bei Anthropic wählen.
4. `.\deploy\deploy.ps1`. Die Verwaltung zeigt danach Verbrauch und Limits.

**Verbrauch:** Das Gateway rechnet mit den Preisen in `lib/gateway/shared-ai.js`, abgebrochene Aufrufe schätzt es. Verbindlich ist die Abrechnung bei Anthropic. Ändern sich Preise oder Modelle, die Tabelle anpassen.

**Schlüssel wechseln**, etwa alle 90 Tage: neuen Schlüssel erstellen, `ai-key.ps1`, 5 Minuten warten, alten Schlüssel in der Console löschen.

**Notfall, Verdacht auf Diebstahl oder Missbrauch:** zuerst den Schlüssel in der Anthropic Console löschen. Das wirkt unabhängig von der Plattform. Danach einen neuen erstellen, `ai-key.ps1` ausführen und den Verbrauch in der Console prüfen.

## Fehlerbehebung

| Zeichen | Ursache | Abhilfe |
|---|---|---|
| Nach der Anmeldung «ERR_TOO_MANY_REDIRECTS» | Gateway-Version vor Commit `32ce9a1`: Der Callback leitete per 302 weiter, und das `SameSite=Strict`-Cookie fehlte in der Redirect-Kette von Entra | aktuelle Version ausrollen (`deploy.ps1`), Cookies der Seite löschen |
| «Die Anmeldung hat nicht geklappt» mit `AADSTS50105` | Person nicht in «Wandtafel Pilot» | in die Gruppe aufnehmen |
| … mit `AADSTS50011` | Redirect-URI passt nicht zum Hostnamen | `entra.ps1 -PortalHost <host>` |
| … mit `AADSTS700211` / `AADSTS70021` | Federated Credential zeigt auf einen alten Cluster-Aussteller | `entra.ps1` |
| «The sign-in expired or was started in another window» | Anmeldung älter als 10 Minuten, in einem anderen Fenster begonnen, oder Gateway dazwischen neu gestartet | neu anmelden |
| Azure CLI verlangt MFA oder meldet eine Claims-Challenge | Tenant verlangt MFA für ändernde Aufrufe | `.\deploy\infra.ps1 login` |
| `kubectl`: «executable kubelogin not found» | `kubelogin` nicht im PATH | `. .\deploy\common.ps1` und `Connect-PlatformCluster` verwenden |
| Container bleibt «wird vorbereitet», Events zeigen `ErrImagePull` | Firewall blockiert den Blob-Host der Registry (er kann sich ändern) | `.\deploy\infra.ps1 deploy` ermittelt den Host neu; im Firewall-Log nach `Deny` suchen |
| «All places on the platform are in use right now» | 8 Container laufen (Quota, höchstens 8 Disks je Knoten) | warten, Container im Leerlauf stoppen, `-MaxUsers`/Knoten anpassen |
| Natürliche Stimmen fehlen, `/api/tts` antwortet 503 | Speech-Endpunkt fehlt oder Rolle fehlt | `WT_SPEECH_ENDPOINT` und Rolle *Cognitive Services Speech User* für `wt-gateway-id` prüfen |
| Anbieter verbinden schlägt fehl mit «Use a fine-grained token» | falsches Token-Format | Fine-grained Token mit «Copilot Requests» erstellen ([lokaler-prototyp.md](lokaler-prototyp.md#anbieter-verbinden)) |
| `tunnel.ps1`: «Local port 443 is in use» | ein anderer Tunnel oder Dienst belegt den Port | anderen Tunnel beenden (`Get-NetTCPConnection -LocalPort 443`) |
| Seite lädt nicht mehr über den Tunnel | Gateway-Pod ersetzt (Deployment, Neustart) | `tunnel.ps1` neu starten |
| Alle Personen plötzlich abgemeldet | Gateway neu gestartet (Deployment, Knoten-Update, Cluster-Start) | neu anmelden; Daten bleiben |
| Bastion im Hub «Failed», Client-VM nicht erreichbar | Problem des Hubs, nicht der Plattform | Bastion-Konfiguration unverändert erneut anwenden (setzt den Zustand meist in 10–15 Minuten zurück), sonst neu anlegen; bis dahin `tunnel.ps1` |
| Bereich «Verwaltung» fehlt | Rolle `Wandtafel.Admin` fehlt oder Sitzung älter als die Zuweisung | Rolle zuweisen (`entra.ps1 -Admins …`), abmelden und neu anmelden |
| «Der Link war abgelaufen» beim Öffnen der Wandtafel | Der Startlink gilt 60 Sekunden, einmal, und nur, wenn das Portal ihn öffnet; ein weitergegebener oder gespeicherter Link funktioniert absichtlich nicht | im Portal «Wandtafel öffnen» |
| `entra.ps1` bricht mit «Several … are named» oder «belongs to someone else» ab | Im Tenant gibt es eine gleichnamige App oder Gruppe | die fremde entfernen lassen oder die richtigen IDs in `deploy/environment.json` unter `entra` eintragen |
| Lokaler Prototyp zeigt nur «Öffne das Portal mit dem Link …» | Portal ohne den Schlüssel aus dem Konsolenfenster geöffnet | den Link aus der Ausgabe von `npm start` öffnen |
| Verwaltung: «Keine Berechtigung … Cost Management Reader» | Rolle für `wt-gateway-id` fehlt auf einer Ressourcengruppe | `.\deploy\infra.ps1 deploy` |
| Verwaltung: «Cost Management ist gerade ausgelastet» | Cost Management drosselt Abfragen (HTTP 429) | später erneut; das Gateway fragt höchstens einmal pro Stunde ab |
| Verwaltung: Speicher je Person fehlt | Container läuft nicht, oder er läuft noch mit einem Image vor der Verwaltung | nach dem nächsten Start des Containers sichtbar |
| Container startet nicht, Events zeigen «denied request: User pods …» | Die Admission-Regel lehnt einen Pod ab, der nicht dem Muster des Gateways entspricht (zum Beispiel nach einer Änderung an `lib/gateway/kube.js` oder an der Registry) | Regel in `deploy/k8s/wandtafel.yaml` (`wandtafel-user-pods`) und Pod-Muster angleichen, `deploy.ps1` |
| Client-VM erreicht das Portal nicht mehr, Firewall-Log zeigt «Allow» | NSG des Knoten-Subnetzes: Adressbereich der Clients fehlt in `clients.prefixes` | `deploy/environment.json` ergänzen, `infra.ps1 deploy` |
| Gelöschter Schlüssel lässt sich nicht neu speichern (Key Vault 409) | Geheimnis im Soft Delete | erledigt das Gateway selbst (Wiederherstellen, dann überschreiben) |
| `deploy.ps1` bleibt bei «Waiting for an agent...» stehen | Der Build-Dienst der Registry (ACR Tasks) nimmt den Auftrag nicht an; `az acr task cancel-run` hilft dann oft auch nicht | Lauf mit Strg+C beenden. Der Build-Kontext liegt schon in `%LOCALAPPDATA%\wandtafel-build\ctx`. Mit Docker Desktop lokal bauen und pushen: `az acr login -n <registry>`, `docker build --platform linux/amd64 -t <registry>.azurecr.io/wandtafel-host:<tag> <ctx>`, `docker push …` (Tag aus der Ausgabe von `deploy.ps1`), danach `.\deploy\deploy.ps1 -SkipBuild` |
