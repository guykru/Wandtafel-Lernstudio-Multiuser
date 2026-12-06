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

test("F: Neuaufbau durch den Abgleich (Prüfergebnis «Aktuelle Probleme» kommt an): «Hören» bleibt an", async () => {
  const dict = fakeDictation();
  const { $, db } = await open({ dict, settings: { voiceCommands: true } });
  await waitFor(() => $('[data-act="listen"]'));
  dict.gesture(() => $('[data-act="listen"]').click());
  await waitFor(() => dict.state() === "listening" && $('[data-act="listen"]').getAttribute("aria-pressed") === "true");
  const old = $('[data-act="listen"]');
  // Ein anderes Fenster oder der Task trägt das Ergebnis der Teil-Prüfung ein: gleiche Schritte, neue «Aktuelle Probleme»
  const cur = db.data.get("lessons/l1");
  await db.doc("lessons/l1").set({ ...cur, checkedAt: "2026-12-06", issues: [{ title: "Neues Problem", symptom: "Anmeldung scheitert", cause: "Dienst gestört", fix: "Abwarten" }] });
  await waitFor(() => $('[data-act="listen"]') && $('[data-act="listen"]') !== old);
  await new Promise((r) => setTimeout(r, 30));
  const title = $("h3.step-title").textContent;
  console.log("Diktat:", dict.state(), "| stop-Aufrufe:", dict.stopped, "| Hören gedrückt:", $('[data-act="listen"]').getAttribute("aria-pressed"), "| Meldung:", JSON.stringify($("#lesson-msg").textContent));
  assert.equal(dict.state(), "listening", "der Neuaufbau hat das Diktat beendet");
  dict.hear("weiter");
  await waitFor(() => $("h3.step-title").textContent !== title);
});
