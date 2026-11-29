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
test("höchstens 20 Einträge; die Zeilen sind lesbar und die neueste steht zuerst", () => {
  const { log, scroll, tick } = setup();
  for (let i = 1; i <= 25; i++) { tick(1000); scroll(i % 2 ? 500 : 0); }
  assert.equal(log.list().length, 20);
  const lines = jumpLogLines(log.list());
  assert.match(lines[0], /^\d{2}:\d{2}:\d{2} · von 0 nach 500 · Fokus: .+ · Schritt 2, Claude-Stimme$/);
  assert.deepEqual(jumpLogLines(null), []);
  assert.match(jumpLogLines([{ at: 0, from: 1, to: 200, height: [600, 520], focus: "", context: "" }])[0], /Fensterhöhe 600 → 520 · Fokus: –$/);
});
