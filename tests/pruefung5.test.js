// Fünfte Prüfung der ganzen App (30.11.2026): Befunde mit Tests.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { renderWatch } from "../src/demo.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
async function open(raw, settings = { autoPlay: false, voice: "off" }) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  win.document.querySelector('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40);
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}

test("Lektion: «Videos auf YouTube suchen» ist ein fester Text der App und wird übersetzt (nicht translate=no)", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderWatch(el, { watch: [{ title: "Video", url: "https://www.youtube.com/watch?v=a", kind: "video" }], query: "x" });
  const [own, search] = [...el.querySelectorAll(".real-link")];
  assert.equal(own.querySelector("span:nth-child(2)").getAttribute("translate"), "no", "Titel aus der Recherche bleibt");
  assert.equal(search.querySelector("span:nth-child(2)").getAttribute("translate"), null);
});
test("Lektion: geprüfte Videos erscheinen auch ohne Demo-Schritt (unten in der Lektion)", async () => {
  const raw = { ...sampleLesson(), status: "researched", watch: [{ title: "Erklärvideo", url: "https://www.youtube.com/watch?v=a", kind: "video" }] };
  raw.steps = raw.steps.map((s) => { const { demo, ...rest } = s; return rest; });
  const { $ } = await open(raw);
  const box = $("#watch");
  assert.ok(box, "Kasten «Echt ansehen» unten");
  assert.equal(box.querySelector("a").getAttribute("href"), "https://www.youtube.com/watch?v=a");
});
test("Lektion: mit Demo-Schritt kein zusätzlicher Kasten unten (die Links stehen bei der Demo)", async () => {
  const raw = { ...sampleLesson(), status: "researched", watch: [{ title: "Erklärvideo", url: "https://www.youtube.com/watch?v=a", kind: "video" }] };
  raw.steps[0].demo = { type: "toggle", prompt: "P", switches: [{ id: "s", label: "S", on: false }], outcomes: [{ when: { s: true }, text: "T" }], fallback: "F" };
  const { $ } = await open(raw);
  assert.equal($("#watch"), null);
});
test("Englische Oberfläche: Beschriftungen von Schrittliste und Tafel sind übersetzt", async () => {
  const { $ } = await open(sampleLesson(), { autoPlay: false, voice: "off", uiLanguage: "en" });
  assert.equal($("#steps").getAttribute("aria-label"), "Steps");
  assert.equal($("svg.board").getAttribute("aria-label"), "Board");
});
