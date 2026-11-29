import test from "node:test";
import assert from "node:assert/strict";
import { createJumpLog, jumpLogLines } from "../src/jump-log.js";
import { makeDom } from "./dom.js";

function setup() {
  const win = makeDom(); let t = 10000, y = 0;
  Object.defineProperty(win, "scrollY", { get: () => y, configurable: true });
  const log = createJumpLog(win, { clock: () => t, context: () => "Schritt 2, Claude-Stimme" });
  const scroll = (to) => { y = to; win.dispatchEvent(new win.Event("scroll")); };
  return { win, log, scroll, tick: (ms) => { t += ms; }, now: () => t };
}
test("ein Sprung ohne Eingabe wird festgehalten, mit Zeit, Strecke, Fokus und Zusammenhang", () => {
  const { log, scroll } = setup();
  scroll(400);
  const l = log.list();
  assert.equal(l.length, 1);
  assert.equal(l[0].from, 0); assert.equal(l[0].to, 400); assert.equal(l[0].context, "Schritt 2, Claude-Stimme");
});
test("Scrollen kurz nach Mausrad, Taste oder Klick zählt nicht; kleine Bewegungen auch nicht", () => {
  const { win, log, scroll, tick } = setup();
  win.dispatchEvent(new win.Event("wheel")); tick(100); scroll(300);
  tick(100); scroll(600);
  assert.equal(log.list().length, 0);
  tick(2000); scroll(630);
  assert.equal(log.list().length, 0);
  tick(2000); scroll(900);
  assert.equal(log.list().length, 1);
});
test("höchstens 30 Einträge; die Zeilen sind lesbar und die neueste steht zuerst", () => {
  const { log, scroll, tick } = setup();
  for (let i = 1; i <= 35; i++) { tick(1000); scroll(i % 2 ? 500 : 0); }
  assert.equal(log.list().length, 30);
  const lines = jumpLogLines(log.list());
  assert.match(lines[0], /^\d{2}:\d{2}:\d{2} · von 0 nach 500 · Fokus: .+ · Schritt 2, Claude-Stimme · Auslöser: kein Aufruf aus der App \(Browser oder Umgebung\)$/);
  assert.deepEqual(jumpLogLines(null), []);
  assert.match(jumpLogLines([{ at: 0, from: 1, to: 200, height: [600, 520], focus: "", context: "" }])[0], /Fensterhöhe 600 → 520 · Fokus: –$/);
});

// ---------- Ursache eingrenzen ----------
test("ruft die Seite selbst scrollIntoView, focus oder scrollTo auf, nennt der Eintrag den Aufruf und das Ziel", () => {
  const { win, log, scroll, tick } = setup();
  const el = win.document.createElement("p"); el.id = "lesson-msg"; win.document.body.appendChild(el);
  el.scrollIntoView = win.Element.prototype.scrollIntoView; // jsdom kennt es evtl. nicht: der Mitschnitt hängt am Prototyp
  tick(5000);
  el.scrollIntoView?.({ block: "nearest" }); tick(20); scroll(400);
  assert.match(log.list()[0].cause, /^scrollIntoView auf p#lesson-msg/);
  tick(5000);
  const b = win.document.createElement("button"); b.setAttribute("data-act", "next"); win.document.body.appendChild(b);
  b.focus(); tick(10); scroll(900);
  assert.match(log.list()[1].cause, /^focus auf button\[next\]/);
  tick(5000);
  b.focus({ preventScroll: true }); tick(10); scroll(100);
  assert.equal(log.list()[2].cause, "", "focus mit preventScroll scrollt nicht und zählt nicht als Ursache");
});
test("ohne Aufruf aus der Seite bleibt die Ursache leer; die Zeile sagt dann, dass Browser oder Umgebung gescrollt haben", () => {
  const { log, scroll, tick } = setup();
  tick(5000); scroll(434);
  assert.equal(log.list()[0].cause, "");
  assert.match(jumpLogLines(log.list())[0], /kein Aufruf aus der App \(Browser oder Umgebung\)/);
});
test("mark() hält das letzte Ereignis fest (Schritt, Zeile der Stimme): die Zeile nennt es mit Abstand in Millisekunden", () => {
  const { win, log, scroll, tick } = setup();
  Object.defineProperty(win.document.documentElement, "scrollHeight", { get: () => 1684, configurable: true });
  tick(5000); log.mark("neue Zeile der Stimme"); tick(120); scroll(434);
  const e = log.list()[0];
  assert.deepEqual(e.mark, { name: "neue Zeile der Stimme", ago: 120 });
  assert.match(jumpLogLines(log.list())[0], /120 ms nach: neue Zeile der Stimme/);
  assert.match(jumpLogLines(log.list())[0], /Seitenhöhe \d+/);
});

// ---------- Ereignisse, Hänger und Neuladen ----------
function setup2({ stored = null } = {}) {
  const win = makeDom(); let t = 100000, tickFn = null, visible = true; const mem = new Map(stored ? [["wandtafel.jumps", stored]] : []);
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const log = createJumpLog(win, { clock: () => t, context: () => "#karte", storage, every: (fn) => { tickFn = fn; }, visible: () => visible });
  return { log, mem, tick: (ms) => { t += ms; tickFn?.(); }, hide: (v) => { visible = !v; } };
}
test("event() hält ein Ereignis mit Zeit und Zusammenhang fest; die Zeile nennt es", () => {
  const { log } = setup2();
  log.event("Browser-Vollbild von aussen beendet");
  const e = log.list().at(-1);
  assert.equal(e.text, "Browser-Vollbild von aussen beendet"); assert.equal(e.context, "#karte");
  assert.match(jumpLogLines(log.list())[0], /^\d{2}:\d{2}:\d{2} · Browser-Vollbild von aussen beendet · #karte$/);
});
test("das Protokoll übersteht ein Neuladen: beim Start steht «App geladen», Früheres bleibt davor", () => {
  const a = setup2();
  assert.equal(a.log.list().at(-1).text, "App geladen");
  a.log.event("etwas");
  const b = setup2({ stored: a.mem.get("wandtafel.jumps") });
  assert.deepEqual(b.log.list().map((e) => e.text), ["App geladen", "etwas", "App geladen"]);
  const c = setup2({ stored: "kaputt{" });
  assert.deepEqual(c.log.list().map((e) => e.text), ["App geladen"]);
});
test("reagiert die Seite mehrere Sekunden nicht, steht das im Protokoll – nicht aber, wenn das Fenster verborgen war", () => {
  const { log, tick, hide } = setup2();
  tick(1000); tick(1000);
  assert.equal(log.list().filter((e) => /nicht reagiert/.test(e.text ?? "")).length, 0);
  tick(6000);
  assert.match(log.list().at(-1).text, /^Seite hat 6 s nicht reagiert$/);
  hide(true); tick(60000); hide(false); tick(1000); tick(1000);
  assert.equal(log.list().filter((e) => /nicht reagiert/.test(e.text ?? "")).length, 1, "verborgene Fenster werden gedrosselt: das ist kein Hänger");
});
