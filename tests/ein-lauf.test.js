// Warteschlange in einem Lauf (30.11.2026, Wunsch von Guy): Der Task bearbeitet alle offenen Einträge, nicht höchstens 5.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
test("Task-Text: alle offenen Einträge in einem Lauf, jeder erst unmittelbar vor der Bearbeitung auf «working»", () => {
  const step2 = prompt.slice(prompt.indexOf("2. "), prompt.indexOf("3. Sammle"));
  assert.doesNotMatch(step2, /höchstens 5/);
  assert.match(step2, /alle offenen Einträge/);
  assert.match(step2, /unmittelbar bevor/);
  assert.match(step2, /erneut/); // neu hinzugekommene Einträge kommen im selben Lauf dran
});
test("queue-prompt.md entspricht build-prompt.js", () => {
  const built = execFileSync(process.execPath, [new URL("../task/build-prompt.js", import.meta.url).pathname], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.equal(built, prompt);
});

test("Sicherheit: der Task legt keine neuen Aufträge an und ändert bei Einträgen nur die Felder zum Stand", () => {
  assert.match(prompt, /Lege nie neue Dokumente in "queue" an/);
  assert.match(prompt, /nur status, startedAt, finishedAt, error und result/);
});
