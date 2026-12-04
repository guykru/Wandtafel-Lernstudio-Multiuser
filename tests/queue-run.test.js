import test from "node:test";
import assert from "node:assert/strict";
import { createQueueRunner, runText } from "../src/queue-run.js";

const TASK = { server: "Claude Code Remote", tool: "fire_trigger" };
function setup({ taskId = "trig_abc", mcp = "ok", open = true } = {}) {
  let t = 1000000; const calls = []; const timers = [];
  const client = mcp === null ? null : { callTool: async (...a) => { calls.push(a); if (mcp !== "ok") throw { code: mcp }; return {}; } };
  const run = createQueueRunner({ mcp: client, task: TASK, taskId: () => taskId, now: () => t, hasOpen: () => open,
    later: (fn, ms) => { timers.push({ fn, ms }); return timers.length; } });
  return { run, calls, timers, tick: (ms) => { t += ms; } };
}

test("fire startet den geplanten Task mit seiner ID", async () => {
  const { run, calls } = setup();
  assert.equal(await run.fire(), "started");
  assert.deepEqual(calls, [["Claude Code Remote", "fire_trigger", { trigger_id: "trig_abc" }]]);
});
test("ohne Task-ID, ohne Connector im Fenster: klare Zustände, kein Aufruf", async () => {
  const a = setup({ taskId: "" }); assert.equal(await a.run.fire(), "no_task"); assert.equal(a.calls.length, 0);
  const b = setup({ mcp: null }); assert.equal(await b.run.fire(), "no_mcp");
});
test("Fehler des Connectors werden eingeordnet", async () => {
  assert.equal(await setup({ mcp: "server_not_connected" }).run.fire(), "not_connected");
  assert.equal(await setup({ mcp: "approval_required" }).run.fire(), "needs_approval");
  assert.equal(await setup({ mcp: "upstream_error" }).run.fire(), "unclear");
  assert.equal(await setup({ mcp: "etwas_anderes" }).run.fire(), "failed");
});
test("innerhalb von zwei Minuten nach einem Start kein zweiter Start", async () => {
  const { run, calls, tick } = setup();
  await run.fire(); tick(60000);
  assert.equal(await run.fire(), "recent");
  assert.equal(calls.length, 1);
  tick(61000);
  assert.equal(await run.fire(), "started");
});
test("soon: startet sofort; lief eben ein Lauf, folgt genau ein weiterer Start danach – nur wenn dann noch etwas offen ist", async () => {
  const a = setup();
  assert.equal(await a.run.soon(), "started");
  a.tick(10000);
  assert.equal(await a.run.soon(), "queued");
  assert.equal(await a.run.soon(), "queued");
  assert.equal(a.timers.length, 1, "nur ein Nachlauf");
  assert.ok(a.timers[0].ms >= 110000 && a.timers[0].ms <= 150000);
  a.tick(a.timers[0].ms); await a.timers[0].fn();
  assert.equal(a.calls.length, 2);
  const b = setup({ open: false });
  await b.run.soon(); b.tick(10000); await b.run.soon();
  b.tick(b.timers[0].ms); await b.timers[0].fn();
  assert.equal(b.calls.length, 1, "nichts mehr offen: kein Nachlauf");
});
test("zwei gleichzeitige Starts lösen nur einen Aufruf aus", async () => {
  const { run, calls } = setup();
  const [x, y] = await Promise.all([run.fire(), run.fire()]);
  assert.equal(calls.length, 1);
  assert.deepEqual([x, y].sort(), ["recent", "started"]);
});
test("runText: verständliche Meldung zu jedem Zustand", () => {
  for (const s of ["started", "queued", "recent", "no_task", "no_mcp", "not_connected", "needs_approval", "unclear", "failed"]) assert.ok(runText(s, "kurz nach 16:00").length > 20, s);
  assert.match(runText("no_mcp", "kurz nach 16:00"), /kurz nach 16:00/);
  assert.match(runText("started"), /gestartet/);
});

test("ein hängender Start gibt nach dem Zeitlimit «unclear» zurück statt ewig zu warten", async () => {
  const run = createQueueRunner({ mcp: { callTool: () => new Promise(() => {}) }, task: TASK, taskId: () => "trig_abc", now: () => 5000000, timeoutMs: 30 });
  assert.equal(await run.fire(), "unclear");
});
test("fire({ after }) übergeht die Sperrzeit nur, wenn seit «after» kein anderer Start war (Folgestart beim Abarbeiten, 4.12.2026); ein Start im Aufruf sperrt immer", async () => {
  const { run, calls, tick } = setup();
  await run.fire(); const mine = 1000000; tick(30000);
  assert.equal(await run.fire(), "recent");
  assert.equal(await run.fire({ after: mine }), "started", "nur der eigene Start lag in der Sperrzeit");
  tick(10000);
  assert.equal(await run.fire({ after: mine }), "recent", "inzwischen ein anderer Start (hier der eben ausgelöste): Sperrzeit gilt");
  assert.equal(calls.length, 2);
  tick(200000);
  const a = run.fire({ after: 2e9 }), b = run.fire({ after: 2e9 });
  assert.equal(await b, "recent", "ein Start im Aufruf sperrt");
  await a;
});
test("soon: drei gezielte Starts kurz nacheinander ergeben drei Läufe (ein Auftrag pro Lauf, Prüfer W3)", async () => {
  const a = setup();
  assert.equal(await a.run.soon(), "started");
  a.tick(5000); assert.equal(await a.run.soon(), "queued");
  a.tick(5000); assert.equal(await a.run.soon(), "queued");
  for (let k = 0; k < 5 && a.timers.length; k++) { const x = a.timers.shift(); a.tick(x.ms); await x.fn(); }
  assert.equal(a.calls.length, 3);
});
