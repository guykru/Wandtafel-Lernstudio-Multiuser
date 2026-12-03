// Warteschlange in einem Lauf (30.11.2026, Wunsch von Guy): Der Task bearbeitet alle offenen Einträge, nicht höchstens 5.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
test("Task-Text: alle offenen Einträge in einem Lauf, jeder erst bei seiner Bearbeitung auf «working», bearbeitete eines anderen Laufs übersprungen", () => {
  const step2 = prompt.slice(prompt.indexOf("2. "), prompt.indexOf("3. Sammle"));
  assert.doesNotMatch(step2, /höchstens 5/);
  assert.match(step2, /alle offenen Einträge/);
  assert.match(step2, /nie mehrere im Voraus/);
  assert.match(step2, /erneut/); // neu hinzugekommene Einträge kommen im selben Lauf dran
  assert.match(step2, /überspringst du/); // ein paralleler Lauf nimmt nicht dieselben Einträge
  assert.match(step2, /zurück auf status "open"/);
  assert.doesNotMatch(prompt, /Eintrag einem eigenen Subagenten|Subagenten für einzelne Einträge/); // keine Unteraufträge je Eintrag: Regeln gehen sonst verloren
});
test("queue-prompt.md entspricht build-prompt.js", () => {
  const built = execFileSync(process.execPath, [new URL("../task/build-prompt.js", import.meta.url).pathname], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.equal(built, prompt);
});

test("Sicherheit: der Task legt keine neuen Aufträge an und ändert bei Einträgen nur die Felder zum Stand", () => {
  assert.match(prompt, /Lege nie neue Dokumente in "queue" an/);
  assert.match(prompt, /nur status, startedAt, finishedAt, error, result, attempts und run/);
  assert.match(prompt, /Schreibe oder lösche in lessons und progress nur/);
});
test("Task-Text: vor dem Speichern prüft der Task nochmals, ob die Lektion noch existiert (unterwegs gelöscht)", () => {
  const step5 = prompt.slice(prompt.indexOf("\n5. "), prompt.indexOf("6. Setze"));
  assert.match(step5, /vor dem Speichern.*erneut/);
});

test("Task-Text: Aufträge mit first: true kommen vor allen anderen an die Reihe (Wunsch 1.12.2026)", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /"first": true[^.]*zuerst/);
});

test("Task-Text: first gilt nur bei research, refresh, check und verify (Unterlagen, 3.12.2026); url und pdf bleiben in jedem Fall zuletzt (Prüfer W2)", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /"first" gilt nur bei type "research", "refresh", "check" und "verify"/);
  assert.match(text, /bei "url" und "pdf" ignorierst du das Feld/);
});

test("Task-Text: ein hängender Eintrag gilt nach 45 Minuten wieder als offen (wie in der App)", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.doesNotMatch(text, /6 Stunden/);
  assert.equal(text.match(/45 Minuten/g)?.length, 2); assert.match(text, /mehr als 15 Minuten in der Zukunft/);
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
  assert.match(text, /Lies die Zeit dafür jedes Mal neu ab/);
  assert.match(text, /genau diesen einen Befehl aus, unverändert und ohne Zusätze, so oft wie nötig, vor jedem Eintrag neu: date -u \+%Y-%m-%dT%H:%M:%SZ/);
  assert.match(text, /die Uhrzeit holst du nie aus dem Web/);
  assert.doesNotMatch(text, /z\. B\. «date -u» in der Shell/);
  assert.match(text, /bis zum Ende des Laufs nur noch Einträge dieser beiden types/);
  assert.match(text, /ersetzt du sie nie durch eine unbelegte Fassung/);
  assert.match(text, /Websuche nicht verfügbar\./);
  assert.match(text, /der mit dem jüngsten createdAt zuerst/);
  assert.match(text, /wenn sie mit https:\/\/ beginnt und ein öffentlicher Hostname ist/);
  assert.doesNotMatch(text, /kein brauchbares Material/);
});
