// Elfte Prüfung, A-3: «Auf Stand bringen» nimmt Lektionen für Kinder nicht mit; ein Fehler an einer Lektion beendet die Serie nicht.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { standPlan, standSkipText, renewQueued } from "../src/renew-all.js";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const src = (n) => [{ title: `S${n}`, url: `https://learn.microsoft.com/${n}`, kind: "vendor", supports: [1] }, { title: `T${n}`, url: `https://docs.aws.amazon.com/${n}`, kind: "vendor", supports: [1] }];
const L = (id, more = {}) => ({ ...sampleLesson(), id, title: id, topic: id, status: "researched", sourceType: "research", asOf: "2026-01-01", sources: src(id), ...more });

test("A-3: standPlan überspringt recherchierte Lektionen für Kinder (eigener Grund), Erwachsene bleiben", () => {
  const p = standPlan([L("a"), L("k", { audience: "kids" })], { today: "2026-12-15", all: true });
  assert.deepEqual(p.check.map((l) => l.id), ["a"]);
  assert.equal(p.skipped.kids, 1);
  assert.deepEqual(standSkipText(p.skipped), ["1 übersprungen:", "1 für Kinder"]);
  const en = readFileSync(new URL("../src/i18n-en.js", import.meta.url), "utf8");
  assert.ok(en.includes('["^(\\\\d+) für Kinder$", "$1 for children"]'), "englischer Text steht in i18n-en.js");
});

test("A-3: ein Fehler, der nur eine Lektion betrifft (Streitthema für Kinder), beendet die Serie nicht", async () => {
  const db = fakeDb(), store = createStore(db, { storage: null, now: () => new Date("2026-12-15T10:00:00Z") });
  db.data.set("settings/main", { kidsAge: "6-8" });
  const list = [L("a"), L("krieg", { audience: "kids", topic: "Krieg in der Ukraine", title: "Krieg in der Ukraine" }), L("c")];
  for (const l of list) db.data.set(`lessons/${l.id}`, l);
  const batch = store.queueBatch();
  let started = 0;
  const r = await renewQueued(list, { enqueue: batch.enqueue, done: batch.done, start: async () => { started++; return "ok"; } });
  const queued = [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v.lessonId).sort();
  assert.deepEqual(queued, ["a", "c"]);
  assert.equal(r.count, 2); assert.equal(r.error?.code, "kids_contested"); assert.equal(started, 1);
});

test("A-3: ein allgemeiner Fehler (z. B. Speichern) beendet die Serie weiterhin", async () => {
  let n = 0; const made = [];
  const r = await renewQueued([L("a"), L("b"), L("c")], { enqueue: async (item) => { if (n++ === 1) throw { code: "no_db", message: "aus" }; made.push(item.lessonId); }, start: async () => "" });
  assert.deepEqual(made, ["a"]); assert.equal(r.error.code, "no_db");
});
