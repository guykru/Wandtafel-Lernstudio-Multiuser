// Neunte Prüfung (8.12.2026): Karteikarten (Vorlesen beim Reiterwechsel) und im Browser gemessene Darstellungsfehler als feste Regeln im CSS.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeSynth, FakeUtterance, VOICES, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { cardColumns } from "../src/card-columns.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const rule = (sel) => { const i = css.indexOf(sel + " {"); assert.ok(i >= 0, "Regel fehlt: " + sel); return css.slice(i, css.indexOf("}", i) + 1); };

test("D3 Karteikarten: «Vorlesen» schweigt beim Wechsel des Reiters", async () => {
  const synth = fakeSynth(); synth.auto = false; synth.voices = VOICES;
  const cards = [1, 2, 3].map((n) => ({ front: { text: "Frage " + n, language: "de" }, back: { text: "Antwort " + n, language: "de" } }));
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), cards, id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, autoChosen: true, listenThrough: false, voice: "system", purpose: "learn" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance;
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  const $ = (q) => win.document.querySelector(q), click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true, cancelable: true }));
  await waitFor(() => $('svg.map [data-id="l1"]'));
  click($('svg.map [data-id="l1"]'));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  win.location.hash = "#karten";
  await waitFor(() => $("#tab-cards-all") && $('[data-act="review-reveal"]'));
  click($("#tab-cards-all"));
  click($('#panel-cards-all [data-act="card-say"]'));
  await waitFor(() => synth.spoken.length + synth.pending.length > 0);
  const before = synth.cancelled;
  click($("#tab-cards-due"));
  await waitFor(() => synth.cancelled > before);
  assert.ok($("#panel-cards-all").hidden);
});

test("E10 Masonry: stop() meldet den Beobachter ab", () => {
  const win = makeDom(); let gone = 0;
  win.ResizeObserver = class { observe() {} disconnect() { gone++; } };
  const grid = win.document.createElement("div"); grid.appendChild(win.document.createElement("section"));
  cardColumns(grid, win).stop();
  assert.equal(gone, 1);
  assert.equal(cardColumns(grid, {}), null); // ohne ResizeObserver: gewöhnliches Raster
});

test("F2 Einstellungen: die Design-Auswahl bricht in jeder Breite um («Hell» war zwischen 761 und 830 px abgeschnitten)", () => {
  const all = [...css.matchAll(/#settings-form \.seg\.swatches \{ flex-wrap: wrap; \}/g)];
  assert.equal(all.length, 1);
  const at = all[0].index, row = css.indexOf("#settings-form .set-row > .seg { flex-wrap: nowrap; }");
  assert.ok(row >= 0 && at > row, "steht nach der Regel «nowrap» der Zeilen, sonst gewinnt diese");
  assert.equal(css[at - 1], "\n", "ohne Einzug: gilt ausserhalb des Handy-Blocks");
});

test("F3 Lektion: der Tastaturfokus bleibt über der klebenden Player-Leiste (breit und mit den Reitern unten)", () => {
  assert.match(css, /\nhtml:has\(\.frame > \.playbar\) \{ scroll-padding-bottom: 165px; \}/);
  assert.match(css, /\n {2}html:has\(\.frame > \.playbar\) \{ scroll-padding-bottom: calc\(var\(--tabbar-h\) \+ 165px\); \}/);
});

test("F5 Einstellungs-Übersicht auf dem Handy: der Fokusring liegt innen, der Rahmen schneidet ihn nicht ab", () => {
  assert.match(rule("  .settings-page .set-side .settings-nav"), /overflow: hidden/);
  assert.match(css, /\n {2}\.settings-page \.set-side \.settings-nav button:focus-visible \{ outline-offset: -2px; \}/);
});

test("E7 Umschalter: gewählt heisst für alle drei Ansichten aria-pressed (kein eigener Zustand für das Poster)", () => {
  assert.doesNotMatch(css, /\[data-act="poster"\]\[aria-expanded/);
  assert.match(css, /\.maptools \.view-seg > \[aria-pressed="true"\] \{/);
});

test("G10 styles.css: keine Regel steht zweimal gleich direkt hintereinander", () => {
  const lines = css.split("\n").map((l) => l.replace(/\/\*.*?\*\//g, "").trim());
  const twice = lines.filter((l, i) => l && l.endsWith("}") && l.includes("{") && l === lines[i + 1]);
  assert.deepEqual(twice, []);
});
