// Einstiege im leeren Suchfeld (Guy, 19.12.2026): Bilder, Website, Text und PDF ohne vorheriges Thema erreichbar.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

async function boot() {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]), assets: { upload: async () => "a1", url: async () => "" } })[n] ?? null }, document: win.document, now: () => new Date("2026-12-19T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const q = (s) => win.document.querySelector(s), all = (s) => [...win.document.querySelectorAll(s)];
  return { win, q, all, doc: win.document };
}
const type = (win, el, v) => { el.value = v; el.dispatchEvent(new win.Event("input")); };

test("Leeres Feld angeklickt: Einstiege (Thema, Bilder, Website, Text, PDF); eine Quelle öffnet die Eingabe ohne Thema", async () => {
  const { win, q, all, doc } = await boot();
  await waitFor(() => q("#map-search"));
  q("#map-search").focus();
  const rows = all("#map-suggest li");
  assert.deepEqual(rows.map((r) => r.querySelector(".quick-title").textContent), ["Neue Lektion mit eigenem Thema", "Aus Bildern", "Aus einer Website", "Aus Text", "Aus einem PDF"]);
  rows[3].click();
  assert.equal(q("#new-form").hidden, false);
  assert.equal(q("#new-text").hidden, false, "Textfeld offen");
  assert.equal(doc.activeElement, q("#new-text"));
  assert.equal(q("#new-topic").value, "");
  type(win, q("#map-search"), "ab");
  assert.match(q("#map-suggest li").textContent, /Neue Lektion zu «ab»/, "beim Tippen wieder die Treffer");
});
test("Einstieg «Neue Lektion mit eigenem Thema»: Eingabe offen, Fokus im Themenfeld", async () => {
  const { q, all, doc } = await boot();
  await waitFor(() => q("#map-search"));
  q("#map-search").focus(); all("#map-suggest li")[0].click();
  assert.equal(q("#new-form").hidden, false); assert.equal(doc.activeElement, q("#new-topic"));
});
