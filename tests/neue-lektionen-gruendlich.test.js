// Einstellung «Neue Lektionen: Schnell / Gründlich» (Guy, 6.12.2026): ein Thema aus dem Feld «Neue Lektion»
// entsteht entweder sofort als Schnellversion oder geht gleich als Recherche-Auftrag an den Task.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { DEFAULT_SETTINGS, createStore } from "../src/store.js";
import { EN } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const NOW = () => new Date("2026-12-06T09:00:00Z");
async function boot({ settings = {}, caps = {} } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", mapHeader: "full", ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const sample = fakeSample([]); const calls = sample.calls;
  await startApp({ claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick(60);
  return { win, db, calls, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const go = (win, hash) => { win.location.hash = hash; win.dispatchEvent(new win.HashChangeEvent("hashchange")); };
const queued = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);

test("Standard ist «Schnell»; die Sicherung nimmt nur gültige Werte", async () => {
  assert.equal(DEFAULT_SETTINGS.newLessons, "quick");
  const db = fakeDb(); const store = createStore(db);
  await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [], settings: { newLessons: "<script>" } });
  assert.notEqual(db.data.get("settings/main")?.newLessons, "<script>");
  await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [], settings: { newLessons: "thorough" } });
  assert.equal(db.data.get("settings/main").newLessons, "thorough");
});

test("Einstellungen: Wahl unter «Neue Lektionen», gespeichert", async () => {
  const { win, db, $ } = await boot();
  go(win, "#profil"); await waitFor(() => $("#set-new-mode"));
  const group = $("#set-new");
  assert.ok(group.contains($("#set-new-mode")));
  assert.deepEqual([...$("#set-new-mode").options].map((o) => o.value), ["quick", "thorough"]);
  assert.equal($("#set-new-mode").value, "quick");
  $("#set-new-mode").value = "thorough";
  $("#set-new-mode").dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => db.data.get("settings/main")?.newLessons === "thorough");
});

test("«Gründlich»: ein Thema geht als Recherche-Auftrag in die Warteschlange, ohne Claude-Aufruf in der App", async () => {
  const mcp = { callTool: async () => ({}) };
  const { win, db, calls, $ } = await boot({ settings: { newLessons: "thorough", queueTask: "trig_abcdefgh" }, caps: { mcp } });
  $("#new-topic").value = "Kubernetes";
  $("#new-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await waitFor(() => queued(db).length === 1);
  const [item] = queued(db);
  assert.equal(item.type, "research");
  assert.equal(item.topic, "Kubernetes");
  assert.equal(item.first, true);
  assert.equal(item.lessonId, undefined);
  assert.equal(calls.length, 0, "keine Schnellversion");
  await waitFor(() => /In der Warteschlange/.test($("#new-msg").textContent));
  assert.equal($("#new-topic").value, "");
});

test("«Gründlich» ohne eingetragenen Task: Schnellversion wie bisher, mit Hinweis", async () => {
  const { win, db, $ } = await boot({ settings: { newLessons: "thorough" } });
  $("#new-topic").value = "Kubernetes";
  $("#new-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await tick(120);
  assert.equal(queued(db).length, 0);
});

test("«Gründlich»: eigener Text bleibt eine Schnellversion aus dem Text", async () => {
  const mcp = { callTool: async () => ({}) };
  const { win, db, $ } = await boot({ settings: { newLessons: "thorough", queueTask: "trig_abcdefgh" }, caps: { mcp } });
  $("#new-topic").value = "Notizen";
  $("#new-text").value = "Ein kurzer eigener Text.";
  $("#new-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await tick(120);
  assert.equal(queued(db).length, 0);
});

test("«Schnell» (Standard): kein Auftrag in der Warteschlange", async () => {
  const mcp = { callTool: async () => ({}) };
  const { win, db, $ } = await boot({ settings: { queueTask: "trig_abcdefgh" }, caps: { mcp } });
  $("#new-topic").value = "Kubernetes";
  $("#new-form").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await tick(120);
  assert.equal(queued(db).length, 0);
});

test("Englisch: die neuen Texte sind übersetzt", () => {
  for (const t of ["Neue Lektion zu einem Thema", "Schnell: sofort als Schnellversion", "Gründlich: gleich recherchieren",
    "Schnell: Claude schreibt die Lektion sofort aus seinem Wissen. Gründlich: Der Recherche-Task sucht gleich aktuelle Quellen, das dauert einige Minuten. Bilder, eigener Text und PDF entstehen wie bisher. Ohne eingetragenen Recherche-Task entsteht die Schnellversion; ebenso, wenn er sich in diesem Fenster nicht starten lässt und auf «Nur von Hand» steht.", "Kein Recherche-Task eingetragen: Es entsteht die Schnellversion.", "Wer lieber gleich recherchiert, stellt unter Einstellungen → Neue Lektionen «Gründlich» ein: Dann geht ein Thema direkt an den Recherche-Task."]) assert.ok(EN.has(t), t);
});
