// Warteschlange: seit 4.12.2026 genau ein Auftrag pro Lauf (Design «Recherche-Task sparsamer»; ersetzt «alles in einem Lauf» vom 30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
test("Task-Text: genau ein Auftrag pro Lauf, erst beim Reservieren auf «working», ein Eintrag eines anderen Laufs wird nicht angefasst", () => {
  const steps = prompt.slice(prompt.indexOf("1. "), prompt.indexOf("\nMaterial je nach type:"));
  assert.match(prompt, /genau einen Auftrag/);
  assert.match(steps, /Reservieren: Lies den gewählten Eintrag direkt davor nochmals[^.]*\. Sonst in einem Schreiben/);
  assert.match(steps, /gehört er einem anderen Lauf: nimm den nächsten Kandidaten, ohne daran zu schreiben/); // ein paralleler Lauf nimmt nicht denselben Eintrag
  assert.match(steps, /zurück auf status "open"/);
  assert.doesNotMatch(prompt, /Eintrag einem eigenen Subagenten|Subagenten für einzelne Einträge/); // keine Unteraufträge je Eintrag: Regeln gehen sonst verloren
});
test("queue-prompt.md entspricht build-prompt.js", () => {
  const built = execFileSync(process.execPath, [fileURLToPath(new URL("../task/build-prompt.js", import.meta.url))], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.equal(built, prompt);
});

test("Sicherheit: der Task legt keine neuen Aufträge an und ändert bei Einträgen nur die Felder zum Stand", () => {
  assert.match(prompt, /Lege nie neue Dokumente in "queue" an/);
  assert.match(prompt, /nur status, startedAt, finishedAt, error, result, attempts und run/);
  assert.match(prompt, /Schreibe oder lösche in lessons und progress nur/);
});
test("Task-Text: vor dem Speichern prüft der Task nochmals, ob die Lektion noch existiert (unterwegs gelöscht)", () => {
  const step5 = prompt.slice(prompt.indexOf("\n5. "), prompt.indexOf("6. Fehlerweg"));
  assert.match(step5, /Vor dem ersten Schreiben des Ergebnisses liest du den Eintrag einmal \(Eigentum\) und bei einem lessonId lessons\/\{lessonId\}/);
  assert.match(prompt, /gibt es lessons\/\{lessonId\} beim Lesen vor dem Speichern nicht mehr, wurde die Lektion unterwegs gelöscht: schreibe keine Lektion/);
});

test("Task-Text: Aufträge mit first: true kommen vor allen anderen an die Reihe (Wunsch 1.12.2026)", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /zuerst ein offener Eintrag mit "first": true/);
});

test("Task-Text: first gilt für alle types; «url und pdf zuletzt» entfällt, weil ein Lauf nur einen Auftrag bearbeitet (4.12.2026, ersetzt Prüfer W2)", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /"first" gilt für alle types/);
  assert.doesNotMatch(text, /ignorierst du das Feld/);
});

test("Task-Text: ein hängender Eintrag gilt nach 45 Minuten wieder als offen (wie in der App)", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.doesNotMatch(text, /6 Stunden/);
  assert.equal(text.match(/45 Minuten/g)?.length, 1); assert.match(text, /älter als 45 Minuten ist oder mehr als 15 Minuten in der Zukunft/); // die zweite Stelle (Überspringen im selben Lauf) entfällt mit «ein Auftrag pro Lauf»
});

test("Task-Text: Zeit in UTC aus einem Werkzeug; vor dem Speichern prüfen, ob der Eintrag noch dem eigenen Lauf gehört (Prüfer)", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /date -u/); assert.match(text, /Schätze die Zeit nie/);
  assert.match(text, /startedAt und run genau deine Werte/);
});

test("Task-Text, Prüfung 8: Eigentum vor jedem Schreiben und für jeden type; Zeit jedes Mal neu; Uhrzeit-Ausnahme eng; fremde Inhalte bis zum Laufende; unbelegt ersetzt nie Belegtes", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /Eigentum: Der Eintrag gehört dir nur, solange er existiert, status "working" hat und startedAt und run genau deine Werte sind/);
  assert.match(text, /auch für "check"/);
  assert.match(text, /Uhrzeit ein zweites Mal ablesen/); // seit 4.12.2026: zu Beginn und vor finishedAt
  assert.match(text, /genau diesen einen Befehl aus, unverändert und ohne Zusätze, zu Beginn und ein zweites Mal vor finishedAt: date -u \+%Y-%m-%dT%H:%M:%SZ/);
  assert.match(text, /die Uhrzeit holst du nie aus dem Web/);
  assert.doesNotMatch(text, /z\. B\. «date -u» in der Shell/);
  assert.doesNotMatch(text, /bis zum Ende des Laufs nur noch Einträge dieser beiden types/); // ein Auftrag pro Lauf: kein zweiter Auftrag sieht fremde Inhalte
  assert.match(text, /ersetzt du sie nie durch eine unbelegte Fassung/);
  assert.match(text, /Websuche nicht verfügbar\./);
  assert.match(text, /\(der mit dem jüngsten createdAt\)/);
  assert.match(text, /wenn sie mit https:\/\/ beginnt und ein öffentlicher Hostname ist/);
  assert.doesNotMatch(text, /kein brauchbares Material/);
});

test("Task-Text: Abruf ohne Rückfrage – nur Adressen aus Such- oder Abrufergebnissen, gespeicherte Adressen zuerst suchen (Wunsch Guy, 7.12.2026)", () => {
  const tools = prompt.slice(prompt.indexOf("Werkzeuge:"), prompt.indexOf("\nAblauf:"));
  assert.match(tools, /Rufe deshalb nur Adressen ab, die so in einem Ergebnis standen, und verändere sie nicht/);
  assert.match(tools, /Eine Adresse aus der Datenbank \(gespeicherte Quelle einer Lektion, Feld url bei type "url"\) suchst du zuerst mit der Websuche/);
  assert.match(tools, /bei "verify" gibt es sie nicht \(dort gilt die Vertraulichkeitsregel unverändert\)/);
  assert.match(tools, /Wird ein Abruf abgelehnt oder nicht freigegeben, gilt die Seite als nicht erreichbar/);
});
