// Prüfung 8, f-4: «Neu erzeugen» bestätigt – der Fokus bleibt auf «Neu erzeugen», solange Claude schreibt und nach einer unvollständigen Fassung.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";

async function open(sample) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-06" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-07T10:00:00"), wait: noWait, shrink: async (f) => f });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]') && $("#lesson-msg") && $('[data-act="regenerate"]'));
  const more = $("#lesson-more"); if (more) more.open = true;
  $('[data-act="regenerate"]').focus(); $('[data-act="regenerate"]').click();
  await waitFor(() => $('[data-act="regenerate-confirm"]'));
  $('[data-act="regenerate-confirm"]').focus();
  return { win, $, db };
}

test("f-4: während des Erzeugens liegt der Fokus auf «Neu erzeugen»; der Knopf ist mit aria-disabled gesperrt und ein Klick tut nichts", async () => {
  let calls = 0; const sample = async () => { calls++; return new Promise(() => {}); }; // Claude antwortet noch nicht
  const { win, $ } = await open(sample);
  $('[data-act="regenerate-confirm"]').click();
  await waitFor(() => calls >= 1 && /wird neu erzeugt/.test($("#lesson-msg").textContent));
  const btn = $('[data-act="regenerate"]');
  assert.equal(win.document.activeElement, btn);
  assert.equal(btn.disabled, false); assert.equal(btn.getAttribute("aria-disabled"), "true");
  btn.click();
  assert.equal($('[data-act="regenerate-confirm"]'), null, "keine zweite Rückfrage, solange es läuft");
  assert.equal(calls, 1);
});

test("f-4: nach einem Fehler ist der Knopf wieder frei und hat den Fokus noch", async () => {
  let fail; const sample = () => new Promise((_, rej) => { fail = rej; });
  const { win, $ } = await open(sample);
  $('[data-act="regenerate-confirm"]').click();
  await waitFor(() => typeof fail === "function" && /wird neu erzeugt/.test($("#lesson-msg").textContent));
  fail({ code: "rate_limited" });
  await waitFor(() => !$('[data-act="regenerate"]').hasAttribute("aria-disabled"));
  assert.equal(win.document.activeElement, $('[data-act="regenerate"]'));
  $('[data-act="regenerate"]').click();
  await waitFor(() => $('[data-act="regenerate-confirm"]'));
});
