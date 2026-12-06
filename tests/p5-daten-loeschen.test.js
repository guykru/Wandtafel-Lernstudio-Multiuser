// Fünfte Prüfung (6.12.2026), Teil Daten: Löschen. L2 (Sammel-Löschen liest Kanten und Warteschlange einmal, räumt gleichzeitig auf,
// zeichnet die Wandtafel am Schluss einmal), F2 (ein Auftrag mit der Kennung der Lektion geht mit).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { createBulkDelete } from "../src/bulk-delete.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = () => new Date("2026-12-06T09:00:00Z");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
// Zählt Lesen ganzer Sammlungen, Snapshots und Löschaufrufe (wie die Messung des Prüfers)
function counted(db) {
  const c = { coll: {}, deleted: [], snaps: 0, parallel: 0 }; let open = 0;
  const doc0 = db.doc.bind(db), coll0 = db.collection.bind(db);
  db.doc = (p) => { const d = doc0(p); return { ...d, delete: async () => { c.deleted.push(p); open++; c.parallel = Math.max(c.parallel, open); await Promise.resolve(); await Promise.resolve(); try { return await d.delete(); } finally { open--; } } }; };
  db.collection = (name) => { const k = coll0(name); return { ...k, get: async () => { c.coll[name] = (c.coll[name] ?? 0) + 1; return k.get(); }, onSnapshot: (cb, err) => k.onSnapshot((s) => { if (name === "lessons") c.snaps++; cb(s); }, err) }; };
  return c;
}
function seed(db, n) {
  for (let i = 0; i < n; i++) { const id = `l${i}`;
    db.data.set(`lessons/${id}`, { ...sampleLesson(), id, title: `Lektion ${i}`, topic: `T${i}` });
    db.data.set(`progress/${id}`, { lessonId: id, seen: [0], lastVisit: "" }); db.data.set(`map/${id}`, { x: 40 + i * 200, y: 40 });
    db.data.set(`extras/${id}`, { lessonId: id, notes: [{ id: "n1", step: 1, stepTitle: "x", question: "F?", answer: "A" }] });
    if (i > 0) db.data.set(`edges/l${i - 1}_${id}`, { from: `l${i - 1}`, to: id, term: `B${i}` });
  }
}

test("F2: ein offener Auftrag mit der Kennung der Lektion (Website, PDF; ohne lessonId) geht beim Löschen mit, samt seinem Text", async () => {
  const db = fakeDb(), store = createStore(db, { now: NOW });
  db.data.set("lessons/q1", { ...sampleLesson(), id: "q1", sourceType: "document" });
  db.data.set("queue/q1", { id: "q1", type: "pdf", status: "error", topic: "Handbuch", textParts: 2, createdAt: "2026-12-06T08:00:00Z" });
  db.data.set("queueText/q1_0", { queueId: "q1", part: 0, text: "Teil 1" }); db.data.set("queueText/q1_1", { queueId: "q1", part: 1, text: "Teil 2" });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2" });
  db.data.set("queue/q2", { id: "q2", type: "refresh", lessonId: "l2", status: "open" });
  db.data.set("queue/q3", { id: "q3", type: "research", status: "open", topic: "Anderes" }); // gehört zu keiner der beiden
  db.data.set("queue/l2", { id: "l2", type: "refresh", lessonId: "q9", status: "open" }); // gleiche Kennung, aber für eine andere Lektion
  await store.deleteLesson("q1"); await store.deleteLesson("l2");
  assert.deepEqual([...db.data.keys()].sort(), ["queue/l2", "queue/q3"]);
});

test("L2: deleteLesson räumt gleichzeitig auf und liest mit mitgegebenem Stand keine Sammlung mehr", async () => {
  const db = fakeDb(); seed(db, 4); const c = counted(db);
  const store = createStore(db, { now: NOW });
  await store.deleteLesson("l1"); // einzeln (auch «Rückgängig»): liest selbst
  assert.deepEqual(c.coll, { edges: 1, queue: 1 });
  assert.ok(c.parallel >= 4, `gleichzeitig: ${c.parallel}`);
  assert.deepEqual([...db.data.keys()].filter((k) => /l1/.test(k)), []);
  c.coll = {}; c.deleted.length = 0;
  const known = await store.deleteContext();
  assert.deepEqual(c.coll, { edges: 1, queue: 1 });
  await store.deleteLesson("l2", known); await store.deleteLesson("l3", known); await store.deleteLesson("l0", known);
  assert.deepEqual(c.coll, { edges: 1, queue: 1 });
  assert.deepEqual([...db.data.keys()], []);
  assert.equal(new Set(c.deleted).size, c.deleted.length, `nichts doppelt gelöscht: ${c.deleted.join(" ")}`); // die Kante l2_l3 nur einmal
});

test("L2: scheitert das Löschen der Lektion, bleibt alles, was zu ihr gehört (ausser ihren Aufträgen)", async () => {
  const db = fakeDb(); seed(db, 2);
  const doc0 = db.doc.bind(db); db.doc = (p) => { const d = doc0(p); return p === "lessons/l1" ? { ...d, delete: async () => { throw { code: "unavailable" }; } } : d; };
  const store = createStore(db, { now: NOW });
  await assert.rejects(store.deleteLesson("l1"), { code: "unavailable" });
  for (const k of ["lessons/l1", "progress/l1", "map/l1", "extras/l1", "edges/l0_l1"]) assert.ok(db.data.has(k), k);
});

const hOf = (doc) => (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null)); return n; };
test("L2: das Sammel-Löschen holt den Stand einmal (begin), gibt ihn jedem Löschen mit und meldet das Ende (end) auch im Fehlerfall", async () => {
  const doc = makeDom().document, box = doc.createElement("div"); doc.body.appendChild(box);
  const log = []; let fail = null;
  const bulk = createBulkDelete({ h: hOf(doc), box, remove: async (id, known) => { if (id === fail) throw { code: "unavailable" }; log.push(`remove ${id} ${known}`); }, begin: async () => { log.push("begin"); return "K"; }, end: () => log.push("end"), after: () => log.push("after") });
  for (const id of ["a", "b"]) bulk.toggle(id);
  log.length = 0;
  box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click();
  await waitFor(() => !bulk.busy());
  assert.deepEqual(log, ["begin", "remove a K", "remove b K", "end", "after"]);
  // Fehler mittendrin: end kommt trotzdem
  bulk.toggle("c"); bulk.toggle("d"); fail = "d"; log.length = 0;
  box.querySelector('[data-act="delete-picked"]').click(); box.querySelector('[data-act="delete-confirm"]').click();
  await waitFor(() => !bulk.busy());
  assert.deepEqual(log, ["begin", "remove c K", "end", "after"]);
  // begin scheitert: es wird trotzdem gelöscht, jede Lektion liest dann selbst
  const box2 = doc.createElement("div"); doc.body.appendChild(box2); const log2 = [];
  const bulk2 = createBulkDelete({ h: hOf(doc), box: box2, remove: async (id, known) => { log2.push(`remove ${id} ${known}`); }, begin: async () => { throw { code: "unavailable" }; }, end: () => log2.push("end") });
  bulk2.toggle("a"); box2.querySelector('[data-act="delete-picked"]').click(); box2.querySelector('[data-act="delete-confirm"]').click();
  await waitFor(() => !bulk2.busy());
  assert.deepEqual(log2, ["remove a null", "end"]);
});

async function boot(db) {
  db.data.set("settings/main", { autoPlay: false, voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick(60);
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}

test("L2: «Alle Lektionen löschen» in der App: Kanten und Warteschlange einmal gelesen, ein Abgleich am Schluss, alles weg", async () => {
  const db = fakeDb(); seed(db, 12);
  db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l3", status: "open" });
  const c = counted(db);
  const { win, $, $$ } = await boot(db);
  try {
    $('[data-act="tidy"]').click(); await waitFor(() => $('[data-act="delete-all"]') && !$('[data-act="delete-all"]').hidden);
    $('[data-act="delete-all"]').click(); await waitFor(() => $('[data-act="delete-all-skip"]'));
    $('[data-act="delete-all-skip"]').click(); await waitFor(() => $('[data-act="delete-all-sure"]'));
    const sure = $('[data-act="delete-all-sure"]'); sure.checked = true; sure.dispatchEvent(new win.Event("change"));
    c.coll = {}; c.snaps = 0; c.deleted.length = 0;
    $('[data-act="delete-confirm"]').click();
    await waitFor(() => ![...db.data.keys()].some((k) => k.startsWith("lessons/")) && !/werden gelöscht/.test(win.document.body.textContent), { timeout: 8000 });
    await tick(50);
    assert.equal(c.coll.queue, 1, JSON.stringify(c.coll));
    assert.ok(c.coll.edges <= 3, JSON.stringify(c.coll)); // einmal für das Löschen, dazu das Neuzeichnen am Schluss
    assert.equal(c.snaps, 12); // die Datenbank meldet jede Änderung …
    assert.deepEqual([...db.data.keys()].filter((k) => !k.startsWith("settings/")), []);
    assert.equal(new Set(c.deleted).size, c.deleted.length);
    assert.match(win.document.body.textContent, /12 Lektionen gelöscht\./);
    assert.equal($$("svg.map .node").length, 0);
    // … danach läuft der Abgleich wieder: eine neue Lektion aus einem anderen Fenster erscheint
    await db.doc("lessons/neu").set({ ...sampleLesson(), id: "neu", title: "Neu da" });
    await waitFor(() => $$("svg.map .node").length === 1);
  } finally { win.close(); }
});

test("L2: Löschen mit «Rückgängig» geht weiter: ohne Rückgängig ist die Lektion samt Zubehör weg, mit bleibt sie", async () => {
  const db = fakeDb(); seed(db, 3);
  const { win, $, $$ } = await boot(db);
  try {
    $('svg.map .node[data-id="l2"]').dispatchEvent(new win.KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    await waitFor(() => !db.data.has("lessons/l2"), { timeout: 4000 });
    await waitFor(() => ![...db.data.keys()].some((k) => /l2/.test(k)));
    await waitFor(() => $$("svg.map .node").length === 2);
  } finally { win.close(); }
  const db2 = fakeDb(); seed(db2, 3);
  db2.data.set("settings/main", { autoPlay: false, voice: "off" });
  const win2 = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db: db2, sample: fakeSample([]) })[n] ?? null }, document: win2.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 60000 });
  await tick(60);
  try {
    win2.document.querySelector('svg.map .node[data-id="l2"]').dispatchEvent(new win2.KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    await waitFor(() => win2.document.querySelector(".undo-stack button"));
    await waitFor(() => win2.document.querySelectorAll("svg.map .node").length === 2);
    win2.document.querySelector(".undo-stack button").click();
    await waitFor(() => win2.document.querySelectorAll("svg.map .node").length === 3);
    assert.ok(db2.data.has("lessons/l2") && db2.data.has("edges/l1_l2"));
  } finally { win2.close(); }
});
