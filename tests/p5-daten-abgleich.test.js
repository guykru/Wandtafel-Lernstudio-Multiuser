// Fünfte Prüfung (6.12.2026), Teil Daten: Abgleich. L1 (unveränderte Lektionen werden nicht neu kopiert und nicht neu gerechnet,
// Abgleich lässt sich anhalten), F1 (die Wandtafel zeichnet neu, wenn sich Art oder Prüfstand ändert).
globalThis.process.env.WANDTAFEL_FREEZE = "1"; // die Objekte aus dem Abgleich sind in diesen Tests eingefroren: wer sie verändert, fällt auf
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { createLessonSync } from "../src/sync.js";
import { validateLesson } from "../src/schema.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = () => new Date("2026-12-06T09:00:00Z");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const seed = (db, ids) => { for (const id of ids) db.data.set(`lessons/${id}`, { ...sampleLesson(), id, title: `Lektion ${id}`, topic: id }); };

test("L1: der Abgleich verwendet unveränderte Lektionen wieder und baut nur die geänderte neu", async () => {
  const db = fakeDb(); seed(db, ["a", "b", "c"]);
  const store = createStore(db, { now: NOW }), seen = [];
  store.watchLessons((list) => seen.push(list)); await tick(0); // der erste Stand kommt gleich nach dem Anmelden
  await db.doc("lessons/b").update({ title: "Neu" });
  assert.equal(seen.length, 2);
  const [one, two] = seen, at = (list, id) => list.find((l) => l.id === id);
  assert.equal(at(two, "a"), at(one, "a")); assert.equal(at(two, "c"), at(one, "c"));
  assert.notEqual(at(two, "b"), at(one, "b"));
  assert.equal(at(two, "b").title, "Neu"); assert.equal(at(one, "b").title, "Lektion b");
  assert.equal(at(two, "a").id, "a");
  // Gelöscht und mit gleichem Inhalt wieder da: kein altes Objekt aus einem früheren Stand
  await db.doc("lessons/c").delete(); await db.doc("lessons/c").set({ ...sampleLesson(), id: "c", title: "Lektion c", topic: "c" });
  assert.deepEqual(at(seen.at(-1), "c"), at(one, "c"));
});

test("L1: angehalten stellt der Abgleich nur den letzten Stand zu, einmal; auch verschachtelt und für jede Sammlung", async () => {
  const db = fakeDb(); seed(db, ["a"]);
  const store = createStore(db, { now: NOW }), lessons = [], queue = [];
  store.watchLessons((list) => lessons.push(list.map((l) => l.id).join()));
  store.watchQueue((list) => queue.push(list.length)); await tick(0);
  const before = [lessons.length, queue.length];
  store.pauseWatch(); store.pauseWatch();
  seed(db, []); for (const id of ["b", "c", "d"]) await db.doc(`lessons/${id}`).set({ ...sampleLesson(), id });
  await db.doc("queue/q1").set({ id: "q1", type: "research", status: "open", topic: "T" });
  store.resumeWatch();
  assert.deepEqual([lessons.length, queue.length], before); // noch einmal angehalten
  store.resumeWatch();
  assert.equal(lessons.length, before[0] + 1); assert.equal(lessons.at(-1), "a,b,c,d");
  assert.equal(queue.length, before[1] + 1); assert.equal(queue.at(-1), 1);
  store.resumeWatch(); // einmal zu viel: schadet nicht
  await db.doc("lessons/e").set({ ...sampleLesson(), id: "e" });
  assert.equal(lessons.at(-1), "a,b,c,d,e");
  // Ohne Änderung während des Anhaltens kommt nichts
  const n = lessons.length; store.pauseWatch(); store.resumeWatch(); assert.equal(lessons.length, n);
});

test("L1: ein abgemeldeter Abgleich bekommt nach dem Anhalten nichts mehr", async () => {
  const db = fakeDb(); seed(db, ["a"]);
  const store = createStore(db, { now: NOW }), got = [];
  const off = store.watchLessons((list) => got.push(list.length)); await tick(0);
  const n = got.length;
  store.pauseWatch(); await db.doc("lessons/b").set({ ...sampleLesson(), id: "b" }); off?.(); store.resumeWatch();
  assert.equal(got.length, n);
});

function syncWith({ active = true } = {}) {
  const state = { lessons: [], signatures: new Map(), edits: new Map(), local: new Map(), current: null, deleting: false };
  const calls = { sig: 0, refresh: 0 };
  const sync = createLessonSync({ state, store: { resetProgress: async () => false }, live: { skip: () => false, other: () => null }, win: { location: { hash: "#karte" } }, validateLesson,
    signature: (l) => { calls.sig++; return JSON.stringify(l.steps); }, sideOf: () => "", stopCurrent() {}, showLesson() {}, showCards() {}, openLesson() {}, mapView: { active: () => active, refresh() { calls.refresh++; } } });
  return { state, sync, calls };
}

test("L1: der Fingerabdruck wird je Lektions-Objekt nur einmal gerechnet", () => {
  const { sync, calls, state } = syncWith();
  const a = { ...sampleLesson(), id: "a" }, b = { ...sampleLesson(), id: "b" };
  sync([a, b]); assert.equal(calls.sig, 2);
  sync([a, b]); assert.equal(calls.sig, 2);
  const b2 = { ...b, steps: b.steps.slice(0, 3) };
  sync([a, b2]); assert.equal(calls.sig, 3);
  assert.equal(state.signatures.get("b"), JSON.stringify(b2.steps));
});

test("F1: die Wandtafel zeichnet neu, wenn sich Art, Prüfung oder «nicht belegt» einer Lektion ändert", () => {
  const { sync, calls } = syncWith();
  const doc = { ...sampleLesson(), id: "d", sourceType: "claude" }, res = { ...sampleLesson(), id: "r", status: "researched", sourceType: "research", sources: [{ title: "Q", url: "https://learn.microsoft.com/x" }] };
  sync([doc, res]); assert.equal(calls.refresh, 1);
  sync([{ ...doc }, { ...res }]); assert.equal(calls.refresh, 1); // nichts Sichtbares geändert
  const own = { ...doc, sourceType: "document" };
  sync([own, res]); assert.equal(calls.refresh, 2);
  const checked = { ...own, verifiedAt: "2026-12-06" };
  sync([checked, res]); assert.equal(calls.refresh, 3);
  sync([checked, { ...res, unverified: true }]); assert.equal(calls.refresh, 4);
  sync([{ ...checked, outdated: [{ step: 1, note: "n", url: "https://learn.microsoft.com/x" }] }, { ...res, unverified: true }]); assert.equal(calls.refresh, 5); // «1 veraltet» am Punkt
});

test("L2: während des Sammel-Löschens zeichnet der Abgleich die Wandtafel nicht; danach holt er es nach", () => {
  const { sync, calls, state } = syncWith();
  const a = { ...sampleLesson(), id: "a" }, b = { ...sampleLesson(), id: "b" }, c = { ...sampleLesson(), id: "c" };
  sync([a, b, c]); assert.equal(calls.refresh, 1);
  state.deleting = true;
  sync([a, b]); sync([a]); assert.equal(calls.refresh, 1);
  state.deleting = false;
  sync([a]); assert.equal(calls.refresh, 2); // die Änderung ist nicht vergessen
  sync([a]); assert.equal(calls.refresh, 2);
});

// ---------- ganze App: die wiederverwendeten Objekte werden nirgends verändert (hier sind sie eingefroren) ----------
async function boot(db) {
  db.data.set("settings/main", { autoPlay: false, voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  const errors = []; win.addEventListener("error", (e) => errors.push(String(e.error?.message ?? e.message)));
  const onRej = (e) => errors.push(String(e?.message ?? e)); globalThis.process.on("unhandledRejection", onRej);
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick(60);
  return { win, errors, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)], done: () => globalThis.process.off("unhandledRejection", onRej) };
}
const go = (win, hash) => { win.location.hash = hash; win.dispatchEvent(new win.HashChangeEvent("hashchange")); };

test("L1: die App verändert die Lektionen aus dem Abgleich nicht (Karte, Liste, Lektion, Teil-Aktualisierung, Karten, Einstellungen, Löschen mit Rückgängig)", async () => {
  const db = fakeDb(); seed(db, ["l1", "l2", "l3"]);
  db.data.set("edges/l1_l2", { from: "l1", to: "l2", term: "Scaling Plan" });
  const { win, errors, $, $$, done } = await boot(db);
  try {
    await db.doc("lessons/l2").update({ title: "Geändert" }); // ab jetzt kommen die Lektionen aus dem Abgleich
    await waitFor(() => $$("svg.map .node").some((n) => /Geändert/.test(n.getAttribute("aria-label"))));
    $('svg.map .node[data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
    await waitFor(() => win.location.hash === "#lektion" && /Azure|Lektion l1/.test($("#app").textContent));
    // Teil-Aktualisierung aus einem anderen Fenster: schreibt in die offene Lektion, nicht in das Objekt aus dem Abgleich
    await db.doc("lessons/l1").update({ checkedAt: "2026-12-06", issues: [{ title: "Neues Problem", text: "Text" }] });
    await tick(80);
    // Bearbeitung aus einem anderen Fenster (neues editedAt)
    const l1 = structuredClone(db.data.get("lessons/l1")); l1.steps[0].lines[0].text += " Mehr."; l1.editedAt = "2026-12-06T09:00:01Z~x";
    await db.doc("lessons/l1").set(l1); await tick(80);
    for (const hash of ["#karten", "#profil", "#karte"]) { go(win, hash); await tick(120); }
    await waitFor(() => $('svg.map .node[data-id="l3"]'));
    // Löschen mit «Rückgängig»
    $('svg.map .node[data-id="l3"]').dispatchEvent(new win.KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    await waitFor(() => !db.data.has("lessons/l3"), { timeout: 4000 });
    await tick(80);
    assert.deepEqual(errors.filter((e) => /read only|not extensible|Cannot (assign|add|delete|define)/i.test(e)), []);
    await waitFor(() => $$("svg.map .node").length === 2);
  } finally { done(); win.close(); }
});
