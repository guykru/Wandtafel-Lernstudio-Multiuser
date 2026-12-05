// Siebte Prüfung, Teil Daten (30.11.2026): Fortschritt und Extras zwischen Fenstern, Einlesen, Englisch, Task-Text, Warteschlange, Sicherheit. Befunde mit Tests.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { imageAssetIds } from "../src/schema.js";
import { addCard, removeCard } from "../src/extras.js";
import { cardKey } from "../src/review.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const NOW = () => new Date("2026-11-30T09:00:00Z");
// Langsame db: jeder Zugriff wartet ein paar Millisekunden, so verschränken sich zwei Fenster wie in echt
function slow(db) {
  const w = (f) => async (...a) => { await tick(Math.random() * 5); return f(...a); };
  return { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { get: w(d.get), set: w(d.set), update: w(d.update), delete: w(d.delete), acquire: w(d.acquire) }; } };
}
// db ohne acquire (ältere db): nur Lesen und Schreiben
const noLock = (db, hooks = {}) => ({ collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { get: d.get, set: d.set, update: hooks.update ? (v) => hooks.update(p, v, d) : d.update, delete: d.delete }; } });

// ---------- D1: zwei Fenster markieren fast gleichzeitig verschiedene Schritte ----------
test("Prüfung 7/D1: zwei Fenster markieren gleichzeitig verschiedene Schritte: beide bleiben", async () => {
  for (let i = 0; i < 2; i++) {
    const db = fakeDb(), A = createStore(slow(db), { now: NOW }), B = createStore(slow(db), { now: NOW });
    await A.markSeen("l1", 0);
    await Promise.all([A.markSeen("l1", 1), B.markSeen("l1", 2)]);
    assert.deepEqual(db.data.get("progress/l1").seen, [0, 1, 2]);
  }
});
test("Prüfung 7/D1: ohne acquire: überschreibt ein anderes Fenster «seen» gleich nach dem eigenen update, wird die Vereinigung nachgetragen", async () => {
  const db = fakeDb(); let other = true;
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "" }); // bestehende Daten: seen als Array
  const wrapped = noLock(db, { async update(p, v, d) { await d.update(v); if (other && p === "progress/l1") { other = false; await d.update({ seen: [0, 2] }); } } });
  await createStore(wrapped, { now: NOW }).markSeen("l1", 1);
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1, 2]);
});

// ---------- D2: moveCardState überschreibt gleichzeitige Änderungen nicht ----------
test("Prüfung 7/D2: moveCardState und markSeen eines anderen Fensters gleichzeitig: beides bleibt", async () => {
  const db = fakeDb(); let bDone = false, armed = false;
  const A0 = createStore(db, { now: NOW });
  await A0.rateCard("l1", "c_0000abcd", true); await A0.markSeen("l1", 0);
  // A schreibt erst, wenn B fertig ist (oder nach 300 ms): ohne Schutz überschriebe A dann B
  const wrappedA = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d, async set(v) { if (armed && p === "progress/l1") await Promise.race([waitFor(() => bDone, { timeout: 300 }).catch(() => {}), tick(300)]); return d.set(v); },
    async update(v) { if (armed && p === "progress/l1") await Promise.race([waitFor(() => bDone, { timeout: 300 }).catch(() => {}), tick(300)]); return d.update(v); } }; } };
  const A = createStore(wrappedA, { now: NOW }), B = createStore(db, { now: NOW });
  armed = true;
  const a = A.moveCardState("l1", "c_0000abcd", "c_1111abcd");
  await tick(5);
  await Promise.all([a, B.markSeen("l1", 3).then(() => { bDone = true; })]);
  const p = (await B.listProgress({ fresh: true })).l1;
  assert.deepEqual(p.seen, [0, 3]);
  assert.deepEqual(Object.keys(p.cards), ["c_1111abcd"]);
});
test("Prüfung 7/D2: ohne acquire: moveCardState schreibt nur die Karten (kein ganzes Dokument)", async () => {
  const db = fakeDb(); const sets = [];
  db.data.set("progress/l1", { lessonId: "l1", seen: [1], lastVisit: "x", cards: { c_0000abcd: { box: 3, due: "2026-12-05T00:00:00.000Z" } } });
  const wrapped = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { get: d.get, update: d.update, delete: d.delete, async set(v) { sets.push(p); return d.set(v); } }; } };
  const s = createStore(wrapped, { now: NOW });
  assert.equal(await s.moveCardState("l1", "c_0000abcd", "c_1111abcd"), true);
  assert.deepEqual(sets, []);
  const p = (await s.listProgress({ fresh: true })).l1;
  assert.deepEqual(Object.keys(p.cards), ["c_1111abcd"]); assert.equal(p.cards.c_1111abcd.box, 3); assert.deepEqual(p.seen, [1]);
});

// ---------- D3: mit acquire geht beim gleichzeitigen Anlegen nichts verloren ----------
test("Prüfung 7/D3: mit acquire: drei Schreiber legen gleichzeitig an, nichts geht verloren", async () => {
  const db = fakeDb(), A = createStore(slow(db), { now: NOW }), B = createStore(slow(db), { now: NOW });
  await Promise.all([A.rateCard("l1", "c_0000abcd", true), B.rateCard("l1", "c_1111abcd", false), B.markSeen("l1", 4)]);
  const p = db.data.get("progress/l1");
  assert.deepEqual(Object.keys(p.cards).sort(), ["c_0000abcd", "c_1111abcd"]);
  assert.deepEqual(p.seen, [4]);
});
test("Prüfung 7/D3: die Doku nennt die Grenze ohne acquire ehrlich", async () => {
  const { readFileSync } = await import("node:fs");
  const doc = readFileSync(new URL("../docs/Technik-und-Verlauf.md", import.meta.url), "utf8");
  assert.match(doc, /ohne `acquire`[^\n]*nicht sicher/i);
});

// ---------- D4: verzögerte Prüfung der Extras holt keine gelöschte Karte zurück ----------
test("Prüfung 7/D4: hinzufügen und gleich wieder löschen; verzögerte Prüfungen in umgekehrter Reihenfolge holen die Karte nicht zurück", async () => {
  const db = fakeDb(), pending = [];
  const A = createStore(db, { now: NOW, later: (fn) => pending.push(fn) });
  await A.changeExtras("l1", (x) => addCard(x, [], "Neu", "B"));
  await A.changeExtras("l1", (x) => removeCard(x, [], cardKey({ front: "Neu" })));
  await pending[1](); await pending[0]();
  assert.equal((await A.getExtras("l1")).cards.length, 0);
});
test("Prüfung 7/D4: zweimal hinzufügen, Prüfungen später: keine Doppelten", async () => {
  const db = fakeDb(), pending = [];
  const A = createStore(db, { now: NOW, later: (fn) => pending.push(fn) });
  await A.changeExtras("l1", (x) => addCard(x, [], "Eins", "B"));
  await A.changeExtras("l1", (x) => addCard(x, [], "Zwei", "B"));
  db.data.set("extras/l1", { lessonId: "l1", notes: [], cards: [{ front: "Zwei", back: "B" }], hidden: [], quiz: [], quizSig: "" }); // ein anderes Fenster hat «Eins» gelöscht
  for (const f of pending) await f();
  assert.deepEqual((await A.getExtras("l1")).cards.map((c) => c.front), ["Zwei"]);
});
test("Prüfung 7/D4: fehlt die eigene, jüngste Änderung im Stand, trägt die verzögerte Prüfung sie nach", async () => {
  const db = fakeDb(), pending = [];
  const A = createStore(db, { now: NOW, later: (fn) => pending.push(fn) });
  await A.changeExtras("l1", (x) => addCard(x, [], "Eins", "B"));
  db.data.set("extras/l1", { lessonId: "l1", notes: [], cards: [{ front: "Fremd", back: "B" }], hidden: [], quiz: [], quizSig: "" });
  await pending[0]();
  assert.deepEqual((await A.getExtras("l1")).cards.map((c) => c.front).sort(), ["Eins", "Fremd"]);
});

// ---------- D5: Lektion aus der Datei ohne Fortschritt-Eintrag ----------
test("Prüfung 7/D5: Einlesen ohne Fortschritt in der Datei leert die gesehenen Schritte, der Kartenstand bleibt", async () => {
  const db = fakeDb(), s = createStore(db, { now: NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2, 3, 4], lastVisit: "2026-11-29T00:00:00Z", cards: { c_0000abcd: { box: 2, due: "2026-12-02T00:00:00.000Z" } } });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zwei" });
  db.data.set("progress/l2", { lessonId: "l2", seen: [0, 1], lastVisit: "x" });
  await s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "l1", title: "Andere Fassung" }, { ...sampleLesson(), id: "l2", title: "Zwei" }], progress: [] });
  const p = db.data.get("progress/l1");
  assert.deepEqual(p.seen, []); assert.ok(p.cards.c_0000abcd, "Kartenstand bleibt");
  assert.equal(db.data.get("progress/l2"), undefined, "ohne Kartenstand fällt der Fortschritt weg");
});

// ---------- D7: Sicherung nimmt erledigte Prüfaufträge mit offenem Ergebnis mit ----------
test("Prüfung 7/D7: exportAll sichert erledigte Prüfaufträge, deren Ergebnis noch nicht übernommen ist; Einlesen bringt es in die Lektion", async () => {
  const db = fakeDb(), s = createStore(db, { now: NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result: { issues: [{ title: "Neues Problem", detail: "D", since: "2026-11" }], requirements: [], pitfalls: [], sources: [{ title: "Known Issues", url: "https://learn.microsoft.com/b" }] } });
  db.data.set("queue/q2", { id: "q2", type: "research", topic: "X", status: "done" });
  const dump = await s.exportAll();
  assert.deepEqual(dump.queue.map((q) => q.id), ["q1"]);
  const db2 = fakeDb(), s2 = createStore(db2, { now: NOW });
  await s2.importAll(JSON.parse(JSON.stringify(dump)));
  assert.equal(db2.data.get("queue/q1")?.status, "done");
  assert.deepEqual(await s2.applyChecks(), ["l1"]);
  assert.equal(db2.data.get("lessons/l1").issues[0].title, "Neues Problem");
});

// ---------- S1: Bild-Kennungen nur mit erlaubten Zeichen ----------
test("Prüfung 7/S1: imageAssetIds lässt nur gültige Kennungen durch", () => {
  const l = sampleLesson();
  l.steps[0].image = { assetId: "../../x?a=1" }; l.steps[1].image = { assetId: "asset001" }; l.steps[2].image = { assetId: 42 };
  assert.deepEqual(imageAssetIds(l), ["asset001"]);
});

// ---------- S2: Obergrenzen beim Einlesen ----------
test("Prüfung 7/S2: zu grosse Sicherung wird mit klarer Meldung abgelehnt, nichts wird geschrieben", async () => {
  for (const extra of [{ lessons: Array.from({ length: 2001 }, (_, i) => ({ ...sampleLesson(), id: "x" + i })) },
    { edges: Array.from({ length: 10001 }, () => ({ from: "l1", to: "l2" })) }, { extras: Array.from({ length: 2001 }, () => ({ id: "l1" })) }]) {
    const db = fakeDb(), s = createStore(db, { now: NOW });
    await assert.rejects(s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "l1" }], ...extra }),
      (e) => e.code === "bad_backup" && /2000 Lektionen/.test(e.message));
    assert.equal(db.writes, 0);
  }
});

// ---------- App-Tests (Warteschlange, Einstellungen, Karte) ----------
import { startApp } from "../src/app.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { createQueueRunner } from "../src/queue-run.js";
import { extractPdfText } from "../src/sources.js";
import { readFileSync } from "node:fs";
import { makeDom } from "./dom.js";
import { fakeSample, noWait } from "./fakes.js";
async function boot({ db = fakeDb(), settings = { autoPlay: false, voice: "off", mapHeader: "full" }, caps = {}, url } = {}) {
  if (!db.data.has("lessons/l1")) db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  if (settings) db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', url ? { url } : {});
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick(60);
  return { win, db, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const go = (win, hash) => { win.location.hash = hash; win.dispatchEvent(new win.HashChangeEvent("hashchange")); };

// ---------- D6: Englisch ----------
test("Prüfung 7/D6: Fehlertext eines Eintrags der Warteschlange steht in einem eigenen Element und wird übersetzt", async () => {
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", topic: "Thema", status: "error", error: "Das Ergebnis der Prüfung war unbrauchbar.", createdAt: "2026-11-30T08:00:00Z" });
  const { $ } = await boot({ db, settings: { autoPlay: false, voice: "off", uiLanguage: "en", mapHeader: "full" } });
  await waitFor(() => $(".queue-error"));
  assert.equal($(".queue-error").textContent, "The result of the check was unusable.");
  assert.match($(".queue").textContent, /Thema – error:/);
  assert.doesNotMatch($(".queue").textContent, /Fehler|Ergebnis/);
});
test("Prüfung 7/D6: «In der Warteschlange.» ist übersetzt; «Heute fällig» mit sauberer Einzahl und Mehrzahl", () => {
  assert.equal(EN.get("In der Warteschlange."), "In the queue.");
  const tr = (s) => { for (const [re, to] of EN_PATTERNS) { const m = s.match(re); if (m) return to.replace(/\$(\d)/g, (_, d) => m[Number(d)]); } return null; };
  assert.equal(tr("Heute fällig: 1 Karte · ca. 1 Min."), "Due today: 1 card · approx. 1 min.");
  assert.equal(tr("Heute fällig: 3 Karten · ca. 2 Min."), "Due today: 3 cards · approx. 2 min.");
});

// ---------- D7: Task-Text ----------
test("Prüfung 7/D7: Task-Text nennt guide/guideVia als optional; ein Lauf bearbeitet nur einen Auftrag, «url und pdf zuletzt» entfällt (4.12.2026)", () => {
  const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(prompt, /genau einen Auftrag/);
  assert.doesNotMatch(prompt, /bearbeitest du erst, wenn kein offener Eintrag eines anderen type/);
  const format = prompt.slice(prompt.indexOf("Format der Lektion"));
  assert.match(format, /Optional in "practice": "guide"[^\n]*"guideVia"/);
});

// ---------- V1: zweiter Auftrag während des ersten Starts ----------
test("Prüfung 7/V1: kommt ein Auftrag, während der erste Start noch läuft, folgt der versprochene zweite Lauf", async () => {
  let t = 0, release; const timers = [], calls = [];
  const mcp = { callTool: async () => { calls.push(t); if (calls.length === 1) await new Promise((r) => { release = r; }); } };
  const r = createQueueRunner({ mcp, task: { server: "s", tool: "f" }, taskId: () => "trig_abcdef", now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), timeoutMs: 1e9 });
  const first = r.soon();
  t = 1000; const second = r.soon(); // wartet seit der Prüfung 5.12. Abend auf das Ergebnis des ersten Starts
  await waitFor(() => release); t = 3000; release(); assert.equal(await first, "started"); assert.equal(await second, "queued");
  await waitFor(() => timers.length === 1);
  for (const x of timers.splice(0)) { t = Math.max(t, x.at); await x.fn(); }
  assert.equal(calls.length, 2);
});
test("Prüfung 7/V1: ist der Folgestart wieder zu früh, wird genau einmal neu geplant", async () => {
  let t = 0; const timers = [], calls = [];
  const r = createQueueRunner({ mcp: { callTool: async () => { calls.push(t); } }, task: { server: "s", tool: "f" }, taskId: () => "trig_abcdef", now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }) });
  await r.soon(); t = 1000; await r.soon();
  const [x] = timers.splice(0); t = 60000; await x.fn(); // zu früh (z. B. Uhr verstellt): wieder «recent»
  assert.equal(timers.length, 1, "einmal neu geplant");
  const [y] = timers.splice(0); t = Math.max(t, y.at); await y.fn();
  assert.equal(calls.length, 2); assert.equal(timers.length, 0);
});

// ---------- V2: Task-ID in zwei Fenstern ----------
test("Prüfung 7/V2: neue Task-ID in Fenster A: B startet sie, ohne die alte zum Bestätigen anzubieten", async () => {
  const calls = []; const mcp = { callTool: async (s, t, a) => { calls.push(a.trigger_id); return {}; } };
  const db = fakeDb();
  const settings = { autoPlay: false, voice: "off", queueTask: "trig_alt12345", mapHeader: "full" };
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "Foo", status: "open", createdAt: "2026-11-30T08:00:00Z" });
  const A = await boot({ db, settings, caps: { mcp }, url: "https://example.test/" });
  const B = await boot({ db, settings: null, caps: { mcp }, url: "https://example.test/" });
  for (const w of [A.win, B.win]) w.localStorage.setItem("wandtafel.queueTask", "trig_alt12345");
  go(A.win, "#profil"); await waitFor(() => A.$("#set-queue-task"));
  const f = A.$("#set-queue-task"); f.value = "trig_neu12345"; f.dispatchEvent(new A.win.Event("change", { bubbles: true }));
  await waitFor(() => db.data.get("settings/main").queueTask === "trig_neu12345");
  B.win.localStorage.setItem("wandtafel.queueTask", A.win.localStorage.getItem("wandtafel.queueTask")); // gleiches Gerät, gleicher localStorage
  B.$('[data-act="run-queue"]').click();
  await waitFor(() => calls.length === 1);
  assert.deepEqual(calls, ["trig_neu12345"]);
  go(B.win, "#profil"); await waitFor(() => B.$("#set-queue-task"));
  assert.equal(B.$("#set-queue-task").value, "trig_neu12345");
  assert.equal(B.$('[data-act="confirm-task"]'), null);
});
test("Prüfung 7/V2: beim Bestätigen stehen bisher gemerkte und neue ID nebeneinander", async () => {
  const { win, $ } = await boot({ settings: { autoPlay: false, voice: "off", queueTask: "trig_fremd123" }, url: "https://example.test/" });
  win.localStorage.setItem("wandtafel.queueTask", "trig_eigen123");
  go(win, "#profil"); await waitFor(() => $('[data-act="confirm-task"]'));
  const t = $("#set-queue-task-confirm").textContent;
  assert.match(t, /Bisher auf diesem Gerät: trig_eigen123/); assert.match(t, /Neu in den Einstellungen: trig_fremd123/);
});

// ---------- V3: «Tafel aufräumen» nur einmal gleichzeitig ----------
test("Prüfung 7/V3: während «Tafel aufräumen» speichert, ist der Knopf gesperrt und zeigt einen Hinweis; kein zweiter Lauf", async () => {
  const db = fakeDb(); let slowMap = false, sets = 0;
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zwei" });
  const wrapped = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d, async set(v) { if (slowMap && p.startsWith("map/")) { sets++; await tick(40); } return d.set(v); } }; } };
  wrapped.data = db.data;
  const { $ } = await boot({ db: wrapped });
  slowMap = true;
  $('[data-act="arrange"]').click(); $('[data-act="arrange-confirm"]').click();
  await waitFor(() => sets === 1);
  assert.equal($('[data-act="arrange"]').disabled, true);
  assert.match($("#map-arrange-box").textContent, /Die Tafel wird aufgeräumt/);
  $('[data-act="arrange"]').click();
  assert.equal($('[data-act="arrange-confirm"]'), null, "keine zweite Rückfrage");
  await waitFor(() => !$('[data-act="arrange"]').disabled, { timeout: 3000 });
  assert.equal(sets, 2);
  assert.equal($("#map-arrange-box").textContent, "");
});

// ---------- V4: Fehler bei «Nochmals versuchen»/«Entfernen» bei der Warteschlange ----------
test("Prüfung 7/V4: Fehler von «Nochmals versuchen» erscheint bei der Warteschlange, nicht oben", async () => {
  const db = fakeDb(); let fail = false;
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "Foo", status: "error", error: "x", createdAt: "2026-11-30T08:00:00Z" });
  const wrapped = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d, async set(v) { if (fail && p.startsWith("queue/")) throw { code: "failed" }; return d.set(v); } }; } };
  wrapped.data = db.data;
  const { $ } = await boot({ db: wrapped });
  fail = true;
  await waitFor(() => $('[data-act="queue-retry"]'));
  $('[data-act="queue-retry"]').click();
  await waitFor(() => $("#queue-msg").textContent !== "");
  assert.equal($("#new-msg").textContent, "");
});

// ---------- S3: PDF-Grenzen ----------
test("Prüfung 7/S3: PDF über 50 MB oder über 500 Seiten wird abgelehnt, bevor alles gelesen wird", async () => {
  let read = 0, pages = 0;
  const big = { size: 51 * 1024 * 1024, arrayBuffer: async () => { read++; return new ArrayBuffer(4); } };
  await assert.rejects(extractPdfText(big, { pdfjs: {} }), (e) => e.code === "too_big" && /50 MB/.test(e.message));
  assert.equal(read, 0);
  const many = { getDocument: () => ({ promise: Promise.resolve({ numPages: 501, getPage: async () => { pages++; return { getTextContent: async () => ({ items: [] }) }; } }) }) };
  await assert.rejects(extractPdfText({ size: 1000, arrayBuffer: async () => new ArrayBuffer(4) }, { pdfjs: many }), (e) => e.code === "too_many_pages" && /500/.test(e.message));
  assert.equal(pages, 0);
});

// ---------- Nachprüfung 7 ----------
test("Nachprüfung 7/1: dauert das Schreiben länger als die Sperre (1,2 s), geht kein Schritt verloren", async () => {
  const db = fakeDb(); db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "" });
  const lag = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p);
    return { get: async () => { await tick(50); return d.get(); }, set: async (v) => { await tick(1200); return d.set(v); }, update: async (v) => { await tick(1200); return d.update(v); }, delete: d.delete, acquire: d.acquire }; } };
  const A = createStore(lag, { now: NOW }), B = createStore(lag, { now: NOW });
  await Promise.all([A.markSeen("l1", 1), tick(20).then(() => B.markSeen("l1", 2))]);
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1, 2]);
});
test("Nachprüfung 7/1: gilt die Sperre vor dem Schreiben nicht mehr sicher (Lesen zu lang, Verlängerung abgelehnt), wird frisch gelesen und vereinigt", async () => {
  const db = fakeDb(); db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "" });
  let gets = 0, n = 0; // das 2. Lesen ist das unter der Sperre (das 1. die Vorprüfung)
  const wrapped = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d,
    async acquire(o) { if (n++ === 0) return d.acquire(o); return { acquired: false }; }, // Verlängerung abgelehnt: ein anderes Fenster hat sie
    async get() { const snap = await d.get(); if (p === "progress/l1" && ++gets === 2) { await d.update({ seen: [0, 2] }); await tick(800); } return snap; } }; } };
  await createStore(wrapped, { now: NOW }).markSeen("l1", 1);
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1, 2]);
});
test("Nachprüfung 7/2: hängt acquire, wird nach rund 2,5 s ohne Sperre geschrieben; weitere Schreibvorgänge warten nicht erneut", async () => {
  const db = fakeDb();
  const hang = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d, acquire: () => new Promise(() => {}) }; } };
  const s = createStore(hang, { now: NOW });
  let t = Date.now(); await s.markSeen("l1", 0); assert.ok(Date.now() - t < 2900, "erstes Schreiben nach dem Zeitlimit");
  t = Date.now(); await s.rateCard("l1", "c_0000abcd", true); assert.ok(Date.now() - t < 400, "zweites Schreiben ohne erneutes Warten");
  const p = db.data.get("progress/l1"); assert.deepEqual(p.seen, [0]); assert.ok(p.cards.c_0000abcd);
});
test("Nachprüfung 7/3: hängt das frische Lesen der Einstellungen, startet der Lauf nach dem Zeitlimit mit dem bekannten Stand", async () => {
  let calls = 0;
  const r = createQueueRunner({ mcp: { callTool: async () => { calls++; } }, task: { server: "s", tool: "t" }, taskId: () => "trig_abcdef", now: () => Date.now(), before: () => new Promise(() => {}), beforeMs: 100 });
  assert.equal(await r.soon(), "started"); assert.equal(calls, 1);
});
test("Nachprüfung 7/3: hängt das Lesen der Einstellungen beim Öffnen, erscheinen sie trotzdem", async () => {
  const db = fakeDb(); let stuck = false;
  const wrapped = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d, get: () => (stuck && p === "settings/main" ? new Promise(() => {}) : d.get()) }; } };
  wrapped.data = db.data;
  const { win, $ } = await boot({ db: wrapped });
  stuck = true;
  go(win, "#profil");
  await waitFor(() => $("#set-queue-task"), { timeout: 5000 });
});
test("Nachprüfung 7/4: Einlesen überschreibt keinen bestehenden lokalen Eintrag der Warteschlange", async () => {
  const db = fakeDb(), s = createStore(db, { now: NOW });
  db.data.set("queue/qX", { id: "qX", type: "research", status: "open", topic: "Lokal" });
  await s.importAll({ app: "wandtafel-lernstudio", lessons: [{ ...sampleLesson(), id: "l1" }], queue: [{ id: "qX", type: "check", status: "done", lessonId: "l1", result: { issues: [] } }] });
  assert.deepEqual(db.data.get("queue/qX"), { id: "qX", type: "research", status: "open", topic: "Lokal" });
});
test("Nachprüfung 7/5: Positionen und Fortschritt beim Einlesen je ID nur einmal und höchstens 2000", async () => {
  const db = fakeDb(); const writes = new Map();
  const wrapped = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d, async set(v) { writes.set(p, (writes.get(p) ?? 0) + 1); return d.set(v); } }; } };
  const s = createStore(wrapped, { now: NOW });
  await s.importAll({ app: "wandtafel-lernstudio", lessons: [{ ...sampleLesson(), id: "l1" }],
    map: Array.from({ length: 3000 }, (_, i) => ({ id: "l1", x: i, y: 0 })), progress: Array.from({ length: 3000 }, () => ({ lessonId: "l1", seen: [1] })) });
  assert.equal(writes.get("map/l1"), 1); assert.equal(writes.get("progress/l1"), 1);
});
test("Nachprüfung 7/6: readSettings liest erst nach einem laufenden patchSettings", async () => {
  const db = fakeDb();
  const slowSet = { collection: db.collection.bind(db), doc(p) { const d = db.doc(p); return { ...d, async set(v) { await tick(80); return d.set(v); } }; } };
  const s = createStore(slowSet, { now: NOW });
  const saving = s.patchSettings({ queueTask: "trig_neu12345" });
  assert.equal((await s.readSettings()).queueTask, "trig_neu12345");
  await saving;
});
