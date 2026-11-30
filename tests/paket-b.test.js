// Paket B (30.11.2026, alle in Variante A): Abschluss der Lektion, «Heute», Tafel und Text, Karteikarten.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db, { hash = "" } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" + hash });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick();
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const lessonWith = (extra = {}) => ({ ...sampleLesson(), id: "l1", next: [{ topic: "Machine Catalogs", why: "Grundlage." }], ...extra });
async function finish(settings) {
  const db = fakeDb(); db.data.set("lessons/l1", lessonWith()); db.data.set("settings/main", { voice: "off", mode: "normal", pauseAtDemo: false, ...settings });
  const r = await boot(db);
  r.$('svg.map [data-id="l1"]').dispatchEvent(new r.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => r.$("#lesson-end") && !r.$("#lesson-end").hidden);
  return { ...r, db };
}

// ---------- 1A Abschlusskarte ----------
test("nach dem letzten Schritt: Abschlusskarte mit allen Schritten, Fragen und nächstem Thema", async () => {
  const { $, $$ } = await finish({ purpose: "learn" });
  const end = $("#lesson-end");
  assert.match(end.querySelector("h3").textContent, /^Lektion fertig: /);
  assert.equal(end.querySelectorAll("ol li").length, sampleLesson().steps.length);
  assert.ok(end.querySelector('[data-act="end-test"]'));
  assert.match(end.querySelector('[data-act="end-next"]').textContent, /Machine Catalogs/);
  assert.match(end.textContent, /Karten? dieser Lektion komm(t|en) ab morgen wieder/);
  end.querySelector('[data-act="end-test"]').click(); await tick();
  assert.equal($("#tab-test").getAttribute("aria-selected"), "true");
  assert.equal($$("#selftest[open]").length, 1);
});
test("Abschlusskarte im Modus Entdecken: einmaliges Angebot, die Karten wiederkommen zu lassen; «Ja» schaltet auf Lernen", async () => {
  const { $, db } = await finish({ purpose: "explore" });
  const end = $("#lesson-end");
  assert.match(end.textContent, /Soll(en)? die (\d+ )?Karten? dieser Lektion ab morgen wiederkommen\?/);
  end.querySelector('[data-act="end-learn-yes"]').click(); await tick(30);
  assert.equal(db.data.get("settings/main").purpose, "learn");
});
test("«Nicht mehr fragen» merkt sich die Wahl", async () => {
  const { $, db } = await finish({ purpose: "explore" });
  $('#lesson-end [data-act="end-learn-never"]').click(); await tick(30);
  assert.equal(db.data.get("settings/main").learnOffer, false);
  assert.doesNotMatch($("#lesson-end").textContent, /wiederkommen\?/);
});
test("ein Schritt zurück blendet die Abschlusskarte aus", async () => {
  const { $ } = await finish({});
  $('[data-act="prev"]').click(); await tick(30);
  assert.equal($("#lesson-end").hidden, true);
});
