// Prüfung 11 (2.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as raw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { createScheduler, scheduleText, scheduleLine } from "../src/task-schedule.js";

const startApp = (o) => startStepwise(raw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-28T11:00:00Z");
const ID = "trig_01SsHqvTyHF6WwJgvdBoimss";
async function boot({ caps = {}, hash = "" } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  return { win, $: (s) => win.document.querySelector(s) };
}
async function taskSettings(callTool, settings = {}, withMcp = true) {
  const db = fakeDb(); const calls = [];
  db.data.set("settings/main", { queueTask: ID, ...settings });
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-11-28T10:00:00.000Z" });
  const mcp = { callTool: async (...a) => { calls.push(a); return callTool(...a); } };
  const ctx = await boot({ caps: { db, sample: fakeSample([]), ...(withMcp ? { mcp } : {}) }, hash: "#profil" });
  return { ...ctx, db, calls };
}

test("P11-1: «Nur von Hand», Sofortstart scheitert: der Knopf in der Lektion startet nochmals und sagt, worauf der Auftrag wartet", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, queueTask: ID });
  let n = 0; const mcp = { callTool: async () => { n++; throw { code: "approval_required" }; } };
  const { win, $ } = await boot({ caps: { db, sample: fakeSample([]), mcp } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="research"]'));
  $('[data-act="research"]').click(); await waitFor(() => n === 1); await tick(40);
  const b = $('[data-act="research"]');
  assert.equal(b.textContent, "Jetzt starten");
  assert.equal(b.getAttribute("aria-disabled"), "false");
  assert.match(win.document.body.textContent, /wartet, bis du «Jetzt starten» drückst/);
  b.click(); await tick(60);
  assert.equal(n, 2, "zweiter Klick startet nochmals");
});

test("P11-2: die Wahl «Automatisch» aus einem anderen Fenster gilt beim Öffnen der Einstellungen", async () => {
  const { $, db, win } = await taskSettings(async () => ({ payload: {} }));
  assert.equal($("#set-task-manual").checked, true);
  db.data.set("settings/main", { ...db.data.get("settings/main"), taskAuto: true }); // Fenster B (ohne Benachrichtigung)
  win.location.hash = "#karte"; await tick(40); win.location.hash = "#profil"; await tick(60);
  assert.equal($("#set-task-auto").checked, true);
});

test("P11-2b: lässt sich die Wahl nicht speichern, sagt die Meldung das", async () => {
  const { $, db, win } = await taskSettings(async () => ({ payload: {} }));
  const orig = db.doc.bind(db);
  db.doc = (p) => { const d = orig(p); if (p === "settings/main") { d.set = async () => { throw { code: "unavailable" }; }; d.update = d.set; } return d; };
  $("#set-task-auto").checked = true; $("#set-task-auto").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(60);
  assert.match($("#task-msg").textContent, /nicht speichern/);
});

test("P11-3: «Jetzt abarbeiten» in den Einstellungen meldet einen gescheiterten Start als gescheitert", async () => {
  const a = await taskSettings(async () => { throw { code: "approval_required" }; });
  a.$('[data-act="task-run"]').click(); await tick(60);
  assert.doesNotMatch(a.$("#task-msg").textContent, /Abarbeiten läuft/);
  assert.match(a.$("#task-msg").textContent, /Freigabe/);
  const b = await taskSettings(async () => ({ payload: {} }), {}, false);
  b.$('[data-act="task-run"]').click(); await tick(60);
  assert.match(b.$("#task-msg").textContent, /nicht möglich/);
});

test("P11-4: fehlt der App die Berechtigung zum Umstellen, sagt die Meldung das statt «Freigabe»", async () => {
  const s = createScheduler({ mcp: { callTool: async () => { throw { code: "not_in_manifest" }; } }, taskId: () => ID });
  const r = await s.set(true);
  assert.equal(r.state, "no_permission");
  assert.match(scheduleText("no_permission"), /Berechtigung/);
  assert.match(scheduleText("no_permission"), /EINRICHTUNG/);
  const doc = (await import("node:fs")).readFileSync(new URL("../EINRICHTUNG.md", import.meta.url), "utf8");
  assert.match(doc, /"update_trigger"/);
});

test("P11-5: die Zeit des nächsten automatischen Laufs kommt vom Task, wenn er sie gemeldet hat", () => {
  assert.equal(scheduleLine(true, NOW, "2026-11-28T12:08:27Z"), "Nächster automatischer Lauf: heute um 13:08");
  assert.equal(scheduleLine(true, NOW, "2026-11-28T10:08:27Z"), "Nächster automatischer Lauf: heute kurz nach 13:00"); // vorbei: wieder gerechnet
  assert.equal(scheduleLine(true, NOW, "unsinn"), "Nächster automatischer Lauf: heute kurz nach 13:00");
});

test("P11-B3: die Kreide dreht auf dem kürzesten Weg (kein Kreiseln um 265° oder 310°)", async () => {
  const { nearestAngle } = await import("../src/narrate-motion.js");
  assert.equal(nearestAngle(40, 305), -55);
  assert.equal(nearestAngle(40, 350), -10);
  assert.equal(nearestAngle(-55, 40), 40);
  assert.equal(nearestAngle(145, 40), 40);
  assert.equal(nearestAngle(350, 40), 400);
  assert.equal(nearestAngle(null, 145), 145);
});
