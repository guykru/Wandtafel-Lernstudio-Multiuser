// Prüfung 8 (7.12.2026), Prüfer C (c-5): Begriffsprüfung bei «verify» – Rechner- und Domänennamen mit beliebiger Endung gehen nicht ins Web.
import test from "node:test";
import assert from "node:assert/strict";
import { termProblem, publicHttps } from "../src/schema.js";

test("c-5: Domänen- und Rechnernamen mit beliebiger Endung werden abgelehnt", () => {
  for (const t of ["kunde.ch", "portal.kunde.com", "muster.local", "kunde.dev", "kunde.app", "kunde.ai", "kunde.tech", "kunde.xyz", "Kunde.shop", "dc01.Kunde.dev", "SRV-FS01.Muster.tech",
    "muster.lokal", "Server01.firma", "192.168.1.x", "10.0.*.*", "user(at)firma.ch", "user [at] firma.ch", "AVD kunde.dev Anmeldung", "SRV01.KUNDE", "DC01.Kunde.Intern", "SRV-FS01.Muster.Tech"])
    assert.notEqual(termProblem(t), "", t);
});
test("c-5: dieselbe Endung gilt bei Adressen als intern", () => { assert.equal(publicHttps("https://muster.lokal/"), false); assert.notEqual(termProblem("muster.lokal"), ""); });
test("c-5: übliche Produkt-, Modul- und Dateinamen bleiben erlaubt", () => {
  for (const t of ["Node.js", "Vue.js", "ASP.NET", "ASP.NET Core", "ML.NET", ".NET 8", "System.Net.Http", "System.IO", "Socket.IO", "Az.Accounts", "Microsoft.Graph", "v7.4.1", "TLS 1.3", "802.1X", "Windows 11 24H2",
    "web.config", "appsettings.json", "frxtray.exe", "Profile.vhdx", "Azure Virtual Desktop", "FSLogix Profile Container", "TCP/IP", "z. B. Citrix", "Citrix DaaS (2026)"])
    assert.equal(termProblem(t), "", t);
});
test("Nachprüfung 8 (n-1): übliche Dateinamen bleiben erlaubt, Domänen mit «.dev» weiter nicht", () => {
  for (const t of ["README.md", "install.sh", "CHANGELOG.md", "deploy.sh", "main.py", "app.py", "setup.py", "Program.cs", "Startup.cs", "Global.asax", "go.mod", "yarn.lock", "main.tf", "main.bicep",
    "build.gradle", "nginx.service", "docker.sock", "id_rsa.pub", "logon.vbs", "script.vbs", "hosts.allow", "Dockerfile.dev", "profile.ps1", "Module.psm1", "vSphere.Client"])
    assert.equal(termProblem(t), "", t);
  for (const t of ["kunde.dev", "portal.dev", "dc01.Kunde.dev", "Kunde.shop"]) assert.notEqual(termProblem(t), "", t);
});
