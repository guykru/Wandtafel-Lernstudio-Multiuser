// Erzählmodus in der App: Einstellung, Sicherung, Lektion (Spezifikation 2026-11-30-erzaehlmodus-design.md).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { EN } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-11-30T10:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db, hash = "") {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  return { win, $ };
}
const submit = (win, el) => el.closest("form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));

test("Einstellung «Schrift, Stimme und Tafel»: Standard Erzählmodus, Wahl wird gespeichert", async () => {
  assert.equal(DEFAULT_SETTINGS.narration, "story");
  const db = fakeDb(); db.data.set("settings/main", { voice: "off" });
  const { win, $ } = await boot(db, "#profil");
  const box = $("#set-narration");
  assert.ok(box, "Block vorhanden");
  assert.equal(box.closest("#set-voice-group") !== null, true, "im Abschnitt «Stimme und Wiedergabe»");
  assert.equal(box.querySelector("legend").textContent, "Schrift, Stimme und Tafel");
  const radios = [...box.querySelectorAll('input[type="radio"]')];
  assert.deepEqual(radios.map((r) => r.value), ["story", "calm", "classic"]);
  assert.equal(radios.find((r) => r.checked).value, "story");
  radios[1].checked = true; submit(win, radios[1]); await tick(40);
  assert.equal(db.data.get("settings/main").narration, "calm");
});
test("Einstellung: bei «Ruhiger Darstellung» sagt ein Satz, dass ruhig gilt; unbekannter Wert zeigt den Erzählmodus", async () => {
  const db = fakeDb(); db.data.set("settings/main", { voice: "off", narration: "wild", calm: true });
  const { $ } = await boot(db, "#profil");
  assert.equal($('#set-narration input[value="story"]').checked, true);
  assert.match($("#narration-note").textContent, /«Ruhig: Satz am Kasten»/);
});
test("Sicherung: narration geht mit, unbekannte Werte werden abgewiesen", async () => {
  const b = createStore(fakeDb());
  await b.importAll({ app: "wandtafel-lernstudio", version: 1, lessons: [], settings: { narration: "calm" } });
  assert.equal((await b.getSettings()).narration, "calm");
  await b.importAll({ app: "wandtafel-lernstudio", version: 1, lessons: [], settings: { narration: "laut" } });
  assert.equal((await b.getSettings()).narration, "calm");
});
test("Englische Oberfläche: neue Texte sind übersetzt", () => {
  for (const t of ["Schrift, Stimme und Tafel", "Erzählmodus (mit Bewegung)", "Ruhig: Satz am Kasten", "Wie bisher (pro Satz)"]) assert.ok(EN.has(t), t);
});

const openL1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };
test("Lektion: Standard Erzählmodus – Wörter verknüpft, Element und Wort im selben Farbton; «Wie bisher» ohne", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, calm: false });
  const { win, $ } = await boot(db);
  await openL1($, win);
  await waitFor(() => $(".spoken [data-link]"));
  const link = $('.spoken [data-link="a"]');
  const tint = [...link.classList].find((c) => /^tint-\d$/.test(c));
  assert.ok($('svg.board [data-el="a"]').classList.contains(tint));
  assert.equal($("svg.board").getAttribute("data-narr"), "story");
  db.data.set("settings/main", { voice: "off", autoPlay: false, narration: "classic" });
  const second = await boot(db);
  await openL1(second.$, second.win);
  assert.equal(second.$(".spoken [data-link]"), null);
  assert.equal(second.$("svg.board").hasAttribute("data-narr"), false);
});
test("Lektion: «Ruhige Darstellung» macht aus dem Erzählmodus den ruhigen Modus", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, calm: true });
  const { win, $ } = await boot(db);
  await openL1($, win);
  assert.equal($("svg.board").getAttribute("data-narr"), "calm");
});
