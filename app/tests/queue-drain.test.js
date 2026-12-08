// «Jetzt abarbeiten» (4.12.2026): Der Task erledigt einen Auftrag pro Lauf; die App startet Lauf um Lauf, bis nichts mehr offen ist.
import test from "node:test";
import assert from "node:assert/strict";
import { createDrain } from "../src/queue-drain.js";
import { createQueueRunner } from "../src/queue-run.js";

const MIN = 60000, SEC = 1000;
// Warteschlange als Liste { id, st }; counts() liefert, was die App aus state.queue zählt.
function setup({ fire = async () => "started", n = 7, real = false } = {}) {
  let t = 0; const timers = []; const calls = [];
  // real: der echte Runner mit Sperrzeit; calls hält die Zeitpunkte der Task-Starts fest
  const runner = real ? createQueueRunner({ mcp: { callTool: async () => { calls.push(t); } }, task: { server: "s", tool: "f" }, taskId: () => "trig_abcdef", now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }) }) : null;
  if (real) fire = (o) => runner.fire(o);
  const items = Array.from({ length: n }, (_, i) => ({ id: "q" + i, st: "open" }));
  const states = []; const fires = []; const opts = [];
  const counts = () => ({
    open: items.filter((x) => x.st === "open").length, working: items.filter((x) => x.st === "working").length,
    error: items.filter((x) => x.st === "error").length, openIds: items.filter((x) => x.st === "open").map((x) => x.id),
  });
  const d = createDrain({ fire: async (o) => { fires.push(t); opts.push(o); return fire(o); }, counts, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: (s) => states.push(s) });
  // Zeit vorrücken; fällige Zeitgeber laufen (wie setTimeout), danach kein zusätzliches update()
  const advance = async (ms) => { const end = t + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const x = timers[0]; if (!x || x.at > end) break; timers.shift(); t = x.at; await x.fn(); } t = end; };
  const set = async (i, st) => { items[i].st = st; await d.update(); };
  const finish = async (i, st = "done") => { await set(i, "working"); await advance(30 * SEC); await set(i, st); }; // ein Lauf erledigt genau einen Auftrag
  return { d, items, states, fires, opts, advance, set, finish, timers, calls, runner, tick: async (ms) => { await advance(ms); await d.update(); } };
}

test("nach einem erledigten Auftrag startet der nächste Lauf nach rund 20 Sekunden, nicht früher – ohne Minuten-Abfrage", async () => {
  const s = setup();
  await s.d.start();
  assert.equal(s.fires.length, 1);
  await s.advance(45 * SEC);
  await s.finish(0);
  await s.advance(15 * SEC);
  assert.equal(s.fires.length, 1, "nicht vor 20 Sekunden Ruhe");
  await s.advance(10 * SEC);           // nur der Zeitgeber, kein update() von aussen
  assert.equal(s.fires.length, 2);
  assert.deepEqual(s.opts[1], { after: 0 }, "Folgestart übergeht die Sperrzeit, wenn seit dem eigenen Start kein anderer kam");
  assert.equal(s.opts[0], undefined, "der erste Start beim Klick nicht");
});

test("arbeitet alles ab, Lauf um Lauf, und meldet am Schluss auch Fehler", async () => {
  const s = setup({ n: 3 });
  await s.d.start();
  await s.finish(0); await s.advance(25 * SEC);
  await s.finish(1, "error"); await s.advance(25 * SEC);
  await s.finish(2);
  assert.equal(s.fires.length, 3);
  assert.equal(s.d.active(), false);
  assert.equal(s.states.at(-1).kind, "done"); assert.equal(s.states.at(-1).failed, 1);
});

test("nie zwei Läufe gleichzeitig: solange etwas «in Arbeit» ist, kein Start; gleichzeitige Aktualisierungen starten nur einmal", async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const s = setup({ fire: async () => (s.fires.length === 1 ? "started" : (await gate, "started")) });
  await s.d.start();
  await s.set(0, "working");
  for (let i = 0; i < 10; i++) await s.tick(MIN);
  assert.equal(s.fires.length, 1, "kein Start, solange ein Eintrag in Arbeit ist");
  await s.set(0, "done");
  const pending = s.advance(25 * SEC);        // Folgestart beginnt und hängt im Aufruf
  await new Promise((r) => setImmediate(r));
  assert.equal(s.fires.length, 2);
  await Promise.all([s.d.update(), s.d.update(), s.d.update()]);
  assert.equal(s.fires.length, 2, "während ein Start unterwegs ist, kein zweiter");
  release(); await pending; await s.d.update();
  assert.equal(s.fires.length, 2);
});

test("Lücke zwischen «Mehrfach abgebrochen» und dem nächsten Kandidaten startet keinen zweiten Lauf", async () => {
  const s = setup();
  await s.d.start();
  await s.advance(40 * SEC);
  await s.set(0, "error");                    // der Lauf schreibt den Fehler direkt (ohne «working»)
  await s.advance(5 * SEC);
  await s.set(1, "working");                  // … und reserviert wenige Sekunden später den nächsten
  await s.advance(2 * MIN);
  assert.equal(s.fires.length, 1);
});

test("ein Lauf ohne Fortschritt beendet das Abarbeiten mit «Stillstand»; neue Aufträge zählen nicht als Stillstand", async () => {
  const s = setup();
  await s.d.start();
  await s.set(0, "working"); await s.set(0, "open");
  await s.tick(MIN);
  assert.equal(s.d.active(), false); assert.equal(s.states.at(-1).kind, "stalled");
  const u = setup({ n: 2 });
  await u.d.start();
  u.items.push({ id: "neu1", st: "open" }, { id: "neu2", st: "open" });  // während des Laufs neu dazu
  await u.finish(0);
  await u.advance(25 * SEC);
  assert.equal(u.d.active(), true); assert.equal(u.fires.length, 2);
  const w = setup();                                                   // ganz ohne sichtbaren Start
  await w.d.start();
  await w.tick(9 * MIN); assert.equal(w.d.active(), true);
  await w.tick(2 * MIN); assert.equal(w.d.active(), false); assert.equal(w.states.at(-1).kind, "stalled");
});

test("lässt sich anhalten; ein Start, der nicht klappt, beendet den Ablauf mit Meldung", async () => {
  const s = setup();
  await s.d.start(); s.d.stop();
  assert.equal(s.d.active(), false); assert.equal(s.states.at(-1).kind, "stopped");
  await s.finish(0); await s.advance(MIN);
  assert.equal(s.fires.length, 1, "nach dem Anhalten startet nichts mehr");
  const f = setup({ fire: async () => "not_connected" });
  await f.d.start();
  assert.equal(f.d.active(), false); assert.equal(f.states.at(-1).kind, "failed"); assert.equal(f.states.at(-1).result, "not_connected");
});

test("ein eben gestarteter Lauf («recent») wird abgewartet, nicht ein zweites Mal gestartet", async () => {
  const s = setup({ fire: async () => (s.fires.length === 1 ? "recent" : "started") });
  await s.d.start();
  assert.equal(s.d.active(), true);
  await s.advance(MIN);
  await s.set(0, "working");
  await s.tick(2 * MIN);
  assert.equal(s.fires.length, 1);
  await s.set(0, "done"); await s.advance(25 * SEC);
  assert.equal(s.fires.length, 2);
});

test("arbeitet schon ein Lauf, startet «Jetzt abarbeiten» keinen zweiten, sondern wartet ihn ab", async () => {
  const s = setup();
  s.items[0].st = "working";
  await s.d.start();
  assert.equal(s.fires.length, 0); assert.equal(s.d.active(), true);
  await s.set(0, "done"); await s.advance(25 * SEC);
  assert.equal(s.fires.length, 1);
});

test("ein Eintrag, der hängen bleibt, blockiert nicht stundenlang: nach gut 45 Minuten ohne Änderung startet ein Lauf", async () => {
  const s = setup();
  await s.d.start();
  await s.set(0, "working");                   // Lauf bricht mitten im Auftrag ab
  for (let i = 0; i < 40; i++) await s.tick(MIN);
  assert.equal(s.fires.length, 1);
  for (let i = 0; i < 8; i++) await s.tick(MIN);
  assert.equal(s.fires.length, 2);
});

test("abgebrochener Lauf ohne Fortschritt: wird der Eintrag nach 45 Minuten wieder offen, startet ein neuer Lauf statt «Stillstand»", async () => {
  const s = setup({ n: 1 });
  await s.d.start();
  await s.set(0, "working");
  for (let i = 0; i < 45; i++) await s.tick(MIN);
  await s.set(0, "open");                     // die App wertet den Eintrag wieder als offen
  await s.tick(MIN);
  assert.equal(s.d.active(), true); assert.equal(s.fires.length, 2);
});

test("Obergrenze: offene Aufträge beim Klick plus 3 Startversuche («unclear» zählt mit), danach eigene Meldung", async () => {
  const s = setup({ n: 4, fire: async () => "unclear" });
  await s.d.start();
  s.items.push(...Array.from({ length: 20 }, (_, i) => ({ id: "spaet" + i, st: "open" }))); // inzwischen kommen viele dazu
  for (let k = 0; k < 20 && s.d.active(); k++) { const i = s.items.findIndex((x) => x.st === "open"); await s.finish(i); await s.advance(25 * SEC); }
  assert.equal(s.d.active(), false);
  assert.equal(s.states.at(-1).kind, "limit");
  assert.equal(s.fires.length, 7);
});

test("Obergrenze höchstens 40 Starts, auch bei mehr offenen Aufträgen", async () => {
  const s = setup({ n: 60 });
  await s.d.start();
  for (let k = 0; k < 60 && s.d.active(); k++) { const i = s.items.findIndex((x) => x.st === "open"); await s.finish(i); await s.advance(25 * SEC); }
  assert.equal(s.fires.length, 40);
  assert.equal(s.states.at(-1).kind, "limit");
});

test("Stand: «Auftrag n von m» zählt die Läufe; die Gesamtzahl sinkt nicht, wenn ein Auftrag fertig ist", async () => {
  const s = setup({ n: 5 });
  await s.d.start();
  assert.equal(s.states.at(-1).runs, 1); assert.equal(s.states.at(-1).total, 5);
  await s.finish(0); await s.advance(25 * SEC);
  const st = s.states.filter((x) => x.kind === "running").at(-1);
  assert.equal(st.runs, 2); assert.equal(st.total, 5);
});

test("Prüfer W1/A: verschwindet ein Auftrag anderswo, während der eigene Lauf noch hochfährt, startet kein zweiter Lauf", async () => {
  const s = setup({ real: true });
  await s.d.start();
  await s.advance(10 * SEC); await s.set(3, "done");           // anderes Fenster oder Guy erledigt einen Auftrag
  await s.tick(100 * SEC);
  assert.equal(s.calls.length, 1, "der eigene Lauf ist noch nicht sichtbar: kein zweiter Start");
  await s.set(0, "working"); await s.advance(35 * SEC); await s.set(0, "done"); // der eigene Lauf erledigt seinen Auftrag
  await s.advance(25 * SEC);
  assert.equal(s.calls.length, 2);
});
test("Prüfer W1/C: hat inzwischen ein Einzelstart einen Lauf ausgelöst, übergeht der Folgestart die Sperrzeit nicht", async () => {
  const s = setup({ real: true });
  await s.d.start();
  await s.advance(30 * SEC); await s.set(0, "working"); await s.advance(210 * SEC); await s.set(0, "done");
  await s.advance(5 * SEC);
  assert.equal(await s.runner.soon(), "started");             // «Gründlich recherchieren» in diesem Fenster
  await s.advance(60 * SEC);
  assert.equal(s.calls.length, 2, "kein dritter Start neben dem Lauf des Einzelstarts");
  await s.set(1, "working"); await s.advance(100 * SEC); await s.set(1, "done");
  await s.advance(25 * SEC);
  assert.equal(s.calls.length, 3, "danach geht es weiter");
});
test("Prüfer W2: eine Lücke von 60 s zwischen «Mehrfach abgebrochen» und dem nächsten Kandidaten startet keinen zweiten Lauf", async () => {
  const s = setup({ real: true });
  await s.d.start();
  await s.advance(40 * SEC); await s.set(0, "error");
  await s.advance(60 * SEC); await s.set(1, "working");
  await s.advance(3 * MIN);
  assert.equal(s.calls.length, 1);
  await s.set(1, "done"); await s.advance(25 * SEC);
  assert.equal(s.calls.length, 2);
});
test("Folgestart, der an der Sperrzeit scheitert, wird nach ihrem Ende wiederholt (kein «Stillstand»)", async () => {
  const s = setup({ real: true });
  await s.d.start();
  await s.advance(5 * SEC); await s.set(0, "error");           // schneller Lauf ohne sichtbares «in Arbeit»
  await s.advance(4 * MIN);
  assert.equal(s.d.active(), true);
  assert.equal(s.calls.length, 2);
});
