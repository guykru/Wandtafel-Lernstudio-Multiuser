// Unterer Teil einer Lektion im Stil der Wandtafel (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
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
const open = async ($, win, id = "l1") => { $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20); }; // Prüfung 12: auf die Lektion warten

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

test("Umschalter Tafel · Liste: die Werkzeugzeile weiss, welche Ansicht gilt", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot(db);
  assert.equal($(".maptools").classList.contains("list-on"), false);
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($(".maptools").classList.contains("list-on"), true);
  $('[data-act="list-view"]').click(); await tick(); // ein zweiter Klick auf die gewählte Ansicht bleibt dort
  assert.equal($(".maptools").classList.contains("list-on"), true);
  $('[data-act="map-view"]').click(); await tick();
  assert.equal($(".maptools").classList.contains("list-on"), false);
  assert.equal($('[data-act="map-view"]').getAttribute("aria-pressed"), "true");
});

test("Werkzeugleiste (Mockup Guy, 7.12.2026): eine Zeile, Umschalter, Zoom als Gruppe, Sortierung im Platz des Zooms", async () => {
  const fs = await import("node:fs");
  const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot(db);
  const seg = $(".maptools .tool-group .view-seg");
  assert.equal(seg.getAttribute("role"), "group");
  assert.deepEqual([...seg.children].map((b) => b.dataset.act), ["map-view", "list-view", "poster"]);
  assert.deepEqual([...seg.children].map((b) => b.textContent), ["Tafel", "Liste", "Poster"]);
  const zoom = $(".maptools .zoom-slot > .zoom-group");
  assert.deepEqual([...zoom.querySelectorAll("button")].map((b) => b.dataset.act), ["zoom-out", "zoom-in", "zoom-fit"]);
  assert.equal($(".zoom-pct").textContent, "100 %");
  $('[data-act="zoom-in"]').click(); assert.equal($(".zoom-pct").textContent, "125 %");
  $('[data-act="zoom-fit"]').click(); assert.equal($(".zoom-pct").textContent, "100 %");
  assert.equal($("#list-sort").parentElement, $(".maptools .zoom-slot"));
  for (const act of ["arrange", "route"]) { const b = $(`[data-act="${act}"]`); if (!b) continue; assert.ok(b.classList.contains("icon-btn"), act); assert.ok(b.title, act); assert.ok(b.closest(".map-more .more-items"), act); }
  assert.ok(zoom.classList.contains("keep-space"));
  $('[data-act="list-view"]').click(); await tick();
  assert.equal(zoom.hidden, true); assert.equal($("#list-sort").hidden, false); // Zoom verborgen, Platz bleibt (CSS); Sortierung an seiner Stelle
  assert.match(css, /\.maptools \.zoom-slot > \* \{ grid-area: 1 \/ 1; \}/);
  assert.match(css, /\.maptools\.list-on \.keep-space\[hidden\] \{ display: inline-flex !important; visibility: hidden; \}/);
});

test("Werkzeugleiste: «…» öffnet und schliesst das Menü (schmale Fenster), Escape gibt den Fokus zurück", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $, win } = await boot(db);
  const more = $('[data-act="map-more"]'), wrap = more.parentElement;
  assert.equal(more.getAttribute("aria-expanded"), "false");
  more.click(); assert.equal(more.getAttribute("aria-expanded"), "true"); assert.ok(wrap.classList.contains("open"));
  $('[data-act="arrange"]').focus(); $('[data-act="arrange"]').dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(more.getAttribute("aria-expanded"), "false"); assert.equal(win.document.activeElement, more);
  more.click(); $('[data-act="arrange"]').click(); await tick();
  assert.equal(more.getAttribute("aria-expanded"), "false"); // eine Wahl schliesst das Menü
});

test("Prüfer 1, 6: Wahl im Menü «…» setzt den Fokus in das Geöffnete; leeres Menü bleibt verborgen", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $, win } = await boot(db);
  const more = $('[data-act="map-more"]');
  more.click(); $('[data-act="arrange"]').click(); await tick();
  assert.equal(more.getAttribute("aria-expanded"), "false");
  assert.equal(win.document.activeElement?.getAttribute("data-act"), "arrange-confirm");
  const route = $('[data-act="route"]'); route.hidden = true;
  $('[data-act="list-view"]').click(); await tick(); // in der Liste ist «Tafel aufräumen» verborgen: nichts mehr im Menü
  assert.equal(more.hidden, true);
  $('[data-act="map-view"]').click(); await tick();
  assert.equal(more.hidden, false);
});

test("Prüfer 2, 3: beim Poster keine Sortierung; «Lektionen löschen» schliesst das Poster", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot(db);
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($("#list-sort").hidden, false);
  $('[data-act="poster"]').click(); await tick();
  assert.equal($("#list-sort").hidden, true);
  $('[data-act="tidy"]').click(); await tick();
  assert.equal($("#poster").hidden, true);
  assert.equal($("#lesson-list").hidden, false);
});

test("Symbolknöpfe der Werkzeugleiste: Symbol mittig (inline-flex statt Raster, Guy 7.12.2026)", async () => {
  const fs = await import("node:fs");
  const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const rule = css.match(/\.maptools \.zoom-group > button, \.maptools \.tool-group \.icon-btn \{([^}]*)\}/)[1];
  assert.match(rule, /display: inline-flex; align-items: center; justify-content: center;/);
  assert.doesNotMatch(rule, /inline-grid/);
});

test("Poster ist die dritte Ansicht: Tafel weicht, «Tafel» schliesst das Poster", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot(db);
  $('[data-act="poster"]').click(); await tick();
  assert.equal($("#poster").hidden, false);
  assert.equal($(".mapwrap").hidden, true);
  assert.equal($('[data-act="map-view"]').getAttribute("aria-pressed"), "false");
  assert.equal($(".maptools").classList.contains("list-on"), true); // Zoom behält unsichtbar seinen Platz
  $('[data-act="map-view"]').click(); await tick();
  assert.equal($("#poster").hidden, true);
  assert.equal($(".mapwrap").hidden, false);
  assert.equal($('[data-act="map-view"]').getAttribute("aria-pressed"), "true");
});

test("Suche bleibt in der Liste und hebt passende Lektionen hervor (Guy 7.12.2026)", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix Profile Container" });
  const { $, $$, win } = await boot(db);
  $('[data-act="list-view"]').click(); await tick();
  await waitFor(() => $$("#lesson-list button.linklike[data-id]").length === 2);
  const search = $("#map-search");
  assert.equal(search.closest("[hidden]"), null); // sichtbar
  search.value = "fslo"; search.dispatchEvent(new win.Event("input")); await tick();
  const row = (id) => $$("#lesson-list button.linklike[data-id]").find((b) => b.getAttribute("data-id") === id)?.closest(".topic-row, tr");
  assert.ok(row("l2").classList.contains("hit")); assert.ok(row("l1").classList.contains("dim"));
  assert.equal($("#map-search-msg").textContent, "1 Treffer");
  $('[data-act="list-view"]').click(); await tick(); $('[data-act="list-view"]').click(); await tick(); // neu gezeichnet: Markierung bleibt
  await waitFor(() => row("l2")?.classList.contains("hit"));
  search.value = ""; search.dispatchEvent(new win.Event("input")); await tick();
  assert.equal($$("#lesson-list .hit, #lesson-list .dim").length, 0);
});

// Nachprüfung (30.11.2026)
import { lowerPart } from "../src/lesson-lower.js";
test("lowerPart: ist das Bild-Formular verborgen (Lektion entsteht), ist auch der Aufklapper verborgen", () => {
  const win = makeDom('<!DOCTYPE html><body></body>'); const doc = win.document;
  const h = (t, a = {}, ...kids) => { const n = doc.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const addBox = h("div"); addBox.hidden = true;
  const out = lowerPart({ h, allLessons: () => [] }, { lesson: { terms: [], next: [] }, branch: () => {}, backBox: null, addBox, deleteBtn: h("button") });
  const det = out.find((n) => n.id === "add-image");
  assert.equal(det.hidden, true);
});
test("«Ablauf abspielen» fehlt bei ruhiger Darstellung (dort gibt es keinen Ablauf)", async () => {
  const flowLesson = () => { const l = sampleLesson(); l.steps[0].flow = ["a", "b"]; return { ...l, id: "l1" }; };
  const db = fakeDb(); db.data.set("lessons/l1", flowLesson()); db.data.set("settings/main", { autoPlay: false, voice: "off", calm: false });
  const a = await boot(db); await open(a.$, a.win);
  assert.equal(a.$('[data-act="flow"]').hidden, false);
  const db2 = fakeDb(); db2.data.set("lessons/l1", flowLesson()); db2.data.set("settings/main", { autoPlay: false, voice: "off", calm: true });
  const b = await boot(db2); await open(b.$, b.win);
  assert.equal(b.$('[data-act="flow"]').hidden, true);
});
