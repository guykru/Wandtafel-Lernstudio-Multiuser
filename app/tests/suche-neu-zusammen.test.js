// «Neue Lektion» und Suche in einem Feld (Guy, 19.12.2026): beim Tippen steht zuoberst «＋ Neue Lektion zu …», darunter die Lektionen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

async function boot(settings) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  if (settings) db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-19T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$, doc: win.document };
}
const type = (win, el, v) => { el.value = v; el.dispatchEvent(new win.Event("input")); };
const key = (win, el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));

test("Ein Feld: Platzhalter nennt Suchen und neues Thema; der Knopf «Neue Lektion» steht nicht mehr im Weg", async () => {
  const { $, $$ } = await boot();
  await waitFor(() => $("#map-search"));
  assert.match($("#map-search").placeholder, /neues Thema/);
  assert.equal($$('[data-act="new-lesson"]').filter((b) => !b.hidden).length, 0, "kein sichtbarer Knopf");
});
test("Tippen: erste Zeile «Neue Lektion zu …», danach die Lektionen; Klick öffnet die Eingabe mit dem Thema, erstellt aber nichts", async () => {
  const { $, $$, win, doc } = await boot();
  await waitFor(() => $$("svg.map .node").length === 1);
  type(win, $("#map-search"), "Weltherrschaft");
  const rows = $$("#map-suggest li");
  assert.match(rows[0].textContent, /Neue Lektion zu «Weltherrschaft»/);
  assert.equal(rows[0].getAttribute("aria-selected"), "true");
  assert.equal($("#new-form").hidden, true);
  rows[0].click();
  assert.equal($("#new-form").hidden, false);
  assert.equal($("#new-topic").value, "Weltherrschaft");
  assert.equal(doc.activeElement, $("#new-topic"));
  assert.equal($("#map-search").value, "", "Suchfeld wieder leer");
  assert.equal($$("svg.map .node").length, 1, "nichts erzeugt");
});
test("Enter ohne Treffer öffnet die Eingabe; mit Treffer öffnet er wie bisher die Lektion, Pfeil hoch wählt «Neue Lektion»", async () => {
  const { $, win, doc } = await boot();
  await waitFor(() => $("svg.map .node"));
  const title = $("svg.map .node title").textContent;
  type(win, $("#map-search"), title.slice(0, 4));
  assert.equal($("#map-suggest li[aria-selected=true]").textContent.includes("Neue Lektion zu"), false, "Titel-Treffer vorn");
  key(win, $("#map-search"), "ArrowUp");
  assert.match($("#map-suggest li[aria-selected=true]").textContent, /Neue Lektion zu/);
  key(win, $("#map-search"), "Enter");
  assert.equal($("#new-form").hidden, false);
  assert.equal(doc.activeElement, $("#new-topic"));
  type(win, $("#map-search"), title.slice(0, 4)); key(win, $("#map-search"), "Enter");
  await waitFor(() => win.location.hash === "#lektion");
});
test("Enter ohne Treffer: die Eingabe öffnet sich mit dem Thema", async () => {
  const { $, win, doc } = await boot();
  await waitFor(() => $("#map-search"));
  type(win, $("#map-search"), "Zebrastreifen"); key(win, $("#map-search"), "Enter");
  assert.equal($("#new-topic").value, "Zebrastreifen"); assert.equal(doc.activeElement, $("#new-topic"));
});
test("Escape im Themenfeld schliesst die Eingabe und führt zur Suche zurück", async () => {
  const { $, win, doc } = await boot();
  await waitFor(() => $("#map-search"));
  type(win, $("#map-search"), "abc"); key(win, $("#map-search"), "Enter");
  key(win, $("#new-topic"), "Escape");
  assert.equal($("#new-form").hidden, true);
  assert.equal(doc.activeElement, $("#map-search"));
});
