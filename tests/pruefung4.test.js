// Vierte Prüfung der ganzen App (30.11.2026): Befunde und ihre Korrekturen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { classifyInput } from "../src/sources.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const SET = { autoPlay: false, voice: "off" };
function seeded(extra = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix Profile", topic: "FSLogix Profile" });
  db.data.set("settings/main", { ...SET, ...extra });
  return db;
}
async function boot({ db = seeded(), sample = fakeSample([]), now = () => new Date("2026-11-30T09:00:00Z"), undoMs = 10000 } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now, wait: noWait, undoMs });
  await tick();
  return { win, db, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const nodes = (win) => [...win.document.querySelectorAll("svg.map .node")].map((n) => n.getAttribute("data-id")).sort();

// ---------- Landkarte ----------
test("ein langsames älteres Neuzeichnen der Karte überschreibt kein neueres: eine eben gelöschte Lektion kommt nicht zurück", async () => {
  const db = seeded();
  let t = Date.parse("2026-11-30T09:00:00Z"), gate = null;
  const orig = db.collection.bind(db);
  db.collection = (name) => { const c = orig(name); if (name !== "edges") return c; return { ...c, get: async () => { const g = gate; if (g) await g; return c.get(); } }; };
  const { win, $ } = await boot({ db, now: () => new Date(t) });
  let release; gate = new Promise((r) => { release = r; });
  t += 5000;
  await db.doc("lessons/l3").set({ ...sampleLesson(), id: "l3", title: "Dritte" }); await tick(30); // Neuzeichnen, das auf die Datenbank wartet
  gate = null; t += 5000;
  $('svg.map [data-id="l1"] .trash').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  assert.deepEqual(nodes(win), ["l2", "l3"]);
  release(); await tick(40);
  assert.deepEqual(nodes(win), ["l2", "l3"], "das ältere Neuzeichnen bringt l1 nicht zurück");
});
test("Merkliste: eine Änderung liest die gespeicherte Liste frisch – ein Eintrag aus einem anderen Fenster geht nicht verloren", async () => {
  const db = seeded(); db.data.set("settings/later", { items: ["Alpha"] });
  const { win, $$ } = await boot({ db });
  db.data.set("settings/later", { items: ["Alpha", "Aus Fenster B"] });
  $$('[data-act="later-remove"]')[0].click(); await tick(40);
  assert.deepEqual(db.data.get("settings/later").items, ["Aus Fenster B"]);
  assert.ok(win.document.activeElement && win.document.activeElement !== win.document.body, "der Fokus fällt nicht auf die Seite");
});
test("ein Thema auf der Merkliste erscheint nicht noch einmal als Tipp", async () => {
  const db = seeded(); db.data.set("settings/later", { items: ["Windows 365"] });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", next: [{ topic: "Windows 365", why: "Alternative." }, { topic: "Intune", why: "Geräte." }] });
  const { $$ } = await boot({ db });
  assert.deepEqual($$("#tips .tip-title").map((n) => n.textContent), ["Intune"]);
});
test("die letzte Lektion mit der Tastatur löschen: der Fokus geht ins Themenfeld der offenen Eingabe", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", SET);
  const { win, $ } = await boot({ db });
  const g = $('svg.map [data-id="l1"]'); g.focus();
  g.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true })); await tick(40);
  assert.equal(win.document.activeElement, $("#new-topic"));
});
test("Lernpfade: hervorgehoben ist der oberste sichtbare offene Pfad", async () => {
  const { renderPaths } = await import("../src/paths-view.js");
  const win = makeDom(); const doc = win.document;
  const h = (tag, a = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(a)) { if (k === "text") el.textContent = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); } for (const c of kids.flat()) if (c) el.append(c); return el; };
  const done = (t) => ({ title: t, done: 2, lessons: [{}, {}], next: null, started: true });
  const box = doc.createElement("section");
  renderPaths(h, box, [done("A"), done("B"), done("C"), { title: "D", done: 0, lessons: [{}, {}], next: { id: "x", title: "X" }, started: false }]);
  assert.equal(box.querySelector(".path-next.primary"), null, "kein Hervorheben einer verborgenen Zeile");
  renderPaths(h, box, [done("A"), { title: "D", done: 0, lessons: [{}, {}], next: { id: "x", title: "X" }, started: false }]);
  assert.ok(box.querySelector(".path-next.primary"));
});

// ---------- Eingabe ----------
test("eine Website-Adresse im Themenfeld wird wie eine Website behandelt", () => {
  assert.deepEqual(classifyInput({ topic: "https://learn.microsoft.com/de-de/windows-365/" }), { route: "queue", queueType: "url", url: "https://learn.microsoft.com/de-de/windows-365/" });
  assert.deepEqual(classifyInput({ topic: "Was ist https?" }), { route: "quick" });
});
test("gemischte Quellen werden abgelehnt statt still verworfen", () => {
  assert.throws(() => classifyInput({ url: "https://a.ch", text: "Text" }), { code: "mixed_sources" });
  assert.throws(() => classifyInput({ url: "https://a.ch", pdfText: "PDF" }), { code: "mixed_sources" });
  assert.throws(() => classifyInput({ text: "Text", pdfText: "PDF" }), { code: "mixed_sources" });
});
