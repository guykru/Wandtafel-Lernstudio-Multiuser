// Unterer Teil einer Lektion im Stil der Landkarte (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait, fakeAssets, withImages } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-30T09:00:00Z");
const NEXT = [{ topic: "Windows 365", why: "Cloud-PC als Alternative." }, { topic: "Scaling Plan", why: "Kosten sparen." }];
async function boot(db, caps = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$ };
}
const open = async ($, win, id = "l1") => { $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40); };

test("Begriffe stehen in einem Kasten mit Kopfzeile und Anzahl", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $, win } = await boot(db);
  await open($, win);
  const box = $("#terms");
  assert.ok(box?.classList.contains("low-box"));
  assert.match(box.querySelector(".box-head h3").textContent, /Begriffe zum Vertiefen/);
  assert.match(box.querySelector(".box-head .meta").textContent, new RegExp(`${sampleLesson().terms.length} Begriff`));
  assert.ok(box.querySelector("#glossary dt .chip"));
});

test("«Wie weiter?» zeigt Tippkarten mit Thema, Begründung und Knopf", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", next: NEXT });
  const { $, $$, win } = await boot(db);
  await open($, win);
  assert.ok($("#next").classList.contains("low-box"));
  assert.deepEqual($$("#next .tip-card .tip-title").map((e) => e.textContent), ["Windows 365", "Scaling Plan"]);
  assert.equal($$("#next .tip-card .tip-why")[0].textContent, "Cloud-PC als Alternative.");
  const btn = $("#next .tip-card .tip");
  assert.equal(btn.textContent, "Lektion erstellen");
  assert.equal(btn.getAttribute("aria-label"), "Lektion erstellen: Windows 365");
});

test("«Wie weiter?»: gibt es die Lektion schon, heisst der Knopf «Öffnen» und öffnet sie", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", next: NEXT });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Scaling Plan", topic: "Scaling Plan" });
  const { $, $$, win } = await boot(db);
  await open($, win);
  const btns = $$("#next .tip-card .tip");
  assert.deepEqual(btns.map((b) => b.textContent), ["Lektion erstellen", "Öffnen"]);
  btns[1].click(); await tick(60);
  assert.match($(".frame h2").textContent, /Scaling Plan/);
});

test("«Wird erwähnt in» ist eine kompakte Zeile; nur die Lektionen sind Knöpfe", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Host Pool", topic: "Host Pool" });
  db.data.set("edges/e1", { from: "l1", to: "l2", term: "Host Pool" });
  const { $, $$, win } = await boot(db);
  await open($, win, "l2"); await tick(30);
  const row = $("#backlinks");
  assert.ok(row.classList.contains("low-row"));
  assert.equal(row.querySelector("h3"), null);
  assert.match(row.querySelector(".low-label").textContent, /Wird erwähnt in/);
  assert.deepEqual($$("#backlinks button").map((b) => b.textContent), [sampleLesson().title]);
});

test("«Bild als neuen Schritt hinzufügen» ist zugeklappt; «Lektion löschen» bleibt zuunterst", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", next: NEXT });
  const sample = withImages(fakeSample([]));
  const { $, win } = await boot(db, { sample, assets: fakeAssets() });
  await open($, win);
  const add = $("details#add-image");
  assert.ok(add, "Bild hinzufügen steckt in einem Aufklapper");
  assert.equal(add.open, false);
  assert.match(add.querySelector("summary").textContent, /Bild als neuen Schritt hinzufügen/);
  assert.ok(add.querySelector("#add-image-file"));
  const order = [...$("#view-lesson, main, #app").querySelectorAll("#terms, #next, #backlinks, #add-image, [data-act='delete']")].map((e) => e.id || e.dataset.act);
  assert.deepEqual(order.filter((x) => x !== "backlinks"), ["terms", "next", "add-image", "delete"]);
});

test("Als Liste: die Werkzeugzeile weiss, dass die Liste gilt (Knopf «Als Karte» bleibt rechts)", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot(db);
  assert.equal($(".maptools").classList.contains("list-on"), false);
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($(".maptools").classList.contains("list-on"), true);
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($(".maptools").classList.contains("list-on"), false);
});
