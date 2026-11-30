// «Jetzt abarbeiten» arbeitet alles ab (30.11.2026): Der Task schafft 5 Aufträge pro Lauf; die App startet ihn erneut, bis nichts mehr offen ist.
import test from "node:test";
import assert from "node:assert/strict";
import { createDrain } from "../src/queue-drain.js";

function setup({ fire = async () => "started" } = {}) {
  let t = 0; const timers = [];
  const q = { open: 7, working: 0 };
  const states = []; const fires = [];
  const d = createDrain({ fire: async () => { fires.push(t); return fire(); }, counts: () => ({ ...q }), now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: (s) => states.push(s) });
  const advance = async (ms) => { t += ms; for (const x of timers.splice(0).sort((a, b) => a.at - b.at)) { if (x.at <= t) await x.fn(); else timers.push(x); } };
  return { d, q, states, fires, advance, setT: (v) => { t = v; } };
}

test("startet, wartet auf das Ende des Laufs und startet erneut, bis nichts mehr offen ist", async () => {
  const s = setup();
  await s.d.start();
  assert.equal(s.fires.length, 1);
  s.q.working = 5; s.q.open = 2; await s.d.update();   // der Task hat angefangen
  s.q.working = 0; await s.d.update();                  // Lauf fertig, 2 offen
  assert.equal(s.fires.length, 2, "zweiter Lauf");
  s.q.working = 2; s.q.open = 0; await s.d.update();
  s.q.working = 0; await s.d.update();
  assert.equal(s.fires.length, 2);
  assert.equal(s.d.active(), false);
  assert.equal(s.states.at(-1).kind, "done");
});

test("ohne Fortschritt (gleich viele offen nach einem Lauf) hört es auf und sagt es", async () => {
  const s = setup();
  await s.d.start();
  s.q.working = 1; await s.d.update();
  s.q.working = 0; s.q.open = 7; await s.d.update();
  assert.equal(s.d.active(), false);
  assert.equal(s.states.at(-1).kind, "stalled");
});

test("lässt sich anhalten; ein Start, der nicht klappt, beendet den Ablauf mit Meldung", async () => {
  const s = setup();
  await s.d.start(); s.d.stop();
  assert.equal(s.d.active(), false); assert.equal(s.states.at(-1).kind, "stopped");
  const f = setup({ fire: async () => "not_connected" });
  await f.d.start();
  assert.equal(f.d.active(), false); assert.equal(f.states.at(-1).kind, "failed"); assert.equal(f.states.at(-1).result, "not_connected");
});

test("ein eben gestarteter Lauf («recent») sperrt den Start: nach der Sperrzeit wird erneut gestartet", async () => {
  const s = setup({ fire: async () => (s.fires.length === 1 ? "recent" : "started") });
  await s.d.start();
  assert.equal(s.d.active(), true);
  await s.advance(125001);
  assert.equal(s.fires.length, 2);
});

test("beginnt der Task nach 10 Minuten nicht sichtbar, gilt der Lauf als vorbei", async () => {
  const s = setup();
  await s.d.start();
  s.q.open = 3; await s.advance(10 * 60000 + 1);      // nichts lief sichtbar, aber es ist weniger offen
  assert.equal(s.fires.length, 2);
});
