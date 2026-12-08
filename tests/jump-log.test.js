import test from "node:test";
import assert from "node:assert/strict";
import { createJumpLog, jumpLogLines } from "../src/jump-log.js";
import { makeDom } from "./dom.js";

function setup() {
  const win = makeDom(); let t = 10000, y = 0;
  Object.defineProperty(win, "scrollY", { get: () => y, configurable: true });
  const log = createJumpLog(win, { clock: () => t, context: () => "Schritt 2, Natürliche Stimme" });
  const scroll = (to) => { y = to; win.dispatchEvent(new win.Event("scroll")); };
  return { win, log, scroll, tick: (ms) => { t += ms; }, now: () => t };
}
test("ein Sprung ohne Eingabe wird festgehalten, mit Zeit, Strecke, Fokus und Zusammenhang", () => {
  const { log, scroll } = setup();
  scroll(400);
  const l = log.list();
  assert.equal(l.length, 1);
  assert.equal(l[0].from, 0); assert.equal(l[0].to, 400); assert.equal(l[0].context, "Schritt 2, Natürliche Stimme");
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
  assert.match(lines[0], /^\d{2}:\d{2}:\d{2} · von 0 nach 500 · Fokus: .+ · Schritt 2, Natürliche Stimme · Auslöser: kein Aufruf aus der App \(Browser oder Umgebung\)$/);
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
  assert.deepEqual(b.log.list().map((e) => e.text.replace(/; letztes.*$/, "")), ["App geladen", "etwas", "Vorherige Seite endete ohne Abmeldung (abgestürzt oder vom Browser beendet)", "App geladen"]);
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

// ---------- Neuladen genauer: Art, Abmeldung, Lebenszeichen ----------
function setup3({ stored = new Map(), navType = "reload" } = {}) {
  const win = makeDom(); let t = 200000, tickFn = null;
  const storage = { getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v) };
  const log = createJumpLog(win, { clock: () => t, context: () => "#karte", storage, every: (fn) => { tickFn = fn; }, navType: () => navType });
  return { win, log, stored, tick: (ms) => { t += ms; tickFn?.(); } };
}
test("«App geladen» nennt die Art (neu geladen oder erster Aufruf)", () => {
  assert.equal(setup3({ navType: "reload" }).log.list().at(-1).text, "App geladen (neu geladen)");
  assert.equal(setup3({ navType: "navigate" }).log.list().at(-1).text, "App geladen (erster Aufruf)");
  assert.equal(setup3({ navType: "" }).log.list().at(-1).text, "App geladen");
});
test("wird die Seite ordentlich entladen, steht das im Protokoll; endet sie ohne Abmeldung, sagt der nächste Start das mit dem letzten Lebenszeichen", () => {
  const a = setup3();
  a.tick(1000); a.tick(1000);
  a.win.dispatchEvent(new a.win.Event("pagehide"));
  assert.equal(a.log.list().at(-1).text, "Seite wird entladen");
  const b = setup3({ stored: a.stored });
  assert.equal(b.log.list().filter((e) => /ohne Abmeldung/.test(e.text)).length, 0);
  b.tick(1000); b.tick(1000); b.tick(1000); // läuft, dann stirbt die Seite ohne pagehide
  const c = setup3({ stored: b.stored });
  const texts = c.log.list().map((e) => e.text);
  assert.match(texts.at(-2), /^Vorherige Seite endete ohne Abmeldung \(abgestürzt oder vom Browser beendet\); letztes Lebenszeichen \d{2}:\d{2}:\d{2}$/);
  assert.match(texts.at(-1), /^App geladen/);
});
test("ein Speicher, der beim Lesen scheitert, hält den Start nicht auf", () => {
  const win = makeDom();
  const storage = { getItem: (k) => { if (k.endsWith(".beat")) throw new Error("gesperrt"); return null; }, setItem() {} };
  const log = createJumpLog(win, { storage });
  assert.equal(log.list().at(-1).text, "App geladen");
});
test("eine sehr lange Lücke (Ruhezustand des Geräts) gilt nicht als Hänger", () => {
  const { log, tick } = setup2();
  tick(1000); tick(600000);
  assert.equal(/nicht reagiert/.test(log.list().at(-1).text), false);
});
test("hat der Browser den Tab entladen, um Speicher zu sparen, steht das statt «abgestürzt» im Protokoll", () => {
  const a = setup2(); a.log.event("etwas");
  const win = makeDom(); const mem = new Map([["wandtafel.jumps", a.mem.get("wandtafel.jumps")]]);
  const log = createJumpLog(win, { storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }, discarded: () => true });
  assert.match(log.list().at(-2).text, /^Vorherige Seite wurde vom Browser entladen \(Speicher sparen\)/);
});
test("läuft im selben Tab noch eine zweite Instanz (frisches Lebenszeichen), gilt das nicht als Absturz", () => {
  const a = setup2(); a.log.event("etwas"); a.mem.set("wandtafel.jumps.beat", String(100000 - 800));
  const win = makeDom();
  const log = createJumpLog(win, { clock: () => 100000, storage: { getItem: (k) => a.mem.get(k) ?? null, setItem: (k, v) => a.mem.set(k, v) } });
  const texts = log.list().map((e) => e.text);
  assert.equal(texts.some((t) => /ohne Abmeldung/.test(t)), false);
  assert.match(texts.at(-1), /^App geladen.*vermutlich zweites Fenster der App im selben Tab \(oder Absturz direkt vor dem Neuladen\)/);
});
test("eine sehr lange Lücke wird ehrlich benannt: Pause oder Hänger", () => {
  const { log, tick } = setup2();
  tick(1000); tick(600000);
  assert.match(log.list().at(-1).text, /^Pause oder Hänger von 10 min/);
});
test("auch scrollTo auf einem Element und focus auf einem SVG-Teil werden mitgeschnitten", () => {
  const win = makeDom(); let t = 1000;
  const log = createJumpLog(win, { clock: () => t });
  const div = win.document.createElement("div"); win.document.body.appendChild(div);
  win.Element.prototype.scrollTo ??= function () {};
  const log2 = createJumpLog(win, { clock: () => t });
  div.scrollTo(0, 10);
  Object.defineProperty(win, "scrollY", { value: 300, configurable: true });
  win.dispatchEvent(new win.Event("scroll"));
  assert.match(log2.list().at(-1).cause, /scrollTo/);
  assert.ok(log);
});
test("zwei Instanzen im selben Tab überschreiben sich das Protokoll nicht", () => {
  const mem = new Map(); const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  let t = 1000; const clock = () => t;
  const a = createJumpLog(makeDom(), { clock, storage }); t += 10; a.event("A1");
  t += 10; const b = createJumpLog(makeDom(), { clock, storage }); t += 10; b.event("B1");
  t += 10; a.event("A2");
  const texts = JSON.parse(mem.get("wandtafel.jumps")).map((e) => e.text);
  for (const x of ["A1", "B1", "A2"]) assert.ok(texts.includes(x), `${x} fehlt: ${texts.join(" | ")}`);
  assert.deepEqual(texts.filter((x) => ["A1", "B1", "A2"].includes(x)), ["A1", "B1", "A2"]);
});
