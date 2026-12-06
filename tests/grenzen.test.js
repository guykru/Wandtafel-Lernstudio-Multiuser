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
  const b = await windowOn(db, async () => ({ payload: {} }));
  // Das andere Fenster hat umgestellt, b hat es noch nicht bemerkt (direkt geschrieben, ohne Meldung an die Beobachter;
  // seit Prüfung 14 liest b die Wahl sonst bei jeder Änderung der Warteschlange und beim Hineinkommen in den Block frisch).
  db.data.set("settings/main", { ...db.data.get("settings/main"), taskAuto: true });
  assert.equal(b.$("#set-task-manual").checked, true);
  b.choose("#set-task-auto"); await tick(80); // b zeigte noch «Nur von Hand»
  assert.equal(b.calls.filter((c) => c[1] === "update_trigger").length, 0);
  assert.equal(b.$("#set-task-auto").checked, true);
  assert.match(b.$("#task-msg").textContent, /schon/);
});

// ---------- Einstellungen aufgeräumt (2.12.2026, Bild Guy: Lücke unter «Neue Lektionen») ----------
test("Einstellungen: zwei Spalten ohne Lücke – links Aussehen, Neue Lektionen, Recherche-Task; rechts Lernen, Stimme; leere Zeilen ohne Platz", async () => {
  const db = shared();
  const { win } = await windowOn(db, async () => ({ payload: {} }));
  const cols = [...win.document.querySelectorAll("#settings-form > .set-col")];
  assert.equal(cols.length, 2);
  assert.deepEqual([...cols[0].children].map((g) => g.id), ["set-look", "set-new", "set-task", "set-sources"]);
  assert.deepEqual([...cols[1].children].map((g) => g.id), ["set-learn", "set-voice-group"]);
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /#task-msg:empty[^{]*\{[^}]*min-height:\s*0/); // Statuszeile bleibt im DOM (Vorleseprogramme)
  assert.match(css, /#play-note:empty[^{]*\{[^}]*display:\s*none/);
});

test("Review 1: scheiterte das Speichern, stellt der Rückweg den Task trotzdem wirklich um (keine falsche Abkürzung «schon so»)", async () => {
  const { createStore } = await import("../src/store.js");
  const db = shared(); const s = createStore(db);
  let calls = 0; const change = async () => { calls++; return { state: "ok" }; };
  // Manuell → Auto: Umstellen klappt, Speichern scheitert (db bleibt bei false)
  const orig = s.patchSettings; s.patchSettings = async () => { throw { code: "unavailable" }; };
  assert.equal((await s.switchTask(true, change, { from: false })).saved, false);
  s.patchSettings = orig;
  // Zurück auf manuell: die db sagt false = gewünscht, aber das Fenster glaubte true → trotzdem umstellen
  const r = await s.switchTask(false, change, { from: true });
  assert.equal(r.state, "ok"); assert.equal(calls, 2);
});

test("Review 2: hängt das Lesen der Einstellungen, stellt das Umstellen trotzdem um und das Fenster bleibt bedienbar", async () => {
  const { createStore } = await import("../src/store.js");
  const db = shared(); const s = createStore(db);
  const get0 = db.doc.bind(db);
  db.doc = (p) => { const d = get0(p); if (p === "settings/main") d.get = () => new Promise(() => {}); return d; };
  let calls = 0;
  const r = await Promise.race([s.switchTask(true, async () => { calls++; return { state: "ok" }; }, { from: false }), new Promise((r) => setTimeout(() => r("hängt"), 15000))]);
  assert.notEqual(r, "hängt"); assert.equal(calls, 1);
});
