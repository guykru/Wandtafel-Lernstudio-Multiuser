// Siebte Prüfung: «Gründlich» – dasselbe Thema zweimal, und ein Task, den dieses Fenster nicht starten kann.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { EN } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const NOW = () => new Date("2026-12-06T09:00:00Z");
async function boot({ settings = {}, caps = {}, answers = [] } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", mapHeader: "full", ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const sample = fakeSample(answers); const calls = sample.calls;
  await startApp({ claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick(60);
  return { win, db, calls, $: (s) => win.document.querySelector(s) };
}
const queued = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
const submit = (win, $, topic) => { $("#new-topic").value = topic; $("#new-form").dispatchEvent(new win.Event("submit", { cancelable: true })); };

test("«Gründlich»: dasselbe Thema wartet schon – Rückfrage statt eines zweiten Auftrags", async () => {
  const mcp = { callTool: async () => ({}) };
  const { win, db, $ } = await boot({ settings: { newLessons: "thorough", queueTask: "trig_abcdefgh" }, caps: { mcp } });
  submit(win, $, "Kubernetes");
  await waitFor(() => queued(db).length === 1 && $("#new-topic").value === "");
  await waitFor(() => /Lauf|Warteschlange/.test($("#new-msg").textContent));
  submit(win, $, "kubernetes");
  await waitFor(() => /läuft schon eine Recherche/.test($("#new-msg").textContent));
  assert.equal(queued(db).length, 1, "kein zweiter Auftrag ohne Rückfrage");
  const again = $('#new-msg [data-act="dup-create"]');
  assert.equal(win.document.activeElement, again, "Fokus auf dem Knopf");
  again.click();
  await waitFor(() => queued(db).length === 2);
});

test("«Gründlich», Task eingetragen, aber ohne Connector und «Nur von Hand»: Schnellversion mit Hinweis statt eines liegenbleibenden Auftrags", async () => {
  const { win, db, calls, $ } = await boot({ settings: { newLessons: "thorough", queueTask: "trig_abcdefgh" }, answers: [JSON.stringify(sampleLesson())] });
  submit(win, $, "Kubernetes");
  await waitFor(() => calls.length >= 1);
  assert.equal(queued(db).length, 0);
});

test("«Gründlich», ohne Connector, aber «Automatisch»: der Auftrag wartet auf den geplanten Lauf", async () => {
  const { win, db, calls, $ } = await boot({ settings: { newLessons: "thorough", queueTask: "trig_abcdefgh", taskAuto: true } });
  submit(win, $, "Kubernetes");
  await waitFor(() => queued(db).length === 1);
  assert.equal(calls.length, 0);
});

test("Englisch: die neuen Texte sind übersetzt", () => {
  const en = EN;
  for (const t of ["Zu diesem Thema läuft schon eine Recherche. Die Lektion erscheint von selbst.", "Trotzdem nochmals recherchieren", "Der Recherche-Task lässt sich in diesem Fenster nicht starten: Es entsteht die Schnellversion."]) assert.ok(en.get(t), t);
});
