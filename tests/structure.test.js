import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Regel: Neue Funktionen kommen als eigene Datei mit eigenen Tests; app.js verdrahtet nur.
// Wächst eine dieser Dateien über die Grenze, wird ausgelagert statt die Grenze erhöht.
const lines = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").split("\n").length;
for (const [file, max] of [["app.js", 850], ["lesson-view.js", 480]]) {
  test(`${file} bleibt unter ${max} Zeilen`, () => { assert.ok(lines(file) <= max, `${file} hat ${lines(file)} Zeilen`); });
}
