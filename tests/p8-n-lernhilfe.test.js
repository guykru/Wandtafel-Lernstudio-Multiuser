// Nachprüfung 8 (7.12.2026), n-2: eine beantwortete oder zugeklappte Erklärung hält eine neue Fassung nicht mehr auf; eine offene, unbeantwortete schon.
import test from "node:test";
import assert from "node:assert/strict";
import { open, waitFor, sleep } from "./p8-l-helfer.js";

async function setup() {
  const sample = async () => ({ text: JSON.stringify({ right: ["Stimmt"], gaps: [], wrong: [], step: null }) });
  const app = await open({ sample, settings: { purpose: "learn" } });
  const { $, win } = app;
  const box = $("#explain"); box.open = true; box.dispatchEvent(new win.Event("toggle"));
  const input = $("#explain-input"); input.value = "Ein Host Pool ist eine Gruppe von Hosts."; input.dispatchEvent(new win.Event("input", { bubbles: true }));
  return { ...app, box, input };
}
const newVersion = async ({ db }) => { const cur = db.data.get("lessons/l1");
  await db.doc("lessons/l1").set({ ...cur, editedAt: undefined, steps: cur.steps.map((s, i) => (i === 0 ? { ...s, title: "Neu: " + s.title } : s)) }); };
const nudge = async ({ $, win }) => { for (let k = 0; k < 3; k++) { $('[data-act="play"]')?.dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await sleep(30); } };

test("n-2: nach der Rückmeldung zugeklappt: die neue Fassung erscheint", async () => {
  const app = await setup(), { $, win, box } = app;
  $('[data-act="explain-send"]').click();
  await waitFor(() => $("#explain-result").textContent.includes("Stimmt"));
  box.open = false; box.dispatchEvent(new win.Event("toggle")); win.document.body.focus?.();
  const old = $('[data-act="play"]');
  await newVersion(app); await sleep(60); await nudge(app);
  await waitFor(() => $('[data-act="play"]') !== old);
  assert.doesNotMatch($("#lesson-msg").textContent, /sobald du fertig bist/);
});

test("n-2: beantwortet und offen: die neue Fassung wartet nicht", async () => {
  const app = await setup(), { $, win } = app;
  $('[data-act="explain-send"]').click();
  await waitFor(() => $("#explain-result").textContent.includes("Stimmt"));
  win.document.body.focus?.();
  const old = $('[data-act="play"]');
  await newVersion(app); await sleep(60); await nudge(app);
  await waitFor(() => $('[data-act="play"]') !== old);
});

test("n-2: offene, noch unbeantwortete Erklärung bleibt geschützt", async () => {
  const app = await setup(), { $, win, input } = app;
  win.document.body.focus?.();
  const old = $('[data-act="play"]');
  await newVersion(app); await sleep(60); await nudge(app);
  assert.equal($('[data-act="play"]'), old, "nicht neu aufgebaut");
  assert.equal(input.isConnected, true);
  assert.match($("#lesson-msg").textContent, /sobald du fertig bist/);
});
