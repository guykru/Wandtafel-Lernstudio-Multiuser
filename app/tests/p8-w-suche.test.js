// Achte Prüfung (7.12.2026), Prüfer E: Suche der Wandtafel in Tafel und Liste (PR 198).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const NOW = new Date("2026-12-07T09:00:00Z");
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$, doc: win.document };
}
const two = () => { const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix Profile Container" }); return db; };
const node = ($$, id) => $$("svg.map .node").find((n) => n.getAttribute("data-id") === id);
const type = (win, el, v) => { el.value = v; el.dispatchEvent(new win.Event("input")); };
const toList = async ({ $ }) => { $('[data-act="list-view"]').click(); await waitFor(() => !$("#lesson-list").hidden); };
const toMap = async ({ $ }) => { $('[data-act="map-view"]').click(); await waitFor(() => !$(".mapwrap").hidden); };

test("P8 E-1a: in der Liste gesucht, dann «Als Tafel»: die Tafel hebt die Treffer hervor", async () => {
  const app = await boot(two()), { $, $$, win } = app;
  await waitFor(() => $$("svg.map .node").length === 2);
  await toList(app);
  type(win, $("#map-search"), "fslo");
  assert.equal($("#map-search-msg").textContent, "1 Treffer");
  await toMap(app);
  assert.equal($("#map-search").value, "fslo");
  assert.equal($("#map-search-msg").textContent, "1 Treffer");
  assert.ok(node($$, "l2").classList.contains("hit"), "Treffer auf der Tafel hervorgehoben");
  assert.ok(node($$, "l1").classList.contains("dim"), "Rest gedämpft");
});

test("P8 E-1b: auf der Tafel gesucht, in der Liste geleert, zurück zur Tafel: nichts bleibt gedämpft", async () => {
  const app = await boot(two()), { $, $$, win } = app;
  await waitFor(() => $$("svg.map .node").length === 2);
  type(win, $("#map-search"), "fslo");
  assert.ok(node($$, "l1").classList.contains("dim"));
  await toList(app);
  assert.equal($$("#lesson-list .hit").length, 1, "die Liste übernimmt die Suche der Tafel");
  type(win, $("#map-search"), "");
  assert.equal($("#map-search-msg").textContent, "");
  await toMap(app);
  assert.equal($$("svg.map .node.dim, svg.map .node.hit").length, 0, "leeres Suchfeld: keine Markierung auf der Tafel");
});

test("P8 E-2: ein Treffer in einem zugeklappten Thema klappt es für die Suche auf; ohne Suche ist es wieder zu", async () => {
  const db = two(); db.data.set("edges/e1", { id: "e1", from: "l1", to: "l2" });
  const app = await boot(db), { $, win } = app;
  await toList(app);
  await waitFor(() => $('#lesson-list [data-act="topic-toggle"]'));
  const toggle = () => $('#lesson-list [data-act="topic-toggle"]');
  toggle().click();
  assert.equal(toggle().getAttribute("aria-expanded"), "false");
  type(win, $("#map-search"), "fslo");
  assert.equal($("#map-search-msg").textContent, "1 Treffer");
  const hit = $("#lesson-list .hit");
  assert.ok(hit, "Treffer markiert");
  assert.equal(hit.closest("[hidden]"), null, "der gezählte Treffer ist sichtbar");
  assert.equal(toggle().getAttribute("aria-expanded"), "true", "der Knopf sagt, dass das Thema offen ist");
  assert.match(toggle().getAttribute("aria-label"), /verbergen/);
  type(win, $("#map-search"), "");
  assert.equal(toggle().getAttribute("aria-expanded"), "false", "ohne Suche gilt wieder der eigene Stand: zugeklappt");
  assert.ok($("#lesson-list li li").closest("[hidden]"), "Unterthema wieder verborgen");
  assert.match(toggle().getAttribute("aria-label"), /zeigen/);
});

test("P8 E-2: das für die Suche aufgeklappte Thema lässt sich mit einem Klick zuklappen", async () => {
  const db = two(); db.data.set("edges/e1", { id: "e1", from: "l1", to: "l2" });
  const app = await boot(db), { $, win } = app;
  await toList(app);
  await waitFor(() => $('#lesson-list [data-act="topic-toggle"]'));
  const toggle = () => $('#lesson-list [data-act="topic-toggle"]');
  toggle().click(); type(win, $("#map-search"), "fslo");
  assert.equal(toggle().getAttribute("aria-expanded"), "true");
  toggle().click();
  assert.equal(toggle().getAttribute("aria-expanded"), "false", "ein Klick klappt zu (nicht erst der zweite)");
  assert.ok($("#lesson-list li li").closest("[hidden]"));
});

test("P8 E-3: Fokus auf einem Inhaltstreffer bleibt, wenn der Abgleich eine weitere Lektion mit Treffer bringt", async () => {
  const db = two();
  const { $, $$, win, doc } = await boot(db);
  await waitFor(() => $$("svg.map .node").length === 2);
  type(win, $("#map-search"), "landet");
  await waitFor(() => /Treffer im Inhalt/.test($("#map-search-msg").textContent)); // die Inhaltssuche wartet beim Tippen kurz (C-14)
  $("#search-box .search-more").open = true;
  const hit = $$("#search-box .search-hit").at(-1); hit.focus();
  const id = hit.getAttribute("data-id");
  await db.doc("lessons/l3").set({ ...sampleLesson(), id: "l3", title: "Scaling Plan" }); // anderes Fenster / Task
  await waitFor(() => $$("svg.map .node").length === 3 && $$("#search-box .search-item").length === 3);
  assert.equal($("#search-box .search-more")?.open, true, "bleibt aufgeklappt");
  assert.ok($("#search-box").contains(doc.activeElement), "Fokus bleibt in der Trefferliste");
  assert.equal(doc.activeElement.getAttribute("data-id"), id, "auf dem Treffer derselben Lektion");
  assert.ok(doc.activeElement.classList.contains("search-hit"));
});

test("P8 E-3: verschwinden alle Inhaltstreffer durch den Abgleich, geht der Fokus ins Suchfeld", async () => {
  const db = two();
  const { $, $$, win, doc } = await boot(db);
  await waitFor(() => $$("svg.map .node").length === 2);
  type(win, $("#map-search"), "landet"); await waitFor(() => $("#search-box .search-hit")); // die Inhaltssuche wartet beim Tippen kurz (C-14)
  $("#search-box .search-more").open = true; $("#search-box .search-hit").focus();
  const leer = { ...sampleLesson(), steps: sampleLesson().steps.map((s) => ({ ...s, title: "x", lines: ["y"] })), terms: [], cards: [], practice: undefined };
  await db.doc("lessons/l1").set({ ...leer, id: "l1" }); await db.doc("lessons/l2").set({ ...leer, id: "l2", title: "FSLogix Profile Container" });
  await waitFor(() => !$("#search-box .search-more"));
  assert.equal(doc.activeElement, $("#map-search"));
});

test("P8 E-5: Verweis-Zeilen sind bei aktiver Suche gedämpft oder hervorgehoben, zählen aber nicht mit", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix Profile Container" });
  db.data.set("lessons/l3", { ...sampleLesson(), id: "l3", title: "Scaling Plan" });
  db.data.set("edges/e1", { id: "e1", from: "l1", to: "l3" });
  db.data.set("edges/e2", { id: "e2", from: "l2", to: "l3" });
  const app = await boot(db), { $, $$, win } = app;
  await toList(app);
  await waitFor(() => $("#lesson-list .topic-ref"));
  const ref = () => $("#lesson-list .topic-ref .topic-row");
  type(win, $("#map-search"), "fslo");
  assert.ok(ref().classList.contains("dim"), "Verweis auf «Scaling Plan» passt nicht und ist gedämpft");
  type(win, $("#map-search"), "scal");
  assert.ok(ref().classList.contains("hit"), "passender Verweis ist hervorgehoben");
  assert.equal($("#map-search-msg").textContent, "1 Treffer", "die Lektion zählt einmal, der Verweis nicht");
  assert.equal($$("#lesson-list .hit").length, 2);
  type(win, $("#map-search"), "");
  assert.equal($$("#lesson-list .hit, #lesson-list .dim").length, 0);
});
