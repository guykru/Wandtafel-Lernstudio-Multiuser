// «Jetzt abarbeiten» arbeitet alles ab (30.11.2026): Der Task schafft 5 Aufträge pro Lauf; die App startet ihn erneut, bis nichts mehr offen ist.
import test from "node:test";
import assert from "node:assert/strict";
import { createDrain } from "../src/queue-drain.js";

const MIN = 60000;
// Warteschlange als Liste { id, st }; counts() liefert, was die App aus state.queue zählt.
function setup({ fire = async () => "started", n = 7 } = {}) {
  let t = 0; const timers = [];
  const items = Array.from({ length: n }, (_, i) => ({ id: "q" + i, st: "open" }));
  const states = []; const fires = [];
  const counts = () => ({
    open: items.filter((x) => x.st === "open").length, working: items.filter((x) => x.st === "working").length,
    error: items.filter((x) => x.st === "error").length, openIds: items.filter((x) => x.st === "open").map((x) => x.id),
  });
  const d = createDrain({ fire: async () => { fires.push(t); return fire(); }, counts, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: (s) => states.push(s) });
  const advance = async (ms) => { t += ms; for (const x of timers.splice(0).sort((a, b) => a.at - b.at)) { if (x.at <= t) await x.fn(); else timers.push(x); } };
  const set = async (i, st) => { items[i].st = st; await d.update(); };
  return { d, items, states, fires, advance, set, tick: async (ms) => { await advance(ms); await d.update(); } };
}

test("ein Lauf ist erst vorbei, wenn eine Weile nichts mehr läuft – nicht in der Lücke zwischen zwei Einträgen", async () => {
  const s = setup();
  await s.d.start();
  await s.set(0, "working"); await s.set(0, "done");          // kurz working 0 zwischen zwei Einträgen
  await s.tick(30000);
  await s.set(1, "working");
  assert.equal(s.fires.length, 1, "kein zweiter Start mitten im Lauf");
  await s.set(1, "done");
  await s.tick(4 * MIN);                                       // jetzt ist es ruhig: Lauf vorbei, noch 5 offen
  assert.equal(s.fires.length, 2);
});

test("arbeitet alles ab und meldet am Schluss auch Fehler", async () => {
  const s = setup({ n: 3 });
  await s.d.start();
  await s.set(0, "working"); await s.set(0, "done"); await s.set(1, "working"); await s.set(1, "error"); await s.set(2, "working"); await s.set(2, "done");
  assert.equal(s.d.active(), false);
  assert.equal(s.states.at(-1).kind, "done"); assert.equal(s.states.at(-1).failed, 1);
});

test("ohne Fortschritt hört es auf; neue Aufträge zählen nicht als Stillstand", async () => {
  const s = setup();
  await s.d.start();
  await s.set(0, "working"); await s.set(0, "open");
  await s.tick(4 * MIN);
  assert.equal(s.d.active(), false); assert.equal(s.states.at(-1).kind, "stalled");
  const u = setup({ n: 2 });
  await u.d.start();
  await u.set(0, "working"); await u.set(0, "done");
  u.items.push({ id: "neu1", st: "open" }, { id: "neu2", st: "open" });  // während des Laufs neu dazu: offen bleibt 3 > 2
  await u.tick(4 * MIN);
  assert.equal(u.d.active(), true); assert.equal(u.fires.length, 2);
});

test("lässt sich anhalten; ein Start, der nicht klappt, beendet den Ablauf mit Meldung", async () => {
  const s = setup();
  await s.d.start(); s.d.stop();
  assert.equal(s.d.active(), false); assert.equal(s.states.at(-1).kind, "stopped");
  const f = setup({ fire: async () => "not_connected" });
  await f.d.start();
  assert.equal(f.d.active(), false); assert.equal(f.states.at(-1).kind, "failed"); assert.equal(f.states.at(-1).result, "not_connected");
});

test("ein eben gestarteter Lauf («recent») wird abgewartet, nicht ein zweites Mal gestartet", async () => {
  const s = setup({ fire: async () => (s.fires.length === 1 ? "recent" : "started") });
  await s.d.start();
  assert.equal(s.d.active(), true);
  await s.tick(2 * MIN + 10000);
  await s.set(0, "working");                                   // der fremde Lauf arbeitet noch
  await s.tick(2 * MIN);
  assert.equal(s.fires.length, 1);
  await s.set(0, "done"); await s.tick(4 * MIN);
  assert.equal(s.fires.length, 2);
});

test("ein schneller Lauf ohne sichtbares «working» wird an weniger offenen Einträgen erkannt; ganz ohne Start nach 10 Minuten", async () => {
  const s = setup();
  await s.d.start();
  s.items[0].st = "done"; await s.tick(4 * MIN);
  assert.equal(s.fires.length, 2);
  const w = setup();
  await w.d.start();
  await w.tick(9 * MIN); assert.equal(w.d.active(), true);
  await w.tick(2 * MIN); assert.equal(w.d.active(), false); assert.equal(w.states.at(-1).kind, "stalled");
});

test("ein Eintrag, der hängen bleibt («working» ohne jede Änderung), blockiert nicht stundenlang: nach gut 45 Minuten gilt der Lauf als vorbei", async () => {
  const s = setup();
  await s.d.start();
  await s.set(0, "working"); await s.set(0, "done"); await s.set(1, "working"); // Lauf bricht mitten in Eintrag 1 ab
  for (let i = 0; i < 40; i++) await s.tick(MIN);
  assert.equal(s.fires.length, 1, "vor 45 Minuten kein nutzloser Start (der Task überspränge den Eintrag)");
  for (let i = 0; i < 8; i++) await s.tick(MIN);
  assert.equal(s.fires.length, 2);
});
test("abgebrochener Lauf ohne jeden Fortschritt: wird der Eintrag nach 45 Minuten wieder offen, startet ein neuer Lauf statt «Stillstand» (1.12.2026)", async () => {
  const s = setup({ n: 1 });
  await s.d.start();
  await s.set(0, "working");                      // der Lauf bricht hier ab (Nutzungslimit)
  for (let i = 0; i < 45; i++) await s.tick(MIN);
  await s.set(0, "open");                         // die App wertet den Eintrag wieder als offen
  for (let i = 0; i < 4; i++) await s.tick(MIN);
  assert.equal(s.d.active(), true); assert.equal(s.fires.length, 2);
});

test("arbeitet schon ein Lauf, startet «Jetzt abarbeiten» keinen zweiten, sondern wartet ihn ab", async () => {
  const s = setup();
  s.items[0].st = "working";
  await s.d.start();
  assert.equal(s.fires.length, 0); assert.equal(s.d.active(), true);
  await s.set(0, "done"); await s.tick(4 * MIN);
  assert.equal(s.fires.length, 1);
});

test("jeder Startversuch zählt («unclear» eingeschlossen); nach der Höchstzahl hört es mit eigener Meldung auf", async () => {
  const s = setup({ n: 200, fire: async () => "unclear" });
  await s.d.start();
  for (let k = 0; k < 30 && s.d.active(); k++) { const i = s.items.findIndex((x) => x.st === "open"); await s.set(i, "working"); await s.set(i, "done"); await s.tick(4 * MIN); }
  assert.equal(s.d.active(), false);
  assert.equal(s.states.at(-1).kind, "limit");
  assert.ok(s.fires.length <= 10);
});
