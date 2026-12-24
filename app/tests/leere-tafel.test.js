// Leere Wandtafel: das Feld für das erste Thema muss wirklich sichtbar sein (Fehler seit PR 277, gefunden 24.12.2026).
// Die Eingabe steht im kompakten Kopf in der Werkzeugleiste; war diese verborgen, half das offene Formular nichts.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const NOW = new Date("2026-12-24T11:00:00Z");
async function boot(settings = {}, lessons = {}) {
  const db = fakeDb(); db.data.set("settings/main", { autoPlay: false, voice: "off", profileAsk: false, ...settings });
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'), caps = { db, sample: fakeSample([]) };
  await startStepwise(startAppRaw, { claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#new-topic"));
  return { win, $, db };
}
const visible = (el) => !!el && el.isConnected && !el.closest("[hidden]");

for (const [name, settings] of [["kompakt (Standard)", {}], ["ausführlich", { mapHeader: "full" }]]) {
  test(`leere Wandtafel, Kopf ${name}: Themenfeld und «Lektion erstellen» sind sichtbar, die Werkzeuge der Tafel nicht`, async () => {
    const { $ } = await boot(settings);
    await waitFor(() => !visible($(".tool-group"))); // erst nach dem Zeichnen: vorher sind alle Teile noch sichtbar
    assert.ok(visible($("#new-topic")), "Themenfeld");
    assert.ok(visible($('#new-form button[type="submit"]')), "Lektion erstellen");
    assert.ok(!visible($(".tool-group")), "Zoom und Ansichten haben ohne Lektion keinen Zweck");
  });
}

test("leere Wandtafel: nach «Neue Lektion ✕» bleibt mit dem Suchfeld ein Einstieg", async () => {
  const { $ } = await boot();
  await waitFor(() => !visible($(".tool-group")));
  $('[data-act="new-close"]').click();
  assert.ok(visible($("#map-search")));
});

test("mit Lektionen: Werkzeuge sichtbar, Eingabe zu", async () => {
  const { $ } = await boot({}, { l1: { ...sampleLesson(), id: "l1" } });
  await waitFor(() => visible($(".tool-group")));
  assert.ok(visible($("#map-search")));
  assert.ok(!visible($("#new-topic")));
});
