// Nachprüfung der elften Prüfung, N-9: die Schlussmeldung von «Auf Stand bringen» und «In die Warteschlange» nennt, wie viele Lektionen ausgelassen wurden.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renewQueued, skippedText } from "../src/renew-all.js";
import { EN } from "../src/i18n-en.js";

const L = (id) => ({ id, title: id, topic: id, status: "researched" });
const failing = (codes) => async (item) => { const c = codes[item.lessonId]; if (c) throw { code: c, message: c }; };

test("N-9: renewQueued zählt die ausgelassenen Lektionen und sammelt jeden Grund einmal", async () => {
  const r = await renewQueued([L("a"), L("b"), L("c"), L("d"), L("e")], { enqueue: failing({ b: "kids_contested", c: "own_source", e: "kids_contested" }), start: async () => "läuft" });
  assert.equal(r.count, 2); assert.equal(r.skipped, 3);
  assert.deepEqual(r.reasons.map((e) => e.code), ["kids_contested", "own_source"]);
  assert.equal(r.error.code, "kids_contested", "wie bisher: der erste Fehler");
  const ok = await renewQueued([L("a")], { enqueue: async () => {}, start: async () => "" });
  assert.equal(ok.skipped, 0); assert.deepEqual(ok.reasons, []); assert.equal(ok.error, null);
});
test("N-9: ein allgemeiner Fehler bricht weiter ab und zählt nicht als «ausgelassen»", async () => {
  const r = await renewQueued([L("a"), L("b"), L("c")], { enqueue: failing({ b: "no_db" }), start: async () => "" });
  assert.equal(r.count, 1); assert.equal(r.skipped, 0); assert.equal(r.error.code, "no_db"); assert.deepEqual(r.reasons, []);
});
test("N-9: Meldung: Zahl der ausgelassenen Lektionen, danach jeder Grund; Englisch vorhanden", () => {
  const say = (e) => `Grund ${e.code}.`;
  assert.deepEqual(skippedText({ skipped: 0, reasons: [], error: null }, say), []);
  const x = { code: "x" }, y = { code: "y" }; // wie renewQueued: «error» ist ohne allgemeinen Fehler der erste Grund selbst
  assert.deepEqual(skippedText({ skipped: 1, reasons: [x], error: x }, say), ["1 Lektion ausgelassen:", "Grund x."]);
  assert.deepEqual(skippedText({ skipped: 3, reasons: [x, y], error: x }, say), ["3 Lektionen ausgelassen:", "Grund x.", "Grund y."]);
  // allgemeiner Fehler: nur seine Meldung, wie bisher
  assert.deepEqual(skippedText({ skipped: 0, reasons: [], error: { code: "no_db" } }, say), ["Grund no_db."]);
  assert.deepEqual(skippedText({ skipped: 1, reasons: [{ code: "x" }], error: { code: "no_db" } }, say), ["1 Lektion ausgelassen:", "Grund x.", "Grund no_db."]);
  assert.ok(EN.get("1 Lektion ausgelassen:"));
  const en = readFileSync(new URL("../src/i18n-en.js", import.meta.url), "utf8");
  assert.ok(en.includes('["^(\\\\d+) Lektionen ausgelassen:$", "$1 lessons left out:"]'));
  const src = readFileSync(new URL("../src/renew-all.js", import.meta.url), "utf8");
  assert.equal((src.match(/\.\.\.skippedText\(r, messageOf\)/g) ?? []).length, 2, "beide Schlussmeldungen");
  assert.doesNotMatch(src, /r\.error \? messageOf\(r\.error\) : ""/);
});
