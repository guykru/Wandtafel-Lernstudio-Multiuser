# Sicherheit

Die Plattform nimmt Schlüssel für KI-Anbieter entgegen und führt Inhalte aus, die eine KI erzeugt hat. Fremd und damit nie vertrauenswürdig sind: Antworten der KI, Daten in der Datenbank einer Person, hochgeladene Bilder, und jede Anfrage aus dem Browser. Die Wandtafel prüft ihre Daten selbst (siehe `docs/Sicherheit.md` im Fork). Die Plattform sorgt dafür, dass eine Person nur ihre eigenen Daten erreicht und dass kein Schlüssel den Server verlässt, ausser zum Anbieter.

## Schichten

| Schicht | Massnahmen |
|---|---|
| Zugang | Nur Entra ID; Zuweisung erforderlich (Gruppe «Wandtafel Pilot»); Admin-Zustimmung nur für `openid profile email`; optional selbst erstellte Konten aus einem eigenen externen Mandanten, erst nach Freigabe durch einen Admin |
| Netz | Nur intern erreichbar (interner Load Balancer, private DNS-Zone); kein öffentlicher Ausgang ausser über die Hub-Firewall mit FQDN-Liste; NSGs mit Deny-Regel: an die Knoten nur Clients (Port 443), Cluster-interner Verkehr (Knoten, Pods, API-Server-Subnetz) und die Proben des Load Balancers, an die Private Endpoints nur HTTPS aus dem Cluster (`privateEndpointNetworkPolicies` an); Key Vault und Storage nur über Private Endpoints, öffentlicher Zugang aus |
| Cluster | Entra-Anmeldung mit Azure RBAC, lokale Konten aus; Audit-Log (`kube-audit-admin`); Pod Security Standard `restricted` in beiden Namespaces; NetworkPolicies (Cilium); ValidatingAdmissionPolicies für `wandtafel-users`: Pods nur als Kata-VM, mit dem Image der eigenen Registry im Modus `user`, ohne Service-Account-Token, mit genau einem Container und nur der eigenen Disk; Disks nur `managed-csi`, höchstens 8 GiB, mit dem Namen `wt-u-<id>-data` |
| Container je Person | eigene VM (Kata), eigene Disk, Nutzer 10001, Root-Dateisystem nur lesbar, alle Capabilities entfernt, Seccomp `RuntimeDefault`, kein Service-Account-Token, CPU-, Speicher- und Disk-Grenzen; nur vom Gateway erreichbar, nie zu privaten Adressen oder zum Metadatendienst |
| Gateway | Rechte im Cluster nur für Pods und PVCs in `wandtafel-users` (kein `exec`, keine Secrets) sowie lesend für Quota, Knoten und Messwerte (kein Node-Proxy); Azure-Zugriff über Workload Identity mit genau vier Rollen |
| Anwendung | getrennte Hostnamen, strenge Cookies, CSRF-Schutz, Host-Prüfung, strenge CSP, Einmal-Tickets, Grenzen je Person |
| Verwaltung | nur mit App-Rolle `Wandtafel.Admin` (aus dem ID-Token, an die Portal-Sitzung gebunden); ändert nur den Zugang von Personen; enthält keine Schlüssel und keine Container-Tokens |

## Geheimnisse

- **Keine Geheimnisse im Cluster oder im Repository.** Das Gateway meldet sich bei Entra mit seinem Service-Account-Token an (Federated Credential), sowohl für die Anmeldung der Personen als auch für Key Vault, Blob und Speech. Speech läuft ohne Schlüssel (`disableLocalAuth`), Storage ohne Shared Key.
- **KI-Schlüssel je Person** liegen im Key Vault (`wt-<id>-<anbieter>`). Nur das Gateway liest sie und hält sie rund 5 Minuten im Speicher.
- **KI-Aufrufe an Anthropic und Foundry macht das Gateway selbst.** Der Container der Person bekommt diese Schlüssel nie. Ausnahme GitHub Copilot: Dessen Laufzeit ist ein eigener Prozess und läuft im Container; das Gateway hängt das Token der Person nur an ihre KI-Aufrufe (`/api/sample`) an, gespeichert wird es dort nicht.
- **Schlüssel des Betriebs** (KI der Plattform, `wt-platform-anthropic`): Nur das Gateway liest ihn, er geht nur an Anthropic. Keine Antwort der Plattform enthält ihn, auch nicht in der Verwaltung, und es gibt keine Funktion zum Anzeigen. Fehlermeldungen von Anthropic zu diesem Schlüssel stehen nur im Log (geschwärzt), nie beim Nutzer. Wer in Azure Leserechte auf den Key Vault oder Adminrechte am Cluster hat, könnte ihn auslesen: diese Rechte eng halten.
- **Kein stiller Wechsel der Kosten:** Ein eigener Schlüssel hat Vorrang. Lehnt der Anbieter ihn ab, meldet die Plattform das und nimmt nicht den Schlüssel des Betriebs. Zurück zur KI der Plattform geht es nur, wenn die Person es wählt oder ihren Schlüssel löscht.
- **Ausgabenschutz:** Tageslimit je Person und Monatslimit für alle. Jeder Aufruf reserviert vorher seine Höchstkosten; ist der Verbrauch nicht lesbar oder nicht speicherbar, gibt es keinen Aufruf. Das Löschen des Kontos setzt das Limit nicht zurück. Ein Limit kann um einen laufenden Aufruf überschritten werden; die harte Grenze ist das Monatslimit des Workspace bei Anthropic.
- Der **Browser sieht nie einen Schlüssel.** Das Portal zeigt nur, ob ein Anbieter verbunden ist.
- Schlüssel in Fehlermeldungen und Logs ersetzt der Broker durch `[redacted]`: die Formate der Anbieter (`sk-ant-…`, `sk-…`, `gh?_…`, `github_pat_…`), Bearer-Tokens, Schlüssel-Header (`api-key`, `x-api-key`, `authorization`) und schlüsselähnliche Zeichenketten (32 Hex-Zeichen, 84 Zeichen).
- **Keine Weiterleitungen mit Schlüssel:** Aufrufe an Anthropic und Foundry folgen keinem Redirect (`redirect: "error"`), sonst ginge der Schlüssel an den Host, auf den der Redirect zeigt. Der Folgelink von Cost Management wird nur zu `management.azure.com` verfolgt.
- Jeder Container hat ein eigenes Zufalls-Token (32 Byte). Ohne dieses Token antwortet er mit 403; der Vergleich ist zeitkonstant.
- Lokal verschlüsselt DPAPI jeden Schlüssel für das Windows-Konto (`secrets.json`).
- TLS-Schlüssel und Zertifikat des Gateways liegen nur DPAPI-verschlüsselt auf dem PC des Betriebs und als Kubernetes-Secret `gateway-tls`.

## Anmeldung

- Authorization Code Flow mit PKCE (`S256`), `state` an den Browser gebunden (Cookie `wt_auth`, nur Pfad `/auth`, 10 Minuten, einmal verwendbar), `nonce` im ID-Token.
- Geprüft werden Aussteller, Zielgruppe, Tenant, Ablauf, Nonce und das Vorhandensein der Object-ID. Die Signatur wird nicht geprüft, weil das Token direkt über TLS vom Token-Endpunkt kommt und sich das Gateway dort selbst ausweist (OIDC Core 3.1.3.7).
- `returnTo` nimmt nur Pfade auf dem Portal selbst an: Werte mit `\` oder Steuerzeichen (Browser lesen `\` als `/` und entfernen Tabulatoren) und alles, was auf einen anderen Host zeigt, werden zu `/`.
- Die App bekommt ihre Sitzung über ein Ticket, das einmal und nur 60 Sekunden gilt. Es gilt nur, wenn das Portal den Link öffnet (`Sec-Fetch-Site: same-site`, `Sec-Fetch-Mode: navigate`); ein weitergegebener, getippter oder gespeicherter Link öffnet keine Sitzung. So kann niemand eine andere Person in seine eigene Wandtafel schicken. Das Portal-Cookie öffnet die App-API nicht.
- Sitzungen gelten 12 Stunden. «Abmelden» beendet alle Sitzungen der Person, auch in der App.
- Die Admin-Rolle wird beim Anmelden aus dem Claim `roles` gelesen und gilt für diese Portal-Sitzung. Eine App-Sitzung öffnet die Verwaltung nie, und der App-Host kennt ihre Pfade nicht.

### Selbst erstellte Konten

- Sie liegen in einem eigenen Mandanten (Entra External ID). Aussteller, Zielgruppe und Tenant werden für jeden Mandanten getrennt geprüft; eine Anmeldung, die in einem beginnt, lässt sich nicht im anderen abschliessen. Rollen aus dem externen Mandanten zählen nie.
- Ein neues Konto hat den Zustand `pending`. Das Gateway prüft den Zustand bei jeder Anfrage an Portal und App, nicht nur beim Anmelden. Ohne Freigabe gibt es nur die Anfrage selbst, Abmelden und das Löschen des Kontos.
- Ablehnen oder Sperren beendet App-Sitzungen, offene Tickets und den Container sofort. Ein KI-Aufruf, der schon läuft, kann noch zu Ende gehen.
- Den Zustand ändert nur die Verwaltung; ein gleichzeitiges Speichern im Portal überschreibt ihn nicht. Zwei Admins überschreiben sich nicht: Jeder Entscheid nennt den Zustand, den die Person vor dem Bildschirm sah; hat er sich geändert, lehnt das Gateway ab. Wer sein Konto löscht und sich neu anmeldet, stellt eine neue Anfrage; war der Zugang gesperrt, bleibt er gesperrt (dafür bleibt die Kennung mit dem Entscheid gespeichert, ohne Namen, E-Mail und Daten).
- Angefangene Anmeldungen sind begrenzt (10 000 im Speicher, die ältesten fallen weg): Massenhaftes Aufrufen füllt den Speicher nicht, kann aber andere Anmeldungen abbrechen. Dagegen hilft die Ratenbegrenzung der WAF.
- Name und Nachricht einer Anfrage kommen von fremden Personen: höchstens 200 und 500 Zeichen, angezeigt nur als Text. Vor der Freigabe auf die E-Mail-Adresse schauen, nicht auf den Namen.

## Web

- **Getrennte Hostnamen** für Portal und App, also getrennte Cookies. Ein Fehler in der Wandtafel erreicht das Portal nicht.
- **Cookies:** `HttpOnly`, `Secure`, `SameSite=Strict` (`wt_portal`, `wt_app`). Nur `wt_auth` ist `Lax`, weil es die Rückkehr von Entra überstehen muss.
- **Host-Prüfung:** Jede Anfrage muss den erwarteten `Host` tragen (Schutz gegen DNS-Rebinding); sonst 421.
- **CSRF:** Ändernde Aufrufe brauchen den Header `x-wt: 1` (erzwingt einen CORS-Preflight, der nie beantwortet wird) und, falls vorhanden, ein passendes `Origin`. Lesende Aufrufe werden abgelehnt, wenn `Sec-Fetch-Site` «cross-site» oder «same-site» meldet.
- **CSP der Wandtafel:** `default-src 'none'`; Skripte nur vom eigenen Host plus Hashes der Inline-Skripte; `connect-src 'self'`; `font-src 'self'` (die Schrift liegt in `app/vendor`); `frame-ancestors 'none'`, `base-uri 'none'`, `form-action 'none'`, `object-src 'none'`. Portal und Statusseiten haben eigene strenge Richtlinien.
- **Weitere Header:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy` und `Cross-Origin-Resource-Policy: same-origin`, `X-Frame-Options: DENY`.
- **Bilder:** Nur PNG, JPEG, WebP und GIF; die Art wird am Dateianfang erkannt, nicht am angegebenen Typ. Ausgeliefert mit `Content-Security-Policy: default-src 'none'; sandbox`.
- **Antworten der Container:** Das Gateway übernimmt nur einfache Header (`content-type`, `content-length`, `cache-control`, `etag`, `last-modified`, `retry-after`) und setzt immer seine eigenen Sicherheits-Header und `Content-Security-Policy: default-src 'none'; sandbox`. Ein manipulierter Container kann so weder Cookies setzen noch umleiten noch eine Seite ausliefern.
- **KI-Aufrufe** fragen Kubernetes jedes Mal nach der aktuellen Adresse des Containers, statt dem 15-Sekunden-Zwischenspeicher zu trauen: Der Schlüssel geht nie an eine inzwischen neu vergebene Adresse.
- **Statische Dateien:** nur eine Liste aus `app/` (`index.html`, `styles.css`, `src/*.js`, `vendor/**`).
- **Foundry-Endpunkte** müssen auf `*.openai.azure.com`, `*.services.ai.azure.com` oder `*.cognitiveservices.azure.com` zeigen. So kann niemand das Gateway Schlüssel an beliebige Hosts schicken lassen.
- **Grenzen je Person:** höchstens 4 gleichzeitige KI-Aufrufe, Prompt höchstens 256 KiB, höchstens 8 Bilder je Aufruf.

## Daten

- Die Datenbank kennt nur die Kennung, die der Server aus der Anmeldung ableitet. Der Browser wählt nie die Partition.
- «Meine Daten löschen» löscht Container, Disk, Profil, alle Schlüssel und alle Sitzungen der Person. Schreibvorgänge auf das Profil laufen je Person nacheinander; ein gleichzeitiges Schreiben der Nutzungszahlen kann ein gelöschtes Profil nicht wieder anlegen.
- Logs enthalten Kennungen, keine Namen, Mailadressen, Prompts oder Antworten.

## Betrieb

- Die Skripte finden App-Registrierung und Gruppe über ihre IDs (`deploy/environment.json`, `entra`). Beim ersten Lauf sucht `entra.ps1` nach dem genauen Namen, verlangt genau einen Treffer, der niemand anderem gehört, und speichert die IDs. Eine gleichnamige App, die jemand anders im Tenant anlegt, wird so nie verwendet.
- Der lokale Prototyp öffnet das Portal nur mit dem Link aus dem Konsolenfenster (Schlüssel im Parameter `k`). Andere Konten und Programme auf dem PC erreichen zwar `127.0.0.1`, bekommen aber kein Cookie.

## Bekannte Grenzen

| Punkt | Bewertung |
|---|---|
| Selbstsigniertes Zertifikat | genügt im privaten Pilot; für einen öffentlichen Zugang ein vertrauenswürdiges Zertifikat oder TLS am Frontend |
| Sitzungen im Speicher eines einzelnen Gateways | Neustart meldet alle ab; für mehrere Gateways bräuchte es einen gemeinsamen Speicher |
| Entfernen aus der Gruppe wirkt erst beim nächsten Anmelden | Sitzungen gelten bis 12 Stunden; sofort mit «Zugang sperren» in der Verwaltung. Gleiches gilt für das Entziehen der Admin-Rolle |
| Öffentlicher Endpunkt des API-Servers | geschützt durch Entra und Azure RBAC; zusätzlich möglich: autorisierte IP-Bereiche oder privater Cluster |
| Speech über den öffentlichen Endpunkt | ohne Schlüssel, nur über die Firewall erreichbar; ein Private Endpoint wäre möglich |
| Viele falsche Registrierungen | kosten keinen Container und keine KI, füllen aber die Liste der Anfragen; WAF mit Ratenbegrenzung davor |
| Keine Ratenbegrenzung für die Anmeldung | Entra begrenzt selbst; für einen öffentlichen Zugang WAF davor |
| Container-Token als Umgebungsvariable im Pod | sichtbar für alle, die Pods in `wandtafel-users` lesen dürfen (Betrieb, Gateway), und im Audit-Log (`wt-law`, Anfrage beim Anlegen des Pods); besser wäre ein Secret je Pod |
| GitHub-App-Tokens (`ghu_`) | laufen nach 8 Stunden ab, ohne Erneuerung |
| Defender for Containers | hängt an der Defender-Richtlinie der Subscription und am Defender-Arbeitsbereich |
| Ausgehender Verkehr eines übernommenen Containers | Container und Knoten teilen sich die Adresse an der Firewall. Ein übernommener Container kann deshalb alles erreichen, was die Knoten dürfen (FQDN-Tag von AKS, `management.azure.com`, Azure Monitor, GitHub, beliebige Foundry-Ressourcen), und über DNS Daten hinausschicken. Einen KI-Schlüssel bekommt er nur bei GitHub Copilot, das Token seiner Person. Betroffen wäre nur diese eine Person. Abhilfe später: FQDN-Regeln von Cilium (Advanced Container Networking Services). |
| NTP-Regel der Firewall | UDP 123 zu beliebigen Zielen (nur für Knoten; Pods dürfen kein UDP außer DNS) |
