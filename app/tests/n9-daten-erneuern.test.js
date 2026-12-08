// Neunte Prüfung, Daten (B9, A5): «Alle erneuern» liest Einstellungen und Warteschlange nicht je Auftrag neu; «Alle übersetzen» liest «… behalten» frisch.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { renewQueued } from "../src/renew-all.js";
import { translateAllBox } from "../src/lesson-translate.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const counted = () => {
  const db = fakeDb(), reads = { settings: 0, queue: 0 };
  const raw = { ...db, doc: (p) => { const d = db.doc(p); return p === "settings/main" ? { ...d, get: () => { reads.settings++; return d.get(); } } : d; },
    collection: (n) => { const c = db.collection(n); return n === "queue" ? { ...c, get: (...a) => { reads.queue++; return c.get(...a); } } : c; } };
  return { db, raw, reads };
};
const L = (i) => ({ ...sampleLesson(), id: `l${i}`, title: `Lektion ${i}`, topic: `Thema ${i}` });

test("B9: zehn Aufträge aus «Alle erneuern» lesen Einstellungen und Warteschlange je einmal", async () => {
  const { db, raw, reads } = counted(), store = createStore(raw, { storage: null });
  await store.saveSettings({});
  for (const i of [1, 2, 3]) db.data.set(`queue/alt${i}`, { id: `alt${i}`, type: "research", lessonId: `l${i}`, topic: "x", status: "error", error: "ging nicht" });
  db.data.set("queue/fremd", { id: "fremd", type: "research", lessonId: "anders", topic: "x", status: "error", error: "bleibt" });
  db.data.set("queue/text", { id: "text", type: "research", lessonId: "l1", topic: "x", status: "error", textParts: 1 });
  reads.settings = 0; reads.queue = 0;
  const lessons = Array.from({ length: 10 }, (_, i) => L(i + 1)), batch = store.queueBatch();
  const r = await renewQueued(lessons, { enqueue: batch.enqueue, done: batch.done, start: async () => "gestartet" });
  assert.equal(r.count, 10); assert.equal(r.message, "gestartet");
  assert.equal(reads.settings, 1, "Einstellungen einmal");
  assert.equal(reads.queue, 1, "Warteschlange einmal");
  const left = [...db.data.keys()].filter((k) => k.startsWith("queue/"));
  assert.equal(left.filter((k) => db.data.get(k).status === "open").length, 10);
  assert.ok(!left.some((k) => /alt\d/.test(k)), "gescheiterte Aufträge derselben Lektionen sind abgelöst");
  assert.ok(left.includes("queue/fremd") && left.includes("queue/text"), "fremde und solche mit Text bleiben");
});

test("B9: bricht das Anlegen ab, werden die gescheiterten Aufträge der schon angelegten trotzdem abgelöst", async () => {
  const { db, raw } = counted(), store = createStore(raw, { storage: null });
  await store.saveSettings({});
  db.data.set("queue/alt1", { id: "alt1", type: "research", lessonId: "l1", topic: "x", status: "error" });
  db.data.set("queue/alt2", { id: "alt2", type: "research", lessonId: "l2", topic: "x", status: "error" });
  const batch = store.queueBatch(); let n = 0;
  const r = await renewQueued([L(1), L(2)], { enqueue: (item) => { if (n++) throw { code: "failed", message: "aus" }; return batch.enqueue(item); }, done: batch.done, start: async () => "" });
  assert.equal(r.count, 1); assert.equal(r.error.code, "failed");
  assert.equal(db.data.has("queue/alt1"), false); assert.equal(db.data.has("queue/alt2"), true);
});

test("B9: ein einzelner Auftrag (enqueue) verhält sich wie bisher", async () => {
  const { db, raw, reads } = counted(), store = createStore(raw, { storage: null });
  await store.saveSettings({});
  db.data.set("queue/alt1", { id: "alt1", type: "research", lessonId: "l1", topic: "x", status: "error" });
  reads.settings = 0; reads.queue = 0;
  await store.enqueue({ type: "research", lessonId: "l1", topic: "Thema" });
  assert.equal(reads.settings, 1); assert.equal(reads.queue, 1); assert.equal(db.data.has("queue/alt1"), false);
});

test("A5: «Alle übersetzen» liest «… behalten» frisch: was ein anderes Gerät behalten will, wird nicht übersetzt", async () => {
  const { JSDOM } = await import("jsdom"); const dom = new JSDOM("<body></body>"); const doc = dom.window.document;
  const el = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v); } e.append(...kids.flat().filter((x) => x != null)); return e; };
  const state = { settings: { keepLang: [] }, lessons: [{ ...L(1), language: "de" }, { ...L(2), language: "de" }], local: null, busy: new Map() };
  let reads = 0; const asked = [];
  const store = { ready: true, readSettings: async () => { reads++; return { keepLang: ["l1"] }; }, getLesson: async (id) => { asked.push(id); return null; } };
  const { box } = translateAllBox({ h: el, sample: async () => ({ text: "" }), contentLanguage: () => "en", allLessons: () => state.lessons, messageOf: (e) => e?.message ?? "", store, state });
  doc.body.append(box);
  box.querySelector('[data-act="translate-all"]').click();
  await waitFor(() => state.translateRun === null && reads === 1);
  assert.deepEqual(state.settings.keepLang, ["l1"]);
  assert.deepEqual(asked, ["l2"], "nur die Lektion, die niemand behalten will");
});
