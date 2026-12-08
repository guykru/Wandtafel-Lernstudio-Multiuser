import test from "node:test";
import assert from "node:assert/strict";
import { createFullscreen } from "../src/fullscreen.js";
import { makeDom } from "./dom.js";
import { fakeFullscreen } from "./fakes.js";

const h = (doc) => (tag, attrs = {}) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } return n; };
const tick = () => new Promise((r) => setTimeout(r, 5));

test("enabled/active; der Knopf schaltet das Browser-Vollbild ein und aus und zeigt den Zustand", async () => {
  const win = makeDom(); const fake = fakeFullscreen(win);
  const fs = createFullscreen(win.document);
  assert.equal(fs.enabled(), true); assert.equal(fs.active(), false);
  const b = fs.button(h(win.document)); win.document.body.appendChild(b);
  assert.equal(b.getAttribute("data-act"), "fullscreen"); assert.equal(b.textContent, "Ganzer Bildschirm"); assert.equal(b.getAttribute("aria-pressed"), "false");
  b.click(); await tick();
  assert.equal(fs.active(), true); assert.equal(b.textContent, "Ganzer Bildschirm"); assert.equal(b.getAttribute("aria-pressed"), "true");
  b.click(); await tick();
  assert.equal(fs.active(), false); assert.equal(b.getAttribute("aria-pressed"), "false");
  assert.deepEqual(fake.calls, { enter: 1, exit: 1 });
});
test("ohne Erlaubnis: enabled ist false, der Knopf ist versteckt, follow() tut nichts", async () => {
  const win = makeDom(); const fake = fakeFullscreen(win, { enabled: false });
  const fs = createFullscreen(win.document);
  assert.equal(fs.enabled(), false);
  assert.equal(fs.button(h(win.document)).hidden, true);
  fs.follow(true); await tick();
  assert.equal(fake.calls.enter, 0);
  const bare = makeDom(); assert.equal(createFullscreen(bare.document).enabled(), false, "ein Fenster ganz ohne Vollbild-Schnittstelle");
});
test("follow(): die Lektion schaltet das Browser-Vollbild ein und beendet nur, was sie selbst eingeschaltet hat", async () => {
  const win = makeDom(); const fake = fakeFullscreen(win);
  const fs = createFullscreen(win.document); const b = fs.button(h(win.document));
  fs.follow(true); await tick(); assert.equal(fs.active(), true);
  fs.follow(false); await tick(); assert.equal(fs.active(), false);
  b.click(); await tick(); // über die Kopfzeile eingeschaltet
  fs.follow(true); await tick(); fs.follow(false); await tick();
  assert.equal(fs.active(), true, "das Vollbild aus der Kopfzeile bleibt");
  assert.deepEqual(fake.calls, { enter: 2, exit: 1 });
});
test("endet das Browser-Vollbild von aussen (Escape), meldet onExit das; lehnt der Browser ab, bleibt alles ruhig", async () => {
  const win = makeDom(); const fake = fakeFullscreen(win); let exits = 0;
  const fs = createFullscreen(win.document, { onExit: () => exits++ });
  fs.follow(true); await tick();
  fake.leave(); await tick();
  assert.equal(exits, 1);
  fs.follow(false); await tick();
  assert.equal(fake.calls.exit, 0, "schon beendet: kein zweiter Aufruf");
  const w2 = makeDom(); fakeFullscreen(w2, { deny: true });
  const f2 = createFullscreen(w2.document);
  f2.follow(true); await tick();
  assert.equal(f2.active(), false);
  f2.follow(false); await tick();
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
test("lehnt der Browser das Vollbild der Lektion ab, beendet sie später kein Vollbild, das die Kopfzeile eingeschaltet hat", async () => {
  const win = makeDom(); const fake = fakeFullscreen(win, { deny: true });
  const fs = createFullscreen(win.document); const b = fs.button(h(win.document));
  fs.follow(true); await tick();              // abgelehnt (z. B. ohne Klick beim Neuaufbau)
  fake.deny = false; b.click(); await tick(); // jetzt über die Kopfzeile
  assert.equal(fs.active(), true);
  fs.follow(false); await tick();
  assert.equal(fs.active(), true); assert.equal(fake.calls.exit, 0);
});
test("schnell ein und wieder aus: am Schluss ist das Vollbild der Lektion beendet", async () => {
  const win = makeDom(); fakeFullscreen(win, { delay: 8 });
  const fs = createFullscreen(win.document);
  fs.follow(true); fs.follow(false); await wait(60);
  assert.equal(fs.active(), false);
});
test("aus und gleich wieder ein, während das Beenden noch läuft: das Vollbild ist am Schluss an, und onExit meldet das eigene Beenden nicht", async () => {
  const win = makeDom(); fakeFullscreen(win, { delay: 8 }); let exits = 0;
  const fs = createFullscreen(win.document, { onExit: () => exits++ });
  fs.follow(true); await wait(30); assert.equal(fs.active(), true);
  fs.follow(false); fs.follow(true); await wait(80);
  assert.equal(fs.active(), true);
  assert.equal(exits, 0, "nur ein Beenden von aussen wird gemeldet");
  fs.follow(false); await wait(40);
  assert.equal(fs.active(), false, "die Lektion besitzt das Vollbild weiterhin und beendet es");
});
test("ein, aus, ein kurz hintereinander: am Schluss an, ohne dass onExit dazwischenfunkt", async () => {
  const win = makeDom(); fakeFullscreen(win, { delay: 8 }); let exits = 0;
  const fs = createFullscreen(win.document, { onExit: () => exits++ });
  fs.follow(true); fs.follow(false); fs.follow(true); await wait(100);
  assert.equal(fs.active(), true); assert.equal(exits, 0);
});
test("Doppelklick auf den Knopf der Kopfzeile schaltet ein und wieder aus", async () => {
  const win = makeDom(); fakeFullscreen(win, { delay: 8 });
  const fs = createFullscreen(win.document); const b = fs.button(h(win.document));
  b.click(); b.click(); await wait(80);
  assert.equal(fs.active(), false);
});
test("ältere Browser ohne Promise (webkit-Schreibweise): aus direkt nach ein lässt das Vollbild nicht stehen", async () => {
  const win = makeDom(); const doc = win.document, root = doc.documentElement; let el = null;
  Object.defineProperty(doc, "webkitFullscreenEnabled", { get: () => true, configurable: true });
  Object.defineProperty(doc, "webkitFullscreenElement", { get: () => el, configurable: true });
  const change = (to) => setTimeout(() => { el = to; doc.dispatchEvent(new win.Event("webkitfullscreenchange")); }, 8);
  root.webkitRequestFullscreen = () => { change(root); }; doc.webkitExitFullscreen = () => { change(null); };
  const fs = createFullscreen(doc);
  assert.equal(fs.enabled(), true);
  fs.follow(true); fs.follow(false); await wait(80);
  assert.equal(fs.active(), false);
});
// Entscheid Guy (5.12.2026 Abend): kurzes Escape beendet das Vollbild wieder – sofern es nicht zuerst etwas anderes schliesst.
test("kurzes Escape beendet das Vollbild aus der Kopfzeile; ein Escape, das schon etwas anderes geschlossen hat, nicht", async () => {
  const win = makeDom(); const fake = fakeFullscreen(win); const doc = win.document;
  const fs = createFullscreen(doc); const b = fs.button(h(doc));
  b.click(); await tick(); assert.equal(fs.active(), true);
  const taken = (ev) => { if (ev.key === "Escape") ev.preventDefault(); };
  doc.addEventListener("keydown", taken);
  doc.body.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); await tick();
  assert.equal(fs.active(), true, "Escape hat schon ein Menü geschlossen");
  doc.removeEventListener("keydown", taken);
  doc.body.dispatchEvent(new win.KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true })); await tick();
  assert.equal(fs.active(), true, "andere Tasten nicht");
  const ev = new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  doc.body.dispatchEvent(ev); await tick();
  assert.equal(fs.active(), false); assert.equal(fake.calls.exit, 1); assert.equal(ev.defaultPrevented, true);
  assert.equal(b.getAttribute("aria-pressed"), "false");
  doc.body.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); await tick();
  assert.equal(fake.calls.exit, 1, "ohne Vollbild: nichts");
});
