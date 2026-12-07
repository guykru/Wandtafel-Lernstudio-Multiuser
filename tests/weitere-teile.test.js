// Weitere Teile im modernen Stil (Mockups «weitere-teile», Guy 7.12.2026: «Alle 5 punkte umsetzen»)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-28T11:00:00Z");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
async function boot({ db = fakeDb(), hash = "", sample = fakeSample([]) } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$, db };
}
function learnDb(settings = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/hp", { ...sampleLesson(), id: "hp", title: "Host Pool", topic: "Host Pool" });
  db.data.set("settings/main", { autoPlay: false, ...settings });
  for (const id of ["l1", "hp"]) db.data.set("progress/" + id, { lessonId: id, seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" });
  return db;
}

// ---------- 1 Kopfzeile auf dem Handy ----------
test("Kopfzeile: Anleitung und Vollbild stehen im Menü «…»; Klick öffnet, Escape schliesst und gibt den Fokus an «…» zurück", async () => {
  const { $, win } = await boot();
  const more = $('.topbar [data-act="topbar-more"]'), items = $("#topbar-items");
  assert.ok(more && items, "Menü «…» in der Kopfzeile");
  assert.equal(more.getAttribute("aria-controls"), "topbar-items");
  assert.ok(items.contains($('[data-act="intro"]')) && items.contains($('.topbar [data-act="fullscreen"]')));
  assert.equal(more.getAttribute("aria-expanded"), "false");
  more.click();
  assert.equal(more.getAttribute("aria-expanded"), "true");
  $('[data-act="intro"]').focus();
  $('[data-act="intro"]').dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  assert.equal(more.getAttribute("aria-expanded"), "false");
  assert.equal(win.document.activeElement, more);
});
test("Kopfzeile: ein Klick auf einen Eintrag schliesst das Menü; der Titel heisst weiter «Wandtafel Lernstudio»", async () => {
  const { $ } = await boot();
  const more = $('[data-act="topbar-more"]'); more.click();
  $('[data-act="intro"]').click(); await tick();
  assert.equal(more.getAttribute("aria-expanded"), "false");
  assert.ok($("#intro"), "die Anleitung ist offen");
  assert.equal($(".topbar h1").textContent, "Wandtafel Lernstudio");
});
test("Kopfzeile: im Modus Lernen trägt der Reiter «Karteikarten» die Zahl der fälligen Karten", async () => {
  const { $ } = await boot({ db: learnDb({ purpose: "learn" }) });
  await waitFor(() => !$("#due").hidden);
  assert.equal($('.topbar a[href="#karten"]').getAttribute("data-count"), "2");
  $('#purpose [data-purpose="explore"]').click(); await tick(40);
  assert.equal($('.topbar a[href="#karten"]').hasAttribute("data-count"), false, "im Modus Entdecken keine Zahl");
});
test("Kopfzeile Handy (CSS): Reiter als Leiste unten, Menü «…» nur schmal, Platz für Leiste und Wiedergabe", () => {
  const phone = css.slice(css.indexOf("/* Kopfzeile auf dem Handy"));
  assert.ok(phone.length > 100, "Abschnitt «Kopfzeile auf dem Handy» in styles.css");
  assert.match(phone, /\.topbar > a\s*\{[^}]*position: fixed/);
  assert.match(phone, /\.topbar-items\s*\{\s*display: contents/);
  assert.match(phone, /\.frame > \.playbar\s*\{[^}]*bottom: var\(--tabbar-h\)/);
  assert.doesNotMatch(phone.slice(0, phone.indexOf("@media (width <= 600px) and (forced")), /transition|animation/, "keine Bewegung");
});

// ---------- 2 Kopf der Lektion ----------
async function lessonView(db) {
  const ctx = await boot({ db });
  ctx.$('svg.map [data-id="l1"]').dispatchEvent(new ctx.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => ctx.win.location.hash === "#lektion" && ctx.$("svg.board [data-el]") && ctx.$("#lesson-date"));
  return ctx;
}
test("Lektionskopf: Aktionen neben dem Titel, Angaben in einer eigenen Zeile, «Inhalt · Quellen · In der Praxis» als Reiter darunter", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sources: [{ url: "https://learn.microsoft.com/a", title: "A", kind: "Hersteller", steps: [0] }] });
  db.data.set("settings/main", { autoPlay: false });
  const { $ } = await lessonView(db);
  const acts = $(".frame > .head .head-acts");
  assert.ok(acts, "Aktionen rechts neben dem Titel");
  assert.ok(acts.querySelector('[data-act="research"]'), "Aktualisieren bei den Aktionen");
  const meta = $(".frame > .lesson-meta");
  assert.ok(meta && meta.contains($("#lesson-date")) && meta.contains($("#lesson-plan")) && meta.contains($(".frame .badge")), "Angaben in der Zeile .lesson-meta");
  const info = $(".frame > .lesson-links");
  assert.ok(info.contains($('[data-act="toc"]')));
  assert.equal(info.contains($('[data-act="research"]')), false);
  assert.equal(meta.compareDocumentPosition(info) & 4, 4, "die Reiter stehen unter den Angaben");
});
test("Lektionskopf: Angaben-Zeile ist im Vollbild verborgen; CSS-Abschnitt «Kopf der Lektion» vorhanden", async () => {
  const { FOCUS_HIDDEN } = await import("../src/fullscreen.js");
  assert.match(FOCUS_HIDDEN, /\.frame > \.lesson-meta/);
  assert.ok(css.includes("/* Kopf der Lektion (Mockup «weitere Teile» 2"));
});

// ---------- 4 Quellen ----------
test("Quellen: ein Strich je Schritt in der Ampelfarbe, Art und Vertrauensliste als Etikett, Datum als Text", async () => {
  const { sourcesPart } = await import("../src/lesson-links.js");
  const w = makeDom(); const doc = w.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v === null || v === undefined) continue; if (k === "text") n.textContent = v; else n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const steps = [{ lines: [{ text: "a" }] }, { lines: [{ text: "b" }] }, { lines: [{ text: "c" }] }];
  const box = sourcesPart(h, [
    { title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", date: "2026-10-14", supports: [1, 2] },
    { title: "B", url: "https://docs.citrix.com/b", kind: "vendor", supports: [2, 3] },
  ], { steps, sourceType: "research" });
  const bars = [...box.querySelectorAll(".src-cover .src-steps > i")];
  assert.equal(bars.length, 3, "drei Schritte, drei Striche");
  assert.ok(bars.every((b) => /^trust-(ok|unsure|open)$/.test(b.className)));
  assert.equal(box.querySelector(".src-steps").getAttribute("aria-hidden"), "true");
  const meta = box.querySelector("li .src-meta");
  assert.equal(meta.querySelector(".src-tag").textContent, "Hersteller");
  assert.equal(meta.querySelector(".src-date").textContent, "14.10.2026");
  assert.ok([...meta.querySelectorAll(".src-sep")].every((s) => s.textContent === " · "));
});
test("Quellen (CSS): Quellen als Zeilen, Ausgeschlossene als eigener Block", () => {
  const part = css.slice(css.indexOf("/* Quellen als Zeilen (Mockup «weitere Teile» 4"));
  assert.ok(part.length > 100);
  assert.match(part, /\.sources > ul > li, [^{]*\{[^}]*display: grid/);
  assert.match(part, /\.sources \.src-steps > i\.trust-unsure/);
});

// ---------- 3 Reiter «Üben» als Kacheln ----------
const practiced = () => ({ ...sampleLesson(), id: "l1", practice: { requirements: ["Eine Freigabe."], pitfalls: [{ symptom: "Profil lädt nicht", cause: "Rechte fehlen", fix: "NTFS-Rechte setzen" }] } });
test("Üben: Kacheln in Gruppen mit Satz und Dauer; eine geöffnete Übung steht allein, «Alle Übungen» klappt sie zu und gibt den Fokus zurück", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", practiced()); db.data.set("settings/main", { purpose: "learn", autoPlay: false, voice: "off" });
  const { $, $$, win } = await lessonView(db);
  const panel = $("#panel-test");
  assert.ok(panel.classList.contains("tiles"));
  assert.deepEqual($$("#panel-test .tile-group:not([hidden]) > .tile-head").map((p) => p.textContent), ["Wissen prüfen", "Praxis"].filter((g) => $$("#panel-test .tile-head").some((p) => p.textContent === g)));
  assert.match($("#trouble > summary").textContent, /^Fehlersuche üben: 1 Fall/);
  assert.equal($("#trouble > summary .tile-meta > span").textContent, "ca. 3 Min. · ohne Claude");
  assert.ok($("#selftest > summary .tile-desc"));
  const back = $('[data-act="tiles-back"]');
  assert.equal(back.hidden, true);
  $("#selftest").open = true; $("#selftest").dispatchEvent(new win.Event("toggle"));
  assert.equal(back.hidden, false); assert.ok(panel.classList.contains("tile-open"));
  $("#trouble").open = true; $("#trouble").dispatchEvent(new win.Event("toggle"));
  assert.equal($("#selftest").open, false, "eine Übung auf einmal");
  back.click();
  assert.equal($("#trouble").open, false); assert.equal(back.hidden, true);
  assert.equal(win.document.activeElement, $("#trouble > summary"));
});
test("Üben (CSS): Kacheln im Raster, offene Übung allein; im Modus Entdecken (nur Selbsttest) wie bisher ohne Kachel", () => {
  const part = css.slice(css.indexOf("/* Reiter «Üben» als Kacheln"));
  assert.ok(part.length > 100);
  assert.match(part, /\.tabpanel\.tiles:not\(\.single\) \.tile-grid \{[^}]*display: grid/);
  assert.match(part, /\.tabpanel\.tiles\.tile-open/);
  assert.match(part, /\.tabpanel\.tiles\.single \.tile-head/);
});

// ---------- 5 Unter der Wandtafel ----------
test("Unter der Wandtafel: Legende und «Lektionen löschen» in einer Zeile, darunter die Karten in einem Raster; Merkliste mit Hinweis", async () => {
  const db = learnDb(); db.data.set("settings/later", { items: ["Conditional Access"] });
  const { $ } = await boot({ db });
  await waitFor(() => $("#map-legend") && !$("#map-legend").hidden);
  const under = $(".map-under");
  assert.ok(under && under.contains($("#map-legend")) && under.contains($('[data-act="tidy"]')), "Legende und Löschen in einer Zeile");
  const grid = $(".map-cards");
  assert.ok(grid, "Raster der Karten");
  for (const id of ["#paths", "#week-box", "#later", "#tips"]) assert.ok(grid.contains($(id)), id);
  assert.equal(under.compareDocumentPosition(grid) & 4, 4);
  assert.match($("#later").textContent, /× nimmt/);
});
test("Unter der Wandtafel (CSS): zwei Spalten, Merkliste mit × im Etikett, im Löschmodus keine Legende", () => {
  const part = css.slice(css.indexOf("/* Unter der Wandtafel (Mockup «weitere Teile» 5"));
  assert.ok(part.length > 100);
  assert.match(part, /\.map-cards \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(part, /\[data-act="later-remove"\][^{]*\{[^}]*font-size: 0/);
  assert.match(css, /\.frame:has\(svg\.map\.tidy\) \+ \.map-under \.legend \{ display: none; \}/);
});

// ---------- Befunde der unabhängigen Prüfung ----------
test("Prüfung: nach einem Eintrag im Menü «…» liegt der Fokus auf «…», nicht im verborgenen Menü", async () => {
  const { $, win } = await boot();
  const more = $('[data-act="topbar-more"]'); more.click();
  const info = $('[data-act="intro"]'); info.focus(); info.click(); await tick();
  assert.equal(more.getAttribute("aria-expanded"), "false");
  assert.equal(win.document.activeElement, more);
});
test("Prüfung: die Zahl am Reiter «Karteikarten» zieht in der Ansicht Karteikarten nach", async () => {
  const { $, win } = await boot({ db: learnDb({ purpose: "learn" }) });
  await waitFor(() => !$("#due").hidden);
  const link = $('.topbar a[href="#karten"]'); link.setAttribute("data-count", "9");
  win.location.hash = "#karten"; win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  await waitFor(() => link.getAttribute("data-count") === "2");
});
test("Prüfung: Recherche-Knopf meldet Ruhe oder Auftrag (auf dem Handy nur in Ruhe ein reines Symbol)", async () => {
  const { $ } = await lessonView(learnDb());
  assert.equal($(".research-top").dataset.state, "idle");
  assert.match(css, /\.research-top:not\(\[data-state="busy"\]\) \{ font-size: 0;/);
});
test("Prüfung: Handy-CSS: Vollbild-Leiste am Rand, Rückgängig über der Wiedergabe-Leiste, Fokus über der Reiterleiste, Klappen-Trick nur mit ::details-content", () => {
  assert.match(css, /:root\.focus-mode \.frame > \.playbar \{ bottom: 0; \}/);
  assert.match(css, /:root:has\(\.playbar\) \.undo-stack \{ bottom: calc\(var\(--tabbar-h\) \+ 165px\); \}/);
  assert.match(css, /html \{ scroll-padding-bottom: calc\(var\(--tabbar-h\) \+ 12px\); \}/);
  assert.match(css, /@supports selector\(::details-content\) \{[^}]*\n\s*\.lesson-info\.lesson-links > details\[open\] \{ display: contents; \}/);
});
