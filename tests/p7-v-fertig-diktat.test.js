import test from "node:test";
import assert from "node:assert/strict";
const R = "../";
const { startApp } = await import(R + "src/app.js");
const { makeDom } = await import(R + "tests/dom.js");
const { fakeDb, fakeDictation, fakeSample, noWait } = await import(R + "tests/fakes.js");
const { sampleLesson, waitFor } = await import(R + "tests/helpers.js");

const SETTINGS = { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" };
async function open({ dict = null, sample = fakeSample([]), settings = {}, lesson = sampleLesson() }) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1", language: "de" });
  db.data.set("settings/main", { ...SETTINGS, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample, dictation: dict, tts: null })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  return { win, $, db };
}
const lesson3 = () => ({ ...sampleLesson(), steps: [{ ...sampleLesson().steps[0], scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" },
  { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] } }, ...sampleLesson().steps.slice(1)] });

test("E: «Fertig» bei «Tafel erklären» (getippt, eigenes Mikrofon nie benutzt) beendet «Hören» nicht", async () => {
  const dict = fakeDictation();
  const { $, win } = await open({ dict, lesson: lesson3(), settings: { voiceCommands: true, purpose: "learn" } });
  await waitFor(() => $('[data-act="listen"]'));
  dict.gesture(() => $('[data-act="listen"]').click());
  await waitFor(() => dict.state() === "listening" && $('[data-act="listen"]').getAttribute("aria-pressed") === "true");
  $("#explain-board").open = true; $("#explain-board").dispatchEvent(new win.Event("toggle"));
  await waitFor(() => $("#explain-board-input"));
  const input = $("#explain-board-input"); input.value = "Der Benutzer geht zum Gateway."; input.dispatchEvent(new win.Event("input", { bubbles: true }));
  await waitFor(() => $('[data-act="explain-board-done"]'));
  $('[data-act="explain-board-done"]').click();
  await new Promise((r) => setTimeout(r, 30));
  console.log("Diktat:", dict.state(), "| stop-Aufrufe:", dict.stopped, "| Hören gedrückt:", $('[data-act="listen"]').getAttribute("aria-pressed"), "| Meldung:", JSON.stringify($("#lesson-msg").textContent));
  assert.equal(dict.stopped, 0, "«Fertig» hat das Diktat der Sprachbefehle beendet");
});
