import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-29T11:00:00Z");
async function boot({ db, mcp }) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), mcp })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  return { win, $: (s) => win.document.querySelector(s) };
}
const seeded = (settings) => { const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings }); return db; };
const openL1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };
const fakeMcp = (fail) => { const m = { calls: [], callTool: async (...a) => { m.calls.push(a); if (fail) throw { code: fail }; return {}; } }; return m; };

test("«Gründlich recherchieren» stellt den Auftrag ein und startet den geplanten Task sofort", async () => {
  const db = seeded({ queueTask: "trig_abc123" }), mcp = fakeMcp();
  const { $, win } = await boot({ db, mcp });
  await openL1($, win);
  $('[data-act="research"]').click(); await tick(60);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1);
  assert.deepEqual(mcp.calls, [["Claude Code Remote", "fire_trigger", { trigger_id: "trig_abc123" }]]);
  assert.match($("#lesson-msg").textContent, /Der Auftrag steht in der Warteschlange\. Der Lauf ist gestartet/);
});
test("ohne eingetragenen Task bleibt der Auftrag in der Warteschlange und die Meldung sagt, was fehlt", async () => {
  const db = seeded({}), mcp = fakeMcp();
  const { $, win } = await boot({ db, mcp });
  await openL1($, win);
  $('[data-act="research"]').click(); await tick(60);
  assert.equal(mcp.calls.length, 0);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1);
  assert.match($("#lesson-msg").textContent, /steht in der Warteschlange\. Es ist noch kein geplanter Task eingetragen/);
});
test("braucht der Start eine Freigabe, steht das da; der Auftrag geht nicht verloren", async () => {
  const db = seeded({ queueTask: "trig_abc123" });
  const { $, win } = await boot({ db, mcp: fakeMcp("approval_required") });
  await openL1($, win);
  $('[data-act="research"]').click(); await tick(60);
  assert.match($("#lesson-msg").textContent, /Der Start braucht deine Freigabe/);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1);
});
test("«Nur Probleme und Praxis prüfen» startet den Task ebenfalls sofort", async () => {
  const db = seeded({ queueTask: "trig_abc123" }), mcp = fakeMcp();
  const { $, win } = await boot({ db, mcp });
  await openL1($, win);
  $('[data-act="check"]').click(); await tick(60);
  assert.equal(mcp.calls.length, 1);
  assert.match($("#lesson-msg").textContent, /Schritte, Bilder und dein Fortschritt bleiben\. Der Lauf ist gestartet/);
});
test("«Jetzt abarbeiten» auf der Landkarte startet den Task und meldet es", async () => {
  const db = seeded({ queueTask: "trig_abc123" }), mcp = fakeMcp();
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "Neu", status: "open", createdAt: NOW.toISOString() });
  const { $ } = await boot({ db, mcp });
  $('[data-act="run-queue"]').click(); await tick(40);
  assert.equal(mcp.calls.length, 1);
  assert.match($("#queue-msg").textContent, /Der Lauf ist gestartet/);
  $('[data-act="run-queue"]').click(); await tick(40);
  assert.equal(mcp.calls.length, 1, "kein zweiter Start innerhalb von zwei Minuten");
  assert.match($("#queue-msg").textContent, /eben gestartet/);
});
