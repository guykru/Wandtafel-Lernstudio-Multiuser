// Elfte Prüfung: B-3 (kein Such-Link nach aussen in Lektionen für Kinder), B-4 (Sperre mit Freigabe der übrigen Lektionen),
// B-6 (kein Vorlese-Hinweis in der gesperrten Lektion), C-3 (Lesefehler beim Öffnen einer Lektion wird gemeldet).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { makeLock, kidsMayOpen } from "../src/kids-lock.js";
import { EN } from "../src/i18n-en.js";

const NOW = () => new Date("2026-12-15T10:00:00");
const DEMO = { type: "toggle", prompt: "Probier es", switches: [{ id: "s1", label: "Sonne an", on: false }], outcomes: [{ when: { s1: true }, text: "Es wird hell." }], fallback: "Es ist dunkel." };
const withDemo = (l) => ({ ...l, steps: l.steps.map((s) => ({ ...s, demo: DEMO })) });
const errors = [];
process.on("unhandledRejection", (e) => errors.push(e));
async function boot({ settings = {}, hash = "#karte", open = "" } = {}) {
  const db = fakeDb();
  db.data.set("settings/main", { autoPlay: false, voice: "off", ...settings });
  db.data.set("lessons/k", { ...withDemo(sampleLesson()), id: "k", title: "Schmetterling", audience: "kids" });
  db.data.set("lessons/a", { ...withDemo(sampleLesson()), id: "a", title: "FSLogix" });
  const dom = new JSDOM('<!DOCTYPE html><body><div id="app"></div></body>', { pretendToBeVisual: true, url: `https://app.test/${hash}` }), win = dom.window;
  if (open) win.localStorage.setItem("wandtafel.lesson", open);
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  const go = (h) => { win.location.hash = h; win.dispatchEvent(new win.HashChangeEvent("hashchange")); };
  return { db, win, $, $$, go };
}
const SEARCH = 'a[href*="search_query"], a[href*="/results?"], a[href*="/search?"]';

// ---------- B-3 ----------
test("B-3: eine Lektion für Kinder zeigt keinen Such-Link nach aussen (kein «Videos auf YouTube suchen»), in keinem Modus", async () => {
  for (const settings of [{ kidsOn: true, purpose: "kids", kidsAge: "6-8" }, { kidsOn: true, purpose: "kids", kidsAge: "12-18" }, { purpose: "explore" }]) {
    const { $, $$ } = await boot({ settings, hash: "#lektion", open: "k" });
    await waitFor(() => $('[data-act="play"]') && $(".demo, #panel-try"));
    for (let i = 0; i < 2; i++) { // beide Schritte haben eine Demo
      assert.deepEqual($$(SEARCH).map((a) => a.href), [], JSON.stringify(settings));
      assert.doesNotMatch($("#view").textContent, /YouTube/, JSON.stringify(settings));
      assert.deepEqual($$("#view a[href^='http']").map((a) => a.href), [], "gar kein Link nach aussen");
      $('[data-act="next"]')?.click();
    }
  }
});
test("B-3: Lektionen für Erwachsene behalten den Such-Link", async () => {
  const { $$ } = await boot({ settings: { purpose: "explore" }, hash: "#lektion", open: "a" });
  await waitFor(() => $$(SEARCH).length === 1);
  assert.equal($$(SEARCH)[0].getAttribute("href"), `https://www.youtube.com/results?search_query=${encodeURIComponent("FSLogix Schritt 1")}`);
});

// ---------- B-4 ----------
const locked = async (more = {}) => ({ kidsOn: true, purpose: "kids", kidsAge: "6-8", ...(await makeLock("1234")), ...more });
test("B-4: gesperrt mit «Pico darf auch die übrigen Lektionen verwenden» öffnet sich eine Lektion der Erwachsenen aus Pico", async () => {
  const { $, win } = await boot({ settings: await locked({ kidsAllLessons: true }), hash: "#kinder" });
  await waitFor(() => $('[data-act="pico-teach"][data-id="a"]'));
  assert.ok(win.document.documentElement.classList.contains("kids-locked"));
  $('[data-act="pico-teach"][data-id="a"]').click();
  await waitFor(() => win.location.hash === "#lektion" && !$(".pico-page") && $('[data-act="play"]') && /FSLogix/.test($("#view").textContent));
  assert.ok($('[data-act="play"]'));
  assert.ok(win.document.documentElement.classList.contains("kids-locked"), "die Sperre bleibt");
  // Neuladen mit gemerkter Lektion: bleibt offen; andere Ansichten bleiben zu
  const again = await boot({ settings: await locked({ kidsAllLessons: true }), hash: "#lektion", open: "a" });
  await waitFor(() => again.$('[data-act="play"]'));
  assert.equal(again.win.location.hash, "#lektion");
  for (const h of ["#karte", "#profil", "#karten"]) { again.go(h); await waitFor(() => again.win.location.hash === "#kinder" && again.$(".pico-page")); assert.ok(!again.$("#settings-form, svg.map")); }
});
test("B-4: ohne die Freigabe bleibt die Lektion der Erwachsenen gesperrt, die Lektion für Kinder öffnet sich", async () => {
  const a = await boot({ settings: await locked({ kidsAllLessons: false }), hash: "#lektion", open: "a" });
  await waitFor(() => a.win.location.hash === "#kinder" && a.$('[data-act="pico-teach"][data-id="k"]'));
  assert.equal(a.$('[data-act="pico-teach"][data-id="a"]'), null);
  assert.ok(!a.$('[data-act="play"]'));
  assert.doesNotMatch(a.$("#view").textContent, /FSLogix/);
  a.$('[data-act="pico-teach"][data-id="k"]').click();
  await waitFor(() => a.win.location.hash === "#lektion" && !a.$(".pico-page") && /Schmetterling/.test(a.$("#view").textContent));
});
test("B-4: die Sperre rechnet mit der ungefilterten Liste wie Pico; unbekannte Lektionen öffnen sich nie", () => {
  const list = [{ id: "k", audience: "kids" }, { id: "a" }];
  assert.equal(kidsMayOpen("a", list, { kidsAllLessons: true }), true);
  assert.equal(kidsMayOpen("a", list, { kidsAllLessons: false }), false);
  assert.equal(kidsMayOpen("x", list, { kidsAllLessons: true }), false);
  assert.equal(kidsMayOpen("k", list, {}), true);
  assert.match(readFileSync(new URL("../src/app.js", import.meta.url), "utf8"), /createKidsLock\(\{[^}]*allLessons: \(\) => visibleLessons\(\)/);
});

// ---------- B-6 ----------
test("B-6: die gesperrte Lektion zeigt den Hinweis zum Erzählmodus nicht; ohne Sperre bleibt er", async () => {
  const l = await boot({ settings: await locked(), hash: "#lektion", open: "k" });
  await waitFor(() => l.$('[data-act="play"]'));
  assert.ok(l.win.document.documentElement.classList.contains("kids-locked"));
  assert.equal(l.$("#narration-hint"), null);
  assert.equal(l.$('[data-act="narration-on"], [data-act="narration-stay"]'), null);
  const open = await boot({ settings: { kidsOn: true, purpose: "kids", kidsAge: "6-8" }, hash: "#lektion", open: "k" });
  await waitFor(() => open.$('[data-act="play"]'));
  assert.ok(open.$("#narration-hint"), "ohne Sperre unverändert");
  // zusätzlich in der Ausblendliste der Sperre (falls die Sperre bei offener Lektion wieder greift)
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css.split("\n").find((x) => x.includes(":root.kids-locked #view > .frame:not(.lock-page):not(.pico) :is(")), /#narration-hint/);
});

// ---------- C-3 ----------
const FAIL = "Die Lektion konnte nicht geladen werden. Versuch es nochmals.";
test("C-3: Lesefehler der Datenbank beim Öffnen einer Lektion: Meldung statt unbehandelter Ablehnung, Fokus bleibt; danach geht es wieder", async () => {
  const { db, win, $ } = await boot({ settings: { purpose: "explore" } });
  await waitFor(() => $('svg.map .node[data-id="a"]'));
  const doc = db.doc.bind(db); let broken = true;
  db.doc = (p) => { const d = doc(p); return p === "lessons/a" ? { ...d, get: async () => { if (broken) throw new Error("db unavailable"); return d.get(); } } : d; };
  const click = () => { const n = $('svg.map .node[data-id="a"]'); n.focus(); n.dispatchEvent(new win.MouseEvent("click", { bubbles: true })); return n; };
  const tile = click();
  await waitFor(() => $("#lesson-failed"));
  assert.ok($("#lesson-failed").textContent.includes(FAIL));
  assert.equal($("#lesson-failed").getAttribute("role"), "status");
  assert.notEqual(win.location.hash, "#lektion");
  assert.equal(win.document.activeElement, tile, "der Fokus bleibt auf der Kachel");
  assert.equal($$count(win, "#lesson-failed"), 1);
  click(); await waitFor(() => $("#lesson-failed")); assert.equal($$count(win, "#lesson-failed"), 1, "zweiter Fehlversuch: weiterhin eine Meldung");
  broken = false; click();
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  assert.equal($("#lesson-failed"), null, "die Meldung verschwindet, sobald es klappt");
  assert.deepEqual(errors, []);
});
const $$count = (win, s) => win.document.querySelectorAll(s).length;
test("C-3: die Meldung ist übersetzt; app.js lädt keine Lektion mehr ohne safe() und bleibt unter 450 Zeilen", () => {
  assert.ok(EN.get(FAIL));
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(app, /await loadLesson\(id\)/);
  assert.equal((app.match(/safe\(\(\) => loadLesson\(id\)/g) ?? []).length, 2);
  assert.ok(app.split("\n").length - 1 < 450);
});
