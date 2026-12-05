// Prüfung vom 5.12.2026 (Nachmittag), Abschnitt «Klein»: je Befund ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as rawApp } from "../src/app.js";
import { createUndoDelete } from "../src/undo-delete.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait, fakeTimer } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-05T10:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot({ lessons = { l1: { ...sampleLesson(), id: "l1" } }, settings = {}, db = fakeDb(), caps = {}, hash = "", now = () => NOW, undoMs = 25, extra = {} } = {}) {
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  if (hash) win.location.hash = hash;
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now, wait: noWait, shrink: async (f) => f, undoMs, ...extra });
  const doc = win.document, $ = (s) => doc.querySelector(s);
  return { win, doc, db, $ };
}
const openL1 = async ($, win, id = "l1") => { await waitFor(() => $(`svg.map [data-id="${id}"]`)); $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="next"]')); await tick(10); };
const lostFocus = (doc) => { const a = doc.activeElement; return !a || a === doc.body || !a.isConnected || !!a.closest("[hidden]"); };

// ---------- 1: undo.cancel()/cancelAll() während das Löschen läuft ----------
const mini = () => {
  const win = makeDom('<!DOCTYPE html><body><main id="v" tabindex="-1"></main><div id="bands"></div></body>');
  const doc = win.document, timer = fakeTimer(), removed = [];
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids); return e; };
  let release; const gate = new Promise((r) => { release = r; });
  const u = createUndoDelete({ h, bands: doc.getElementById("bands"), removeLesson: async (id) => { removed.push(id); await gate; }, ms: 10000, timers: timer });
  return { u, timer, removed, release };
};
test("1: cancel() meldet nicht «bleibt», wenn das Löschen schon läuft", async () => {
  const { u, timer, removed, release } = mini();
  u.start("l1", "A");
  timer.advance(10000);
  assert.deepEqual(removed, ["l1"], "das Löschen läuft");
  assert.equal(u.cancel("l1"), false, "zu spät: die Lektion bleibt nicht");
  assert.equal(u.has("l1"), true, "gilt weiter als gelöscht");
  release(); await tick();
  assert.equal(u.has("l1"), false);
});
test("1: cancelAll() lässt laufende Löschungen weiterlaufen und holt nur die vorgemerkten zurück", async () => {
  const { u, timer, release } = mini();
  u.start("l1", "A"); timer.advance(10000); u.start("l2", "B");
  u.cancelAll();
  assert.equal(u.has("l1"), true, "l1 wird gerade gelöscht");
  assert.equal(u.has("l2"), false, "l2 bleibt");
  release(); await tick();
});
