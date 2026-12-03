// Gemeinsame Hilfen der Tests zur Prüfung eigener Unterlagen.
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

export const NOW = new Date("2026-12-03T11:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
export const docLesson = (o = {}) => ({ ...sampleLesson(), id: "l1", title: "AVD-Betriebshandbuch", sourceType: "document", asOf: "2022-03-14", ...o });
const SUGGEST = '{"terms":["Azure Virtual Desktop","FSLogix Profile Container"]}';

export async function bootDoc(lesson = docLesson(), { answers = [SUGGEST], settings = {}, queue = [] } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", lesson); db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings });
  for (const q of queue) db.data.set(`queue/${q.id}`, q);
  const sample = fakeSample(answers);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20);
  return { db, win, $, $$, sample };
}
