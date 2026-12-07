// Gespeicherte Übungsergebnisse in den Kacheln «Üben» (Guy 7.12.2026: «Ja mitbauen»): «3 von 4 · gestern», «Empfohlen», in Sicherung und Abgleich.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { setTile, cleanExtras, mergeExtras, isEmpty } from "../src/extras.js";
import { whenText, stateText, recommended } from "../src/practice-tiles.js";
import { createStore } from "../src/store.js";
import { renderMc } from "../src/mc.js";
import { renderSelftest } from "../src/selftest.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-29T11:00:00Z");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("setTile speichert das letzte Ergebnis je Übung; Unbekanntes und Unsinn fallen weg", () => {
  let x = setTile({}, "mc", { hits: 3, total: 4 }, NOW);
  assert.deepEqual(x.tiles, { mc: { at: NOW.toISOString(), hits: 3, total: 4 } });
  x = setTile(x, "trouble", {}, NOW);
  assert.deepEqual(x.tiles.trouble, { at: NOW.toISOString() });
  assert.equal(setTile(x, "nichts", {}, NOW).tiles.nichts, undefined);
  const bad = cleanExtras({ tiles: { mc: { at: "x", hits: 1, total: 2 }, explain: { at: NOW.toISOString(), hits: 5, total: 2 }, __proto__x: { at: NOW.toISOString() } } });
  assert.deepEqual(bad.tiles, { explain: { at: NOW.toISOString() } }, "ohne gültigen Zeitpunkt weg, hits > total zählt nur als «gemacht»");
  assert.equal(isEmpty(cleanExtras({ tiles: { mc: { at: NOW.toISOString() } } })), false, "nur Ergebnisse: der Eintrag bleibt gespeichert");
});
test("Sicherung und zweites Gerät: je Übung gilt das jüngere Ergebnis", () => {
  const old = new Date("2026-11-20T10:00:00Z");
  const mine = setTile(setTile({}, "mc", { hits: 1, total: 4 }, old), "selftest", { hits: 3, total: 3 }, NOW);
  const theirs = setTile(setTile({}, "mc", { hits: 4, total: 4 }, NOW), "selftest", { hits: 0, total: 3 }, old);
  const m = mergeExtras(mine, theirs);
  assert.equal(m.tiles.mc.hits, 4); assert.equal(m.tiles.selftest.hits, 3);
});
test("exportAll und importAll tragen die Ergebnisse mit", async () => {
  const a = createStore(fakeDb());
  await a.saveLesson({ ...sampleLesson(), id: "l1" });
  await a.changeExtras("l1", (x) => setTile(x, "mc", { hits: 3, total: 4 }, NOW));
  const dump = JSON.parse(JSON.stringify(await a.exportAll()));
  const b = createStore(fakeDb());
  await b.importAll(dump);
  assert.deepEqual((await b.getExtras("l1")).tiles, { mc: { at: NOW.toISOString(), hits: 3, total: 4 } });
});
test("Text: heute, gestern, vor n Tagen, Datum; «neu» ohne Ergebnis", () => {
  const now = new Date(2026, 11, 7, 15);
  assert.equal(whenText(new Date(2026, 11, 7, 8).toISOString(), now), "heute");
  assert.equal(whenText(new Date(2026, 11, 6, 23).toISOString(), now), "gestern");
  assert.equal(whenText(new Date(2026, 11, 2, 9).toISOString(), now), "vor 5 Tagen");
  assert.equal(whenText(new Date(2026, 10, 1, 9).toISOString(), now), "1.11.2026");
  assert.equal(stateText(null, now), "neu");
  assert.equal(stateText({ at: new Date(2026, 11, 6).toISOString(), hits: 3, total: 4 }, now), "3 von 4 · gestern");
  assert.equal(stateText({ at: now.toISOString() }, now), "gemacht · heute");
});
test("Empfohlen: die erste nie gemachte Übung, sonst die älteste ab 3 Tagen", () => {
  const now = new Date("2026-12-07T12:00:00Z"), r = (d) => ({ at: new Date(now.getTime() - d * 86400000).toISOString() });
  assert.equal(recommended(["selftest", "mc"], { selftest: r(0) }, now), "mc");
  assert.equal(recommended(["selftest", "mc"], { selftest: r(1), mc: r(4) }, now), "mc");
  assert.equal(recommended(["selftest", "mc"], { selftest: r(1), mc: r(2) }, now), null);
});
test("Multiple Choice und Selbsttest melden ihr Ergebnis am Ende", () => {
  const win = makeDom("<!DOCTYPE html><body><div id='m'></div><div id='s'></div></body>"), d = win.document;
  let got = null;
  renderMc(d.getElementById("m"), [{ q: "F", options: ["a", "b", "c", "d"], correct: 0, why: "" }], { rnd: () => 0.5, onDone: (r) => { got = r; } });
  [...d.querySelectorAll(".mc-option")].find((b) => b.textContent === "a").click();
  d.querySelector('[data-act="mc-next"]').click();
  assert.deepEqual(got, { hits: 1, total: 1 });
  got = null;
  renderSelftest(d.getElementById("s"), [{ front: "V", back: "H" }], { picks: [0], learn: true, onDone: (r) => { got = r; } });
  d.querySelector('[data-act="selftest-show"]').click(); d.querySelector('[data-act="selftest-known"]').click();
  assert.deepEqual(got, { hits: 1, total: 1 });
});
test("App: «Fehlersuche» zu Ende geübt → gespeichert und in der Kachel «gemacht · heute»; nie Gemachtes ist «Empfohlen»", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", practice: { pitfalls: [{ symptom: "Profil lädt nicht", cause: "Rechte fehlen", fix: "Rechte setzen" }] } });
  db.data.set("settings/main", { purpose: "learn", autoPlay: false, voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $("#trouble .tile-state"));
  assert.equal($("#selftest .tile-state").textContent, "Empfohlen");
  assert.equal($("#trouble .tile-state").textContent, "neu");
  const box = $("#trouble"); box.open = true; box.dispatchEvent(new win.Event("toggle")); await tick();
  $('[data-act="trouble-show"]').click(); $('[data-act="trouble-next"]').click();
  await waitFor(() => db.data.get("extras/l1")?.tiles?.trouble);
  await waitFor(() => $("#trouble .tile-state").textContent === "gemacht · heute");
  assert.ok($("#trouble .tile-state").classList.contains("done"));
});
test("Englisch und Darstellung: Stand übersetzt, grün, «Empfohlen» als Abzeichen, keine Bewegung", () => {
  const tr = (s) => { const hit = EN_PATTERNS.find(([re]) => re.test(s)); return hit ? s.replace(hit[0], hit[1]) : EN.get(s); };
  assert.equal(tr("3 von 4 · gestern"), "3 of 4 · yesterday");
  assert.equal(tr("gemacht · vor 5 Tagen · empfohlen"), "done · 5 days ago · recommended");
  assert.equal(tr("1 von 2 · 1.11.2026"), "1 of 2 · 1.11.2026");
  assert.equal(tr("Empfohlen"), "Recommended");
  const part = css.slice(css.indexOf("/* Stand je Übung"), css.indexOf("@media (forced-colors: active) { .tabpanel.tiles summary.tile-sum::before"));
  assert.match(part, /\.tile-state\.done \{[^}]*color: var\(--trust-ok/);
  assert.match(part, /\.tile-state\.rec:not\(\.done\) \{[^}]*border: 1px solid var\(--accent\)/);
  assert.doesNotMatch(part, /transition|animation/);
});

// ---------- Befunde der unabhängigen Prüfung ----------
test("Prüfung: Zeitpunkte in der Zukunft oder vor 2020 fallen beim Einlesen weg", () => {
  const t = cleanExtras({ tiles: { mc: { at: "2999-01-01T00:00:00Z", hits: 1, total: 2 }, trouble: { at: "2001-01-01T00:00:00Z" }, explain: { at: NOW.toISOString() } } }).tiles;
  assert.deepEqual(Object.keys(t), ["explain"]);
});
test("Prüfung: «Empfohlen» rechnet in Kalendertagen wie der Text", () => {
  const now = new Date(2026, 11, 7, 8), at = new Date(2026, 11, 4, 20).toISOString(); // «vor 3 Tagen», aber erst 60 Stunden
  assert.equal(whenText(at, now), "vor 3 Tagen");
  assert.equal(recommended(["mc"], { mc: { at } }, now), "mc");
});
async function learnLesson(purpose = "learn") {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", practice: { pitfalls: [{ symptom: "Profil lädt nicht", cause: "Rechte fehlen", fix: "Rechte setzen" }] } });
  db.data.set("settings/main", { purpose, autoPlay: false, voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $("#selftest .tile-state"));
  return { db, win, $ };
}
test("Prüfung: Selbsttest im Modus Entdecken speichert nichts (ein Lernergebnis bleibt)", async () => {
  const { db, win, $ } = await learnLesson("explore");
  db.data.set("extras/l1", { lessonId: "l1", tiles: { selftest: { at: NOW.toISOString(), hits: 3, total: 3 } } });
  const box = $("#selftest"); box.open = true; box.dispatchEvent(new win.Event("toggle"));
  for (let k = 0; k < 3; k++) { await waitFor(() => $('[data-act="selftest-show"]') || $(".selftest-done")); if ($(".selftest-done")) break; $('[data-act="selftest-show"]').click(); $('[data-act="selftest-next"]').click(); }
  await waitFor(() => $(".selftest-done")); await tick(40);
  assert.deepEqual(db.data.get("extras/l1").tiles.selftest, { at: NOW.toISOString(), hits: 3, total: 3 });
});
test("Prüfung: Reiter «Üben» liest den Stand frisch (anderes Gerät) und führt die Kacheln nach", async () => {
  const { db, $ } = await learnLesson();
  assert.equal($("#trouble .tile-state").textContent, "neu");
  db.data.set("extras/l1", { lessonId: "l1", tiles: { trouble: { at: NOW.toISOString() } } });
  $("#tab-test").click();
  await waitFor(() => $("#trouble .tile-state").textContent === "gemacht · heute");
});
