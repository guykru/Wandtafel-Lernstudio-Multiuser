const W = "../";
export const { startApp } = await import("../src/app.js");
export const { makeDom } = await import("./dom.js");
export const F = await import("./fakes.js");
export const { sampleLesson, waitFor } = await import("./helpers.js");
export const SETTINGS = { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open({ dict = null, sample = F.fakeSample([]), settings = {}, lesson = sampleLesson(), synth = null, tts = null, wait = F.noWait, extra = {}, more = [] } = {}) {
  const db = F.fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1", language: "de" });
  for (const [k, v] of more) db.data.set(k, v);
  db.data.set("settings/main", { ...SETTINGS, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  if (synth) { synth.voices = F.VOICES; win.speechSynthesis = synth; win.SpeechSynthesisUtterance = F.FakeUtterance; }
  await startApp({ claude: { use: async (n) => ({ db, sample, dictation: dict, tts })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait, undoMs: 50, ...extra });
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  return { win, $, $$, db };
}
