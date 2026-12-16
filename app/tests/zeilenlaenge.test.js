// Vorschlag 8 (16.12.2026): Lesbarkeit des Codes. Die Grenze «app.js unter 450 Zeilen» wurde mit sehr langen Zeilen eingehalten.
// Neue Regel als Sperre nach unten: Zeilen über 160 Zeichen (Anzahl und Zeichen) dürfen in keiner Datei von src/ mehr werden als in tests/zeilenlaenge-basis.json
// (Stand 16.12.2026); eine neue Datei darf keine haben. Wer Zeilen umbricht, senkt die Zahl: mit WANDTAFEL_ZEILEN_NEU=1 neu schreiben lassen.
// Kein Massen-Umbruch: er würde jeden Übertrag ins Multiuser-Repo in Konflikte verwandeln.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const MAX = 160;
const dir = new URL("../src/", import.meta.url), basisUrl = new URL("./zeilenlaenge-basis.json", import.meta.url);
// Je Datei: Anzahl Zeilen über MAX und deren Zeichen zusammen. Die Zeichen sperren auch das Verlängern einer schon langen Zeile
// (Fable-Prüfung PR 268, B-8: neue Einträge an eine lange Zeile anhängen hielt die Anzahl gleich).
export const measure = (text) => { const long = text.split("\n").filter((l) => l.length > MAX); return { lines: long.length, chars: long.reduce((s, l) => s + l.length, 0) }; };
const count = () => Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith(".js")).sort().map((f) => [f, measure(readFileSync(new URL(f, dir), "utf8"))]));
// Neu schreiben geht nur nach unten: je Datei und Wert das Kleinere aus Basis und jetzt (B-8). Eine bewusste Erhöhung nur von Hand in der Basis.
export const lower = (basis, now) => Object.fromEntries(Object.entries(now).map(([f, v]) => [f, basis[f] ? { lines: Math.min(basis[f].lines, v.lines), chars: Math.min(basis[f].chars, v.chars) } : { lines: 0, chars: 0 }]));
export const over = (basis, now) => Object.entries(now).filter(([f, v]) => v.lines > (basis[f]?.lines ?? 0) || v.chars > (basis[f]?.chars ?? 0))
  .map(([f, v]) => `${f}: ${v.lines} Zeilen / ${v.chars} Zeichen statt höchstens ${basis[f]?.lines ?? 0} / ${basis[f]?.chars ?? 0}`);

test(`keine Datei in src/ hat mehr oder längere Zeilen über ${MAX} Zeichen als in der Basis; neue Dateien haben keine`, () => {
  const now = count(), basis = JSON.parse(readFileSync(basisUrl, "utf8"));
  if (process.env.WANDTAFEL_ZEILEN_NEU) { writeFileSync(basisUrl, JSON.stringify(lower(basis, now), null, 1) + "\n"); return; }
  assert.deepEqual(over(basis, now), [], `Zeilen über ${MAX} Zeichen umbrechen (gesunkene Werte übernimmt: WANDTAFEL_ZEILEN_NEU=1 node --test tests/zeilenlaenge.test.js)`);
});
test("B-8: eine verlängerte lange Zeile zählt, neu schreiben senkt nur", () => {
  const long = "x".repeat(200);
  assert.deepEqual(over({ "a.js": measure(long) }, { "a.js": measure(long + "y") }).length, 1);
  assert.deepEqual(lower({ "a.js": { lines: 1, chars: 200 } }, { "a.js": { lines: 2, chars: 100 } }), { "a.js": { lines: 1, chars: 100 } });
  assert.deepEqual(lower({}, { "n.js": { lines: 2, chars: 400 } }), { "n.js": { lines: 0, chars: 0 } }, "neue Datei: nie mit langen Zeilen in die Basis");
});
test("app.js bleibt unter 450 Zeilen", () => {
  assert.ok(readFileSync(new URL("app.js", dir), "utf8").split("\n").length <= 450);
});
