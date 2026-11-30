// «Sofort starten» in der App: die Lektion öffnet beim ersten fertigen Schritt und wächst (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-30T09:00:00Z");
const L = sampleLesson();
const outline = L.steps.map((s) => s.title);
const TAIL = JSON.stringify({ terms: L.terms, cards: L.cards, next: [{ topic: "Windows 365", why: "Alternative." }] });
// Schreibt die Schritte einzeln; gate() hält vor jedem weiteren Schritt an, bis der Test ihn freigibt.
function slowSample({ failAfter = null } = {}) {
  let release = () => {}; const calls = [];
  const fn = async (prompt, opts) => {
    calls.push(prompt);
    if (/Alle Schritte gibt es schon/.test(prompt)) { await fn.tailGate; return { text: TAIL, truncated: false }; }
    const head = `{"title":${JSON.stringify(L.title)},"topic":${JSON.stringify(L.topic)},"cloud":true,"outline":${JSON.stringify(outline)},"steps":[`;
    let text = head;
    for (let i = 0; i < L.steps.length; i++) {
      if (failAfter !== null && i >= failAfter) throw { code: "failed" };
      text += (i ? "," : "") + JSON.stringify(L.steps[i]);
      opts?.onText?.({ text });
      if (i < L.steps.length - 1) await new Promise((r) => { release = r; });
    }
    text += "]}";
    return { text, truncated: false };
  };
  let openTail; fn.tailGate = new Promise((r) => { openTail = r; });
  fn.calls = calls; fn.step = async () => { release(); await tick(30); }; fn.tail = async () => { openTail(); await tick(30); };
  return fn;
}
async function boot({ db = fakeDb(), sample, settings = { autoPlay: false, voice: "off" } } = {}) {
  db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  const create = async (topic = "Azure Virtual Desktop") => { $("#new-topic").value = topic; $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40); };
  return { win, db, $, $$, create };
}
const stepBtns = ($$) => $$("#steps li button");

test("die Lektion öffnet, sobald Schritt 1 geschrieben ist; die übrigen Schritte stehen als «wird noch geschrieben» da", async () => {
  const sample = slowSample();
  const { win, db, $, $$, create } = await boot({ sample });
  await create();
  assert.equal(win.location.hash, "#lektion");
  assert.equal($(".frame h2").textContent, L.title);
  assert.ok($("svg.board [data-el]"));
  const btns = stepBtns($$);
  assert.equal(btns.length, outline.length);
  assert.equal(btns[0].disabled, false);
  assert.ok(btns.slice(1).every((b) => b.disabled && b.classList.contains("pending")));
  assert.match(btns[1].getAttribute("title"), /wird noch geschrieben/);
  assert.match($(".count").textContent, new RegExp(`Schritt 1 / ${outline.length}`));
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 1, "schon gespeichert");
  assert.match($("#lesson-msg").textContent, /weiteren Schritte werden noch geschrieben/);
});
test("jeder weitere Schritt wird freigegeben, ohne die Ansicht neu aufzubauen; Fortschritt und Position bleiben", async () => {
  const sample = slowSample();
  const { $, $$, create } = await boot({ sample });
  await create();
  const board = $("svg.board");
  await sample.step();
  assert.equal(stepBtns($$)[1].disabled, false); assert.equal(stepBtns($$)[2].disabled, true);
  assert.equal($("svg.board"), board, "dieselbe Tafel: kein Neuaufbau");
  stepBtns($$)[1].click(); await tick();
  assert.match($(".count").textContent, /Schritt 2 \//);
  await sample.step(); await sample.step(); await sample.step();
  assert.ok(stepBtns($$).every((b) => !b.disabled));
  assert.match($(".count").textContent, /Schritt 2 \//, "die Position bleibt");
});
test("der Anhang erscheint, sobald er da ist und nichts läuft: Begriffe, «Wie weiter?»; gespeichert ist die vollständige Lektion", async () => {
  const sample = slowSample();
  const { db, $, create } = await boot({ sample });
  await create();
  assert.equal($("#next"), null);
  for (let i = 0; i < outline.length; i++) await sample.step();
  await sample.tail();
  assert.ok($("#next"), "«Wie weiter?» ist da");
  assert.ok($("#glossary").textContent.length > 0);
  const saved = [...db.data.entries()].find(([k]) => k.startsWith("lessons/"))[1];
  assert.equal(saved.steps.length, outline.length); assert.equal(saved.cards.length, L.cards.length);
  assert.equal($("#lesson-msg").textContent.includes("werden noch geschrieben"), false);
});
test("Auto-Play: war die Wiedergabe am letzten vorhandenen Schritt zu Ende, läuft sie weiter, sobald der nächste da ist", async () => {
  const sample = slowSample();
  const { $, create } = await boot({ sample, settings: { autoPlay: true, voice: "off", pauseAtDemo: false } });
  await create(); await tick(40);
  assert.match($(".count").textContent, /Schritt 1 \//);
  await sample.step(); await tick(40);
  assert.match($(".count").textContent, /Schritt 2 \//);
});
test("bricht das Erzeugen nach Schritt 2 ab, bleibt die Lektion mit zwei Schritten und die Meldung sagt «unvollständig»", async () => {
  const sample = slowSample({ failAfter: 2 });
  const { db, $, $$, create } = await boot({ sample });
  await create();
  await sample.step(); await sample.step(); await tick(40);
  assert.equal(stepBtns($$).length, 2, "geplante, nie geschriebene Schritte verschwinden");
  assert.match($("#lesson-msg").textContent, /unvollständig/);
  const saved = [...db.data.entries()].find(([k]) => k.startsWith("lessons/"))[1];
  assert.equal(saved.steps.length, 2);
});
test("wer die Lektion unterwegs verlässt, behält die Landkarte; die Lektion wird trotzdem fertig gespeichert", async () => {
  const sample = slowSample();
  const { win, db, create } = await boot({ sample });
  await create();
  win.location.hash = "#karte"; await tick(30);
  for (let i = 0; i < outline.length; i++) await sample.step();
  await sample.tail();
  assert.equal(win.location.hash, "#karte");
  const saved = [...db.data.entries()].find(([k]) => k.startsWith("lessons/"))[1];
  assert.equal(saved.steps.length, outline.length); assert.equal(saved.cards.length, L.cards.length);
});
test("der Fortschritt wird beim Wachsen nicht zurückgesetzt", async () => {
  const sample = slowSample();
  const { db, $$, create } = await boot({ sample });
  await create();
  const id = [...db.data.keys()].find((k) => k.startsWith("lessons/")).slice(8);
  db.data.set(`progress/${id}`, { lessonId: id, seen: [0], lastVisit: NOW.toISOString() });
  for (let i = 0; i < outline.length; i++) await sample.step();
  await sample.tail();
  assert.deepEqual(db.data.get(`progress/${id}`)?.seen, [0]);
  assert.equal(stepBtns($$).length, outline.length);
});
