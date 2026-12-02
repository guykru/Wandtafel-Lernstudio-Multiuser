// Zwei bekannte Grenzen aus Prüfung 11, behoben am 2.12.2026.
import test from "node:test";
import assert from "node:assert/strict";
import { createVoice } from "../src/voice.js";
import { fakeTimer } from "./fakes.js";

function ctts() {
  let onLine = () => {}, onPos = () => {};
  const t = { cur: null,
    onLine(cb) { onLine = cb; }, onPosition(cb) { onPos = cb; }, onState() {},
    speak(lines) { return new Promise((res, rej) => { t.cur = { res, rej }; queueMicrotask(() => onLine({ line: 0, id: lines[0].id })); }); },
    pos(ms) { onPos({ ms, line: 0 }); }, stop() { t.cur?.rej({ code: "stopped", reason: "viewer_stopped" }); }, pause() {}, resume() {}, setRate() {} };
  return t;
}
const t0 = () => new Promise((r) => setTimeout(r, 0));
const L = (p) => Array.from({ length: 4 }, (_, i) => ({ text: `${p} ${i} ist ein deutscher Satz und hat ungefähr vierzig Zeichen.` }));

test("Stimme: eine Position, die weiter springt als seither Zeit vergangen ist, stammt von der alten Lesung und zählt nicht – auch wenn die neue schon zu hören ist", async () => {
  let now = 0; const clock = () => now;
  const tts = ctts(); const v = createVoice({ tts, mode: "claude", timer: fakeTimer(), clock });
  v.speak(L("Alt"), { onLine: () => {} }); await t0(); await t0();
  now = 6000; tts.pos(6000); // die alte Lesung ist 6 s weit
  const B = [];
  v.speak(L("Neu"), { onLine: (i) => B.push(i) }); await t0(); await t0(); // die neue ist schon zu hören (Satz 0)
  now += 200; tts.pos(8000);              // verspätete Meldung der alten Lesung
  assert.deepEqual(B, [0], "nicht vorgeschoben");
  now += 300; tts.pos(400);                // echte Position der neuen Lesung
  now += 3000; tts.pos(3500);              // nach 3,5 s gehört: Satz 1 beginnt (geschätzt)
  assert.deepEqual(B, [0, 1], "echte Positionen zählen weiter");
});

// ---------- Zwei Fenster stellen gleichzeitig um ----------
import { startApp as raw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
const startApp = (o) => startStepwise(raw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const ID = "trig_01SsHqvTyHF6WwJgvdBoimss";
async function windowOn(db, callTool) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); win.location.hash = "#profil";
  const calls = [];
  const mcp = { callTool: async (...a) => { calls.push(a); return callTool(...a); } };
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), mcp })[n] ?? null }, document: win.document, now: () => new Date("2026-11-28T11:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick(40);
  const $ = (s) => win.document.querySelector(s);
  const choose = (id) => { $(id).checked = true; $(id).dispatchEvent(new win.Event("change", { bubbles: true })); };
  return { win, $, calls, choose };
}
const shared = () => { const db = fakeDb(); db.data.set("settings/main", { queueTask: ID }); return db; };

test("Zwei Fenster: während eines umstellt, stellt das andere nicht gleichzeitig um und sagt warum", async () => {
  const db = shared();
  let release; const slow = (s, tool) => (tool === "update_trigger" ? new Promise((r) => { release = () => r({ payload: {} }); }) : { payload: {} });
  const a = await windowOn(db, slow), b = await windowOn(db, slow);
  a.choose("#set-task-auto"); await tick(30);
  b.choose("#set-task-auto"); await tick(60);
  assert.equal(b.calls.filter((c) => c[1] === "update_trigger").length, 0, "kein zweites Umstellen");
  assert.match(b.$("#task-msg").textContent, /anderes Fenster/);
  assert.equal(b.$("#set-task-manual").checked, true);
  release(); await tick(60);
  assert.equal(db.data.get("settings/main").taskAuto, true);
  assert.equal(a.calls.filter((c) => c[1] === "update_trigger").length, 1);
});

test("Zwei Fenster: hat das andere schon umgestellt, schickt dieses nichts mehr und übernimmt die Wahl", async () => {
  const db = shared();
  const a = await windowOn(db, async () => ({ payload: {} })), b = await windowOn(db, async () => ({ payload: {} }));
  a.choose("#set-task-auto"); await tick(80);
  assert.equal(db.data.get("settings/main").taskAuto, true);
  b.choose("#set-task-auto"); await tick(80); // b zeigte noch «Nur von Hand»
  assert.equal(b.calls.filter((c) => c[1] === "update_trigger").length, 0);
  assert.equal(b.$("#set-task-auto").checked, true);
  assert.match(b.$("#task-msg").textContent, /schon/);
});
