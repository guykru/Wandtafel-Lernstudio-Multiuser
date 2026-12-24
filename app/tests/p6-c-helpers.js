// Gemeinsamer Start für die Tests der sechsten Prüfung, Bereich C (Wissensposter, «Wo bin ich?», Fragebogen).
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

export { sampleLesson, waitFor };
export const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
export const NOW = new Date("2026-12-06T10:00:00");
export async function boot({ settings = {}, hash = "", lessons = null, edges = [] } = {}) {
  const db = fakeDb();
  for (const l of lessons ?? [{ ...sampleLesson(), id: "l1", language: "de" }]) db.data.set(`lessons/${l.id}`, l);
  edges.forEach((e, i) => db.data.set(`edges/e${i}`, { id: `e${i}`, ...e }));
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: `https://x.test/${hash}` }); win.localStorage.setItem("wandtafel.whereMini", "open"); // die Karte ist seit 24.12.2026 anfangs zu
  const sample = fakeSample([]), files = [];
  const downloads = { save: async (f) => { files.push(f); } };
  await startApp({ claude: { use: async (n) => ({ db, sample, downloads })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, sample, doc: win.document, db, files, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)], saved: () => db.data.get("settings/main") };
}
export const act = (app, a) => app.$(`#profile-quiz [data-act="${a}"]`).click();
export const pick = (app, name) => app.$$("#profile-quiz [data-pick]").find((b) => b.getAttribute("data-pick") === name).click();
export async function openLesson(app, id = "l1") {
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(20);
}
export const box = (id, col, row, label) => ({ type: "box", id, col, row, label });
export function lessonOf(id, title, steps, extra = {}) {
  const base = sampleLesson();
  return { ...base, id, title, language: "de", steps: steps.map((els, i) => ({ ...base.steps[0], title: `S${i}`, scene: { elements: els }, lines: [{ text: "x", language: "de", reveal: els.map((e) => e.id) }] })), ...extra };
}
