// «Sofort starten» in der App: die Lektion öffnet beim ersten fertigen Schritt und wächst (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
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
  const create = async (topic = "Azure Virtual Desktop") => { await waitFor(() => $("#new-topic")); $("#new-topic").value = topic; $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40); };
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
  const { $, create } = await boot({ sample, settings: { autoPlay: true, autoChosen: true, voice: "off", pauseAtDemo: false } });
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
  await sample.tail(); await tick(40); // Prüfung 5: der schon laufende Anhang wird noch abgewartet
  assert.match($("#lesson-msg").textContent, /unvollständig/);
  const saved = [...db.data.entries()].find(([k]) => k.startsWith("lessons/"))[1];
  assert.equal(saved.steps.length, 2); assert.equal(saved.cards.length, L.cards.length, "Begriffe und Karten bleiben");
});
test("wer die Lektion unterwegs verlässt, behält die Wandtafel; die Lektion wird trotzdem fertig gespeichert", async () => {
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

// ---------- Nachprüfung ----------
test("Auto-Play: wer die Lektion verlässt, hört nichts mehr – ein neuer Schritt startet keine Wiedergabe im Hintergrund", async () => {
  const sample = slowSample();
  const { win, db, $, create } = await boot({ sample, settings: { autoPlay: true, autoChosen: true, voice: "off", pauseAtDemo: false } });
  await create(); await tick(40);
  const id = [...db.data.keys()].find((k) => k.startsWith("lessons/")).slice(8);
  win.location.hash = "#karte"; await tick(40);
  const before = JSON.stringify(db.data.get(`progress/${id}`)?.seen ?? []);
  await sample.step(); await sample.step(); await tick(60);
  assert.equal(JSON.stringify(db.data.get(`progress/${id}`)?.seen ?? []), before, "kein weiterer Schritt gilt als gesehen");
  win.location.hash = "#lektion"; await tick(40);
  assert.equal([...win.document.querySelectorAll("#steps li button")].filter((b) => !b.disabled).length, 3, "zurück in der Lektion sind die neuen Schritte da");
  assert.ok($("svg.board"));
});
test("wird die Lektion gelöscht, während sie entsteht, kommt sie nicht zurück", async () => {
  const sample = slowSample();
  const db = fakeDb(); db.data.set("settings/main", { autoPlay: false, voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 30 });
  await tick();
  win.document.querySelector("#new-topic").value = "Azure Virtual Desktop";
  win.document.querySelector("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  win.document.querySelector('[data-act="delete"]').click(); await tick(120);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 0);
  for (let i = 0; i < outline.length; i++) await sample.step();
  await sample.tail();
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 0, "bleibt gelöscht");
});
test("ohne Speicher und mit allen Schritten auf einmal: die Ansicht zeigt trotzdem die ganze Lektion mit Anhang", async () => {
  const body = JSON.stringify({ title: L.title, topic: L.topic, cloud: true, outline, steps: L.steps });
  const sample = async (prompt, opts) => {
    if (/Alle Schritte gibt es schon/.test(prompt)) return { text: TAIL, truncated: false };
    opts?.onText?.({ text: body.slice(0, body.indexOf(JSON.stringify(L.steps[1])) - 1) }); opts?.onText?.({ text: body });
    return { text: body, truncated: false };
  };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  win.document.querySelector("#new-topic").value = "Azure Virtual Desktop";
  win.document.querySelector("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(80);
  assert.equal([...win.document.querySelectorAll("#steps li button")].filter((b) => !b.disabled).length, outline.length);
  assert.ok(win.document.querySelector("#next"));
});
test("solange die Lektion entsteht, gibt es «Neu erzeugen» nicht; danach wieder", async () => {
  const sample = slowSample();
  const { $, create } = await boot({ sample });
  await create();
  assert.equal($('[data-act="regenerate"]').hidden, true);
  for (let i = 0; i < outline.length; i++) await sample.step();
  await sample.tail();
  assert.equal($('[data-act="regenerate"]').hidden, false);
});

// ---------- zweite Nachprüfung ----------
test("der Anhang wartet, solange «Mehr zu …» offen ist oder getippt wird, und erscheint, sobald das vorbei ist – auch ohne weitere Wiedergabe", async () => {
  const sample = slowSample();
  const { win, $, create } = await boot({ sample });
  await create(); await tick(40);
  for (let i = 0; i < outline.length; i++) await sample.step();
  const ask = $("#ask-input") ?? win.document.querySelector('#panel-ask textarea, #panel-ask input');
  ask.value = "Warum?"; ask.dispatchEvent(new win.Event("input", { bubbles: true }));
  await sample.tail();
  assert.equal($("#next"), null, "nicht mitten ins Tippen hinein");
  assert.match($("#lesson-msg").textContent, /Anhang der Lektion ist da/);
  ask.value = ""; ask.dispatchEvent(new win.Event("input", { bubbles: true })); await tick(30);
  assert.ok($("#next"), "sobald das Feld leer ist, ist der Anhang da");
});
test("nach Verlassen und Rückkehr baut ein wartender Neuaufbau die Ansicht nicht ein zweites Mal um", async () => {
  const sample = slowSample();
  const { win, $, create } = await boot({ sample });
  await create(); await tick(40);
  for (let i = 0; i < outline.length; i++) await sample.step();
  const ask = $("#ask-input") ?? win.document.querySelector('#panel-ask textarea, #panel-ask input');
  ask.value = "x"; ask.dispatchEvent(new win.Event("input", { bubbles: true }));
  await sample.tail();
  win.location.hash = "#karte"; await tick(30); win.location.hash = "#lektion"; await tick(40);
  assert.ok($("#next"));
  const board = $("svg.board");
  $('[data-act="next"]')?.click(); await tick(60);
  assert.equal($("svg.board"), board, "kein weiterer Neuaufbau");
});
