import test from "node:test";
import assert from "node:assert/strict";
import { AUTO_CRON, MANUAL_CRON, TASK_MODEL, createScheduler, scheduleLine } from "../src/task-schedule.js";
import { RUN_HOURS } from "../src/sources.js";
import { queueLabel } from "../src/queue.js";

const ID = "trig_01SsHqvTyHF6WwJgvdBoimss";
const now = new Date("2026-11-28T11:00:00Z"); // 12:00 Zürich

test("Zeitpläne: automatisch 7–22 Uhr alle 3 Stunden, von Hand ein Termin, der fast nie kommt", () => {
  assert.equal(AUTO_CRON, "CRON_TZ=Europe/Zurich 0 7-22/3 * * *");
  assert.equal(MANUAL_CRON, "CRON_TZ=Europe/Zurich 0 0 29 2 *");
  assert.deepEqual(RUN_HOURS, [7, 10, 13, 16, 19, 22]); // gleich wie AUTO_CRON
  assert.equal(TASK_MODEL, "claude-opus-5-5");
});

test("Umschalten schickt nur ID, Zeitplan und Modell – nie den Auftragstext", async () => {
  const calls = [];
  const mcp = { callTool: async (...a) => { calls.push(a); return { payload: { trigger: { next_run_at: "2026-11-28T12:00:10Z" } } }; } };
  const s = createScheduler({ mcp, taskId: () => ID });
  const r = await s.set(true);
  assert.equal(r.state, "ok");
  assert.equal(r.nextRunAt, "2026-11-28T12:00:10Z");
  assert.deepEqual(calls, [["Claude Code Remote", "update_trigger", { trigger_id: ID, cron_expression: AUTO_CRON, model: TASK_MODEL }]]);
  await s.set(false);
  assert.deepEqual(calls[1][2], { trigger_id: ID, cron_expression: MANUAL_CRON, model: TASK_MODEL });
});

test("Umschalten: ohne Task, ohne Bestätigung, ohne Connector oder mit Fehler wird nichts behauptet", async () => {
  const ok = { callTool: async () => ({ payload: {} }) };
  assert.equal((await createScheduler({ mcp: ok, taskId: () => "" }).set(true)).state, "no_task");
  assert.equal((await createScheduler({ mcp: ok, taskId: () => ID, trusted: () => false }).set(true)).state, "task_changed");
  assert.equal((await createScheduler({ mcp: null, taskId: () => ID }).set(true)).state, "no_mcp");
  const fail = (code) => createScheduler({ mcp: { callTool: async () => { throw { code }; } }, taskId: () => ID }).set(true);
  assert.equal((await fail("not_in_manifest")).state, "no_permission"); // Prüfung 11: Freigeben hilft hier nicht
  assert.equal((await fail("approval_required")).state, "needs_approval");
  assert.equal((await fail("server_not_connected")).state, "not_connected");
  assert.equal((await fail("tool_error")).state, "failed");
  const hang = createScheduler({ mcp: { callTool: () => new Promise(() => {}) }, taskId: () => ID, timeoutMs: 20 });
  assert.equal((await hang.set(true)).state, "unclear"); // vielleicht doch angekommen (Review)
  assert.equal((await fail("server_unavailable")).state, "unclear");
});

test("Zeile zum nächsten automatischen Lauf", () => {
  assert.equal(scheduleLine(false, now), "Nächster automatischer Lauf: keiner");
  assert.equal(scheduleLine(true, now), "Nächster automatischer Lauf: heute kurz nach 13:00");
  assert.equal(scheduleLine(true, new Date("2026-11-28T21:30:00Z")), "Nächster automatischer Lauf: morgen kurz nach 07:00");
});

test("Warteschlange: von Hand (Standard) wartet auf «Jetzt abarbeiten», automatisch nennt den nächsten Lauf", () => {
  assert.equal(queueLabel({ status: "open", type: "url" }, now), "Wartet auf «Jetzt abarbeiten»");
  assert.equal(queueLabel({ status: "open", type: "url" }, now, true), "Wartet – nächster Lauf kurz nach 13:00");
});

test("Englisch: neue Texte sind übersetzt", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const tr = (t) => EN.get(t) ?? EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean);
  for (const t of ["Wartet auf «Jetzt abarbeiten»", "FSLogix – Wartet auf «Jetzt abarbeiten»", "Nächster automatischer Lauf: keiner",
    "Nächster automatischer Lauf: heute kurz nach 13:00", "Nur von Hand", "Automatisch alle 3 Stunden", "Recherche-Task"]) assert.ok(tr(t), t);
});

test("Review: Zeitlimit heisst «unklar», nicht «nicht geklappt»", async () => {
  const { scheduleText } = await import("../src/task-schedule.js");
  assert.match(scheduleText("unclear"), /Unklar/);
});
test("Review: «Alle Lektionen erneuern» verspricht keinen automatischen Lauf", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/renew-all.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /macht der nächste Lauf weiter/);
});
