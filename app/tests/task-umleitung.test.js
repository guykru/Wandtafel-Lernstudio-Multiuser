// Recherche und Gegenprüfung ohne Rückfrage: Am 24.12.2026 fragte die Plattform zweimal, weil eine Seite auf einen anderen
// Hostnamen umleitete (x.ai → grok.com) und der Task das Ziel direkt abrief. Das Ziel geht jetzt zuerst an die Websuche.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const read = (n) => readFileSync(new URL(`../task/${n}`, import.meta.url), "utf8");
const queue = read("queue-prompt.md"), cross = read("crosscheck-prompt.md");

test("Umleitung: Ziel nur abrufen, wenn die Websuche es als Treffer liefert, sonst zählt die Seite nicht", () => {
  assert.match(queue, /eine Umleitung, höchstens einmal, nur auf eine Adresse mit denselben Bedingungen und nur, wenn die Websuche das Ziel als Treffer liefert; sonst gilt die Seite als nicht erreichbar/);
  assert.match(cross, /eine Umleitung höchstens einmal und nur, wenn die Websuche ihr Ziel als Treffer liefert; sonst ist die Quelle nicht geprüft/);
});
test("Umleitung bei type «url»: Das Ziel kann einen geheimen Link tragen und geht nicht an die Websuche", () => {
  assert.match(queue, /bei type "url" ohne diese Suche/);
});
test("Beide Aufträge nennen die Dauerfreigabe vom 24.12.2026; die Regeln zu Adressen gelten weiter", () => {
  for (const t of [queue, cross]) assert.match(t, /Dauerfreigabe der Person \(6\. und 24\.12\.2026\): Du darfst jede Quelle[^.]*ohne Rückfrage[^.]*gelten weiter\./);
});
test("crosscheck-prompt.md entspricht build-crosscheck.js", () => {
  const f = fileURLToPath(new URL("../task/build-crosscheck.js", import.meta.url));
  assert.equal(execFileSync(process.execPath, [f], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }), cross);
});
test("Gegenprüfung: Nachricht aufs Handy nur, wenn der Lauf abbricht (Entscheid Guy, 26.12.2026)", () => {
  assert.match(cross, /Sende keine Push-Nachricht \(«PushNotification»\)[^.]*nicht bestätigt oder Quellen nicht erreichbar/);
  assert.match(cross, /Einzige Ausnahme: Der Lauf bricht ab \([^)]*Datenbank[^)]*\), oder mindestens ein Eintrag endet über den Fehlerweg nach Schritt 7\. Dann sendest du genau eine Nachricht, also höchstens eine Nachricht je Lauf/);
});
test("Gegenprüfung, zweiter Lauf: nur die genannten Adressen; das Teilergebnis «before» bleibt unberührt (Entscheid Guy, 26.12.2026)", () => {
  assert.match(cross, /Steht im Eintrag ein Feld "before", ist es ein zweiter Lauf: "items" nennt dann nur die Adressen, die beim ersten nicht lesbar waren/);
  assert.match(cross, /"before" ist nur für die App: Werte es nie aus, ändere es nie/);
});
